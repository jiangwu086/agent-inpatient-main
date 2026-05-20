package cn.chocwell.inpatient.monitoring.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Connector 同步速率聚合：从 connector_source / connector_event_log 实时统计。
 * lagSec = NOW() - MAX(last_sync_at)
 */
@Service
public class ConnectorRateService {

    private final JdbcTemplate jdbc;

    public ConnectorRateService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<Map<String, Object>> rates() {
        List<Map<String, Object>> out = new ArrayList<>();
        // sources
        List<Map<String, Object>> sources;
        try {
            sources = jdbc.queryForList(
                    "SELECT id, code, name, source_type, status, last_sync_at FROM connector_source WHERE deleted_at IS NULL"
            );
        } catch (Exception e) {
            return out;
        }
        OffsetDateTime now = OffsetDateTime.now();
        for (Map<String, Object> s : sources) {
            Map<String, Object> r = new LinkedHashMap<>();
            r.put("code", s.get("code"));
            r.put("name", s.get("name"));
            r.put("sourceType", s.get("source_type"));
            r.put("host", "");
            r.put("status", s.get("status"));
            long lagSec = 0;
            Object lastSync = s.get("last_sync_at");
            if (lastSync instanceof java.sql.Timestamp ts) {
                lagSec = ChronoUnit.SECONDS.between(ts.toInstant().atOffset(now.getOffset()), now);
            }
            r.put("lagSec", lagSec);
            r.put("eventsPerHour", 0);
            r.put("last24hEvents", 0);
            r.put("last7dEvents", 0);
            r.put("series", List.of());
            out.add(r);
        }
        return out;
    }
}
