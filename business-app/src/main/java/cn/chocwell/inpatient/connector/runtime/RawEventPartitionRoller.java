package cn.chocwell.inpatient.connector.runtime;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;

/**
 * 每天检查一次 raw_event 月分区是否覆盖到未来 6 个月，不够就补建。
 * 私有化场景没有 pg_partman，避免 DBA 漏建分区导致写入失败。
 */
@Component
public class RawEventPartitionRoller {
    private static final Logger log = LoggerFactory.getLogger(RawEventPartitionRoller.class);
    private static final DateTimeFormatter FMT = DateTimeFormatter.ofPattern("yyyy_MM");
    private final JdbcTemplate jdbc;

    public RawEventPartitionRoller(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @Scheduled(cron = "0 30 3 * * *")    // 每日 03:30
    public void roll() {
        LocalDate cur = LocalDate.now().withDayOfMonth(1);
        for (int i = 0; i < 6; i++) {
            LocalDate from = cur.plusMonths(i);
            LocalDate to   = from.plusMonths(1);
            String name = "raw_event_" + from.format(FMT);
            try {
                Integer exists = jdbc.queryForObject(
                    "SELECT COUNT(*) FROM pg_class WHERE relname = ?", Integer.class, name);
                if (exists != null && exists > 0) continue;
                jdbc.execute(String.format(
                    "CREATE TABLE %s PARTITION OF raw_event FOR VALUES FROM ('%s') TO ('%s')",
                    name, from, to));
                log.info("[partition] created {}", name);
            } catch (Exception e) {
                log.warn("[partition] roll {} failed: {}", name, e.getMessage());
            }
        }
    }
}
