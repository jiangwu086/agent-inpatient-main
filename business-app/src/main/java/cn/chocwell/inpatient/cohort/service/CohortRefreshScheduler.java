package cn.chocwell.inpatient.cohort.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;

/**
 * 动态群组按 refresh_cron 周期性自动 refresh。
 *
 * 当前实现：每 5 分钟扫一次 cohort 表，凡是 type='dynamic' 且
 * (last_refreshed_at 为 null 或 距今 ≥ refresh_cron 推断的间隔) 的群组就 refresh 一次。
 *
 * 注：refresh_cron 字段存的是 Spring cron 表达式（如 "0 0 * * * *" = 每小时），
 * 这里不解析完整 cron，按常见 4 档（1h/4h/24h/手动）粗略映射成间隔分钟数。
 * 后续如要支持任意 cron，可换 CronExpression 解析。
 */
@Component
public class CohortRefreshScheduler {

    private static final Logger log = LoggerFactory.getLogger(CohortRefreshScheduler.class);

    private final JdbcTemplate jdbc;
    private final CohortService cohortService;
    private final CohortRunService cohortRunService;

    public CohortRefreshScheduler(JdbcTemplate jdbc, CohortService cohortService, CohortRunService cohortRunService) {
        this.jdbc = jdbc;
        this.cohortService = cohortService;
        this.cohortRunService = cohortRunService;
    }

    @Scheduled(fixedDelayString = "${inpatient.cohort.refresh.interval-ms:300000}",
               initialDelayString = "${inpatient.cohort.refresh.initial-delay-ms:60000}")
    public void scanAndRefresh() {
        List<Map<String, Object>> rows;
        try {
            rows = jdbc.queryForList(
                "SELECT id, name, refresh_cron, last_refreshed_at " +
                "FROM cohort WHERE type = 'dynamic' AND deleted_at IS NULL"
            );
        } catch (Exception e) {
            log.warn("cohort scan failed: {}", e.getMessage());
            return;
        }

        OffsetDateTime now = OffsetDateTime.now();
        int refreshed = 0;
        for (Map<String, Object> r : rows) {
            Long id = ((Number) r.get("id")).longValue();
            String cron = (String) r.get("refresh_cron");
            int intervalMin = intervalMinutesFromCron(cron);
            if (intervalMin <= 0) continue;  // manual / 解析不出来 = 跳过

            Object lastObj = r.get("last_refreshed_at");
            OffsetDateTime last = lastObj instanceof OffsetDateTime o ? o
                                 : lastObj instanceof java.sql.Timestamp t ? t.toInstant().atOffset(java.time.ZoneOffset.UTC)
                                 : null;
            long sinceMin = last == null ? Long.MAX_VALUE : ChronoUnit.MINUTES.between(last, now);
            if (sinceMin < intervalMin) continue;

            try {
                cohortService.refresh(id);
                refreshed++;
            } catch (Exception e) {
                log.warn("cohort refresh failed id={} name={}: {}", id, r.get("name"), e.getMessage());
            }
        }
        if (refreshed > 0) log.info("cohort scheduler refreshed {} / {} dynamic cohorts", refreshed, rows.size());

        // ── cohort_schedule：定时多 agent 执行任务（如每天 04:00 跑 A+B+C）─────
        // 这里只支持 4 档常见 cron（同 refreshCron 映射）；任意 cron 待 CronExpression 接入。
        try {
            List<Map<String, Object>> dueSchedules = jdbc.queryForList(
                "SELECT id, cohort_id, cron, agent_ids, last_run_at FROM cohort_schedule " +
                "WHERE enabled = true AND deleted_at IS NULL"
            );
            int fired = 0;
            for (Map<String, Object> s : dueSchedules) {
                Long sid = ((Number) s.get("id")).longValue();
                Long cid = ((Number) s.get("cohort_id")).longValue();
                String cron = (String) s.get("cron");
                int intervalMin = intervalMinutesFromCron(cron);
                if (intervalMin <= 0) continue;
                Object lastObj = s.get("last_run_at");
                OffsetDateTime last = lastObj instanceof OffsetDateTime o ? o
                                     : lastObj instanceof java.sql.Timestamp t ? t.toInstant().atOffset(java.time.ZoneOffset.UTC)
                                     : null;
                long sinceMin = last == null ? Long.MAX_VALUE : ChronoUnit.MINUTES.between(last, now);
                if (sinceMin < intervalMin) continue;

                Object aidsObj = s.get("agent_ids");
                Long[] aids = aidsObj instanceof java.sql.Array sqlArr
                              ? toLongArray(sqlArr) : new Long[0];
                for (Long aid : aids) {
                    try {
                        var req = new cn.chocwell.inpatient.cohort.dto.CohortRunRequest();
                        req.setAgentId(aid);
                        cohortRunService.runAgent(cid, req);
                        fired++;
                    } catch (Exception e) {
                        log.warn("schedule {} agent {} fire failed: {}", sid, aid, e.getMessage());
                    }
                }
                jdbc.update("UPDATE cohort_schedule SET last_run_at = now() WHERE id = ?", sid);
            }
            if (fired > 0) log.info("cohort scheduler fired {} agent runs from {} schedules", fired, dueSchedules.size());
        } catch (Exception e) {
            log.warn("cohort_schedule scan failed: {}", e.getMessage());
        }
    }

    private static Long[] toLongArray(java.sql.Array arr) {
        try {
            Object[] raw = (Object[]) arr.getArray();
            Long[] out = new Long[raw.length];
            for (int i = 0; i < raw.length; i++) out[i] = ((Number) raw[i]).longValue();
            return out;
        } catch (Exception e) {
            return new Long[0];
        }
    }

    /** 映射常见 Spring cron → 间隔分钟数。0/负数表示手动 / 不刷新。
     *  支持 "每小时 / 每 4 小时 / 每天 0 点 / 每天 N 点" 4 种常用形态。 */
    private static int intervalMinutesFromCron(String cron) {
        if (cron == null || cron.isBlank()) return 0;
        String c = cron.trim();
        if (c.equals("0 0 * * * *"))    return 60;
        if (c.equals("0 0 */4 * * *"))  return 240;
        if (c.equals("0 0 0 * * *"))    return 1440;
        // "0 0 4 * * *" / "0 0 16 * * *" 等：每天某点。粗略当作 1440 分钟间隔
        if (c.matches("^0 0 \\d{1,2} \\* \\* \\*$")) return 1440;
        return 0;
    }
}
