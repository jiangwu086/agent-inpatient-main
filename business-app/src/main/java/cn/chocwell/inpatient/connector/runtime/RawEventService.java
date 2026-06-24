package cn.chocwell.inpatient.connector.runtime;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.connector.entity.ConnectorEndpoint;
import cn.chocwell.inpatient.connector.mapper.ConnectorEndpointMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * raw_event 服务：列表 / 详情 / 手动重放。
 *
 * 重放策略：
 *   - 重新解析 raw_payload + 走当前 connector 默认 endpoint 的 mapping → CDR
 *   - 失败原因覆盖 process_error，retry_count++
 *   - 不动 received_at（保留时间分区）
 */
@Service
public class RawEventService {
    private final JdbcTemplate jdbc;
    private final ConnectorEndpointMapper endpointMapper;
    private final MappingExecutor mapper;
    private final CdrWriter cdr;
    private final CdrDispatcher dispatcher;
    private final ObjectMapper json = new ObjectMapper();

    public RawEventService(JdbcTemplate jdbc, ConnectorEndpointMapper endpointMapper,
                           MappingExecutor mapper, CdrWriter cdr, CdrDispatcher dispatcher) {
        this.jdbc = jdbc;
        this.endpointMapper = endpointMapper;
        this.mapper = mapper;
        this.cdr = cdr;
        this.dispatcher = dispatcher;
    }

    public Page page(Long sourceId, String status, String eventType,
                     OffsetDateTime from, OffsetDateTime to, long page, long size) {
        StringBuilder where = new StringBuilder(" WHERE 1=1 ");
        List<Object> args = new ArrayList<>();
        if (sourceId != null)      { where.append(" AND source_id = ? ");      args.add(sourceId); }
        if (status != null)        { where.append(" AND process_status = ? "); args.add(status); }
        if (eventType != null)     { where.append(" AND event_type = ? ");     args.add(eventType); }
        if (from != null)          { where.append(" AND received_at >= ? ");   args.add(from); }
        if (to != null)            { where.append(" AND received_at <= ? ");   args.add(to); }

        Integer total = jdbc.queryForObject(
            "SELECT COUNT(*) FROM raw_event " + where, Integer.class, args.toArray());
        long offset = (page - 1) * size;
        List<Object> argsWithPaging = new ArrayList<>(args);
        argsWithPaging.add(size); argsWithPaging.add(offset);
        List<Map<String, Object>> rows = jdbc.queryForList(
            "SELECT id, source_id, event_type, raw_hash, received_at, processed_at, " +
            "       process_status, process_error, retry_count, " +
            "       length(raw_payload::text) AS payload_size " +
            "  FROM raw_event " + where +
            "  ORDER BY received_at DESC LIMIT ? OFFSET ?",
            argsWithPaging.toArray());
        return new Page(rows, total == null ? 0 : total, page, size);
    }

    public Map<String, Object> detail(Long id, OffsetDateTime receivedAt) {
        // 分区表必须带 received_at 条件才走分区裁剪
        List<Map<String, Object>> rows;
        if (receivedAt == null) {
            rows = jdbc.queryForList("SELECT * FROM raw_event WHERE id = ?", id);
        } else {
            rows = jdbc.queryForList(
                "SELECT * FROM raw_event WHERE id = ? AND received_at = ?", id, receivedAt);
        }
        if (rows.isEmpty()) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "raw_event 不存在: " + id);
        }
        return rows.get(0);
    }

    @Transactional
    public ReplayResult replay(Long eventId, OffsetDateTime receivedAt) {
        Map<String, Object> row;
        try {
            row = receivedAt == null
                ? jdbc.queryForMap("SELECT * FROM raw_event WHERE id = ?", eventId)
                : jdbc.queryForMap("SELECT * FROM raw_event WHERE id = ? AND received_at = ?", eventId, receivedAt);
        } catch (Exception e) {
            return new ReplayResult(false, 0, "raw_event 不存在");
        }
        Long sourceId = ((Number) row.get("source_id")).longValue();
        Object payload = row.get("raw_payload");

        // 查找该 connector 默认 endpoint
        List<ConnectorEndpoint> eps = endpointMapper.selectList(
            new QueryWrapper<ConnectorEndpoint>().eq("connector_id", sourceId).eq("enabled", true)
                .orderByAsc("sort_order"));
        if (eps.isEmpty()) {
            jdbc.update(
                "UPDATE raw_event SET process_status='failed', process_error='no endpoint', " +
                "retry_count = retry_count + 1 WHERE id = ? AND received_at = ?",
                eventId, row.get("received_at"));
            return new ReplayResult(false, 0, "connector 无可用 endpoint");
        }
        ConnectorEndpoint ep = eps.get(0);
        if (ep.getMappingId() == null) {
            return new ReplayResult(false, 0, "endpoint 未关联 mapping");
        }

        // 取 connector code 作 sourceSystem
        String connectorCode = jdbc.queryForObject(
            "SELECT code FROM connector_source WHERE id = ?", String.class, sourceId);

        List<MappingExecutor.FieldRule> rules = jdbc.query(
            "SELECT source_field, target_field, rule_type, transformation, default_value " +
            "FROM connector_mapping_field WHERE mapping_id = ? ORDER BY sort_order",
            ps -> ps.setLong(1, ep.getMappingId()),
            (rs, i) -> new MappingExecutor.FieldRule(
                rs.getString("source_field"), rs.getString("target_field"),
                rs.getString("rule_type"), rs.getString("transformation"), rs.getString("default_value")));

        int rowsWritten = 0;
        String error = null;
        try {
            JsonNode parsed = json.readTree(payload.toString());
            Iterable<JsonNode> iter = parsed.isArray() ? parsed : List.of(parsed);
            for (JsonNode row2 : iter) {
                ObjectNode mapped = mapper.apply(row2, rules);
                rowsWritten += writeToCdr(ep.getResourceType(), connectorCode, row2, mapped);
            }
            jdbc.update("UPDATE raw_event SET process_status='processed', processed_at = ?, " +
                "process_error = NULL, retry_count = retry_count + 1 " +
                "WHERE id = ? AND received_at = ?",
                OffsetDateTime.now(), eventId, row.get("received_at"));
        } catch (Exception e) {
            error = e.getClass().getSimpleName() + ": " + e.getMessage();
            jdbc.update("UPDATE raw_event SET process_status='failed', process_error = ?, " +
                "retry_count = retry_count + 1 WHERE id = ? AND received_at = ?",
                error, eventId, row.get("received_at"));
        }
        return new ReplayResult(error == null, rowsWritten, error);
    }

    public Map<String, Object> summary(Long sourceId) {
        StringBuilder w = new StringBuilder(" WHERE received_at > now() - interval '7 days' ");
        List<Object> args = new ArrayList<>();
        if (sourceId != null) { w.append(" AND source_id = ? "); args.add(sourceId); }
        Map<String, Object> agg = jdbc.queryForMap(
            "SELECT COUNT(*) AS total, " +
            "       COUNT(*) FILTER (WHERE process_status='processed') AS processed, " +
            "       COUNT(*) FILTER (WHERE process_status='failed')    AS failed, " +
            "       COUNT(*) FILTER (WHERE process_status='pending')   AS pending " +
            "  FROM raw_event " + w, args.toArray());
        return agg;
    }

    private int writeToCdr(String resourceType, String sourceSystem, JsonNode raw, ObjectNode mapped) {
        if (resourceType == null) return 0;
        if (mapped != null && mapped.has("__skipped")) return 0;
        String src = pickSourceId(raw, mapped);
        if (src == null) return 0;
        return dispatcher.dispatch(resourceType, sourceSystem, src, mapped);
    }

    private String pickSourceId(JsonNode raw, ObjectNode mapped) {
        if (mapped.has("id")) return mapped.get("id").asText();
        JsonNode pid = mapped.path("patient").path("id");
        if (!pid.isMissingNode() && !pid.isNull()) return pid.asText();
        for (String key : new String[]{"id", "ID", "PAT_ID", "patient_id", "patientId"}) {
            JsonNode v = raw.get(key);
            if (v != null && !v.isNull()) return v.asText();
        }
        return null;
    }

    public record ReplayResult(boolean ok, int rowsWritten, String error) {}
    public record Page(List<Map<String, Object>> items, long total, long page, long size) {}
}
