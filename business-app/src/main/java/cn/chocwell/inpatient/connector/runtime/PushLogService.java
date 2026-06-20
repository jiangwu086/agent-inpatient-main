package cn.chocwell.inpatient.connector.runtime;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * connector_push_log（outbox）管理：列表 / 详情 / 重新入队（dead → queued）/ 取消。
 *
 * 工人 ConnectorPushWorker 自动消费 queued + retrying；手工把 dead 行重设为 queued 即可重发。
 */
@Service
public class PushLogService {
    private final JdbcTemplate jdbc;

    public PushLogService(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public Page page(Long connectorId, String status, String resourceType, long page, long size) {
        StringBuilder w = new StringBuilder(" WHERE 1=1 ");
        List<Object> args = new ArrayList<>();
        if (connectorId != null)   { w.append(" AND connector_id = ? ");   args.add(connectorId); }
        if (status != null)        { w.append(" AND status = ? ");          args.add(status); }
        if (resourceType != null)  { w.append(" AND resource_type = ? ");   args.add(resourceType); }
        Integer total = jdbc.queryForObject(
            "SELECT COUNT(*) FROM connector_push_log " + w, Integer.class, args.toArray());
        long offset = (page - 1) * size;
        List<Object> argsWithPaging = new ArrayList<>(args);
        argsWithPaging.add(size); argsWithPaging.add(offset);
        List<Map<String, Object>> rows = jdbc.queryForList(
            "SELECT id, connector_id, resource_type, resource_id, endpoint_path, " +
            "       request_method, response_status, status, retry_count, next_retry_at, " +
            "       last_error, created_at, request_sent_at, response_received_at, duration_ms " +
            "  FROM connector_push_log " + w +
            "  ORDER BY id DESC LIMIT ? OFFSET ?",
            argsWithPaging.toArray());
        return new Page(rows, total == null ? 0 : total, page, size);
    }

    public Map<String, Object> detail(Long id) {
        List<Map<String, Object>> rows = jdbc.queryForList(
            "SELECT * FROM connector_push_log WHERE id = ?", id);
        if (rows.isEmpty()) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "push log 不存在: " + id);
        }
        return rows.get(0);
    }

    @Transactional
    public boolean requeue(Long id) {
        // dead → queued；queued/sent/retrying 不动
        int n = jdbc.update(
            "UPDATE connector_push_log SET status='queued', next_retry_at = now(), " +
            "last_error = COALESCE(last_error,'') || ' [manual requeue]' " +
            "WHERE id = ? AND status = 'dead'", id);
        return n > 0;
    }

    @Transactional
    public boolean cancel(Long id) {
        // queued/retrying → dead（业务侧主动放弃）
        int n = jdbc.update(
            "UPDATE connector_push_log SET status='dead', " +
            "last_error = COALESCE(last_error,'') || ' [manual cancel]' " +
            "WHERE id = ? AND status IN ('queued','retrying')", id);
        return n > 0;
    }

    public Map<String, Object> summary(Long connectorId) {
        StringBuilder w = new StringBuilder(" WHERE created_at > now() - interval '7 days' ");
        List<Object> args = new ArrayList<>();
        if (connectorId != null) { w.append(" AND connector_id = ? "); args.add(connectorId); }
        return jdbc.queryForMap(
            "SELECT COUNT(*) AS total, " +
            "       COUNT(*) FILTER (WHERE status='sent')      AS sent, " +
            "       COUNT(*) FILTER (WHERE status='dead')      AS dead, " +
            "       COUNT(*) FILTER (WHERE status='retrying')  AS retrying, " +
            "       COUNT(*) FILTER (WHERE status='queued')    AS queued, " +
            "       AVG(duration_ms) FILTER (WHERE status='sent') AS avg_ms " +
            "  FROM connector_push_log " + w, args.toArray());
    }

    @Transactional
    public Long enqueue(Long connectorId, String resourceType, Long resourceId,
                        String endpointPath, String method, String payloadJson) {
        Long id = (long) (Math.random() * Long.MAX_VALUE);
        jdbc.update(
            "INSERT INTO connector_push_log (id, connector_id, resource_type, resource_id, " +
            "endpoint_path, request_method, request_payload, status, retry_count, created_at, org_id) " +
            "VALUES (?, ?, ?, ?, ?, ?, ?::jsonb, 'queued', 0, now(), 1)",
            id, connectorId, resourceType, resourceId, endpointPath,
            method == null ? "POST" : method, payloadJson);
        return id;
    }

    public record Page(List<Map<String, Object>> items, long total, long page, long size) {}
}
