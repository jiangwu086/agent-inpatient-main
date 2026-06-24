package cn.chocwell.inpatient.connector.runtime;

import cn.chocwell.inpatient.common.util.IdGenerator;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;

/**
 * Connector 健康监视：
 *   - 最近窗口连续 N 次 endpoint_pull 失败 → status 自动降级为 'error'
 *   - 同步发一条 sys_alert（source=connector, level=critical）
 *   - 单 connector 同活跃告警只发一次（按 alert_name + status='active' 去重）
 *   - 健康恢复（最近一次成功）→ 自动消解告警 (status='resolved') + connector 恢复 'active'
 *
 * 每 2 分钟跑一次。
 */
@Component
public class ConnectorHealthMonitor {
    private static final Logger log = LoggerFactory.getLogger(ConnectorHealthMonitor.class);
    private static final int FAILURE_THRESHOLD = 5;          // 连续 5 次失败触发
    private static final int WINDOW_MIN = 30;                // 30 分钟窗口

    private final JdbcTemplate jdbc;
    private final IdGenerator idGen;

    public ConnectorHealthMonitor(JdbcTemplate jdbc, IdGenerator idGen) {
        this.jdbc = jdbc;
        this.idGen = idGen;
    }

    @Scheduled(cron = "0 */2 * * * *")
    @Transactional
    public void check() {
        try {
            // 1. 找出最近窗口内连续 N 次 endpoint_pull 失败的 connector
            List<Map<String, Object>> degrade = jdbc.queryForList(
                "WITH recent AS (" +
                "  SELECT connector_id, ts, level, " +
                "         ROW_NUMBER() OVER (PARTITION BY connector_id ORDER BY ts DESC) AS rn " +
                "    FROM connector_event_log " +
                "   WHERE event_type IN ('endpoint_pull','db_pull','webhook_inbound','hl7_mllp','file_watch') " +
                "     AND ts > now() - (? || ' minutes')::interval " +
                ") " +
                "SELECT connector_id, " +
                "       COUNT(*) FILTER (WHERE level IN ('warning','critical') AND rn <= ?) AS consecutive_fails, " +
                "       MAX(rn) AS samples " +
                "  FROM recent " +
                " GROUP BY connector_id " +
                "HAVING COUNT(*) FILTER (WHERE level IN ('warning','critical') AND rn <= ?) >= ?",
                WINDOW_MIN, FAILURE_THRESHOLD, FAILURE_THRESHOLD, FAILURE_THRESHOLD);

            for (Map<String, Object> row : degrade) {
                Long id = ((Number) row.get("connector_id")).longValue();
                int fails = ((Number) row.get("consecutive_fails")).intValue();
                // 已是 error 就不重复降级
                String currentStatus = jdbc.queryForObject(
                    "SELECT status FROM connector_source WHERE id = ?", String.class, id);
                if (!"error".equals(currentStatus)) {
                    jdbc.update(
                        "UPDATE connector_source SET status = 'error', updated_at = now() WHERE id = ?", id);
                    log.warn("[health] connector#{} 自动降级到 error（最近 {} 分钟内连续 {} 次失败）", id, WINDOW_MIN, fails);
                }
                raiseAlert(id, fails);
            }

            // 2. 已降级的 connector：检查最近 5 分钟是否有成功 → 恢复
            List<Long> recovered = jdbc.queryForList(
                "SELECT c.id FROM connector_source c " +
                " WHERE c.status = 'error' AND c.deleted_at IS NULL " +
                "   AND EXISTS (SELECT 1 FROM connector_event_log e " +
                "                WHERE e.connector_id = c.id AND e.level = 'info' " +
                "                  AND e.ts > now() - interval '5 minutes')",
                Long.class);
            for (Long id : recovered) {
                jdbc.update("UPDATE connector_source SET status = 'active', updated_at = now() WHERE id = ?", id);
                resolveAlert(id);
                log.info("[health] connector#{} 自动恢复到 active", id);
            }
        } catch (Exception e) {
            log.warn("[health] check failed: {}", e.getMessage());
        }
    }

    private void raiseAlert(Long connectorId, int fails) {
        String alertName = "connector_failure_" + connectorId;
        Integer existing = jdbc.queryForObject(
            "SELECT COUNT(*) FROM sys_alert WHERE alert_name = ? AND status = 'active'",
            Integer.class, alertName);
        if (existing != null && existing > 0) return;        // 已有活跃告警，不重复
        String code = jdbc.queryForObject("SELECT code FROM connector_source WHERE id = ?", String.class, connectorId);
        String name = jdbc.queryForObject("SELECT name FROM connector_source WHERE id = ?", String.class, connectorId);
        try {
            jdbc.update(
                "INSERT INTO sys_alert (id, alert_name, source, level, component, message, labels_json, fired_at, status, org_id) " +
                "VALUES (?, ?, 'connector', 'critical', ?, ?, ?::jsonb, now(), 'active', 1)",
                idGen.nextId(),
                alertName,
                "connector:" + code,
                String.format("Connector [%s] 最近 %d 分钟内连续 %d 次同步失败，已自动降级", name, WINDOW_MIN, fails),
                String.format("{\"connectorId\":%d,\"code\":\"%s\",\"fails\":%d}", connectorId, code, fails));
        } catch (Exception e) {
            log.warn("[health] insert sys_alert failed: {}", e.getMessage());
        }
    }

    private void resolveAlert(Long connectorId) {
        try {
            jdbc.update(
                "UPDATE sys_alert SET status = 'resolved', resolved_at = now(), resolution = 'auto: 同步恢复' " +
                "WHERE alert_name = ? AND status = 'active'",
                "connector_failure_" + connectorId);
        } catch (Exception ignore) {}
    }
}
