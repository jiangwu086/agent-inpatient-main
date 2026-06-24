package cn.chocwell.inpatient.connector.runtime;

import cn.chocwell.inpatient.common.util.IdGenerator;
import cn.chocwell.inpatient.connector.entity.ConnectorEndpoint;
import cn.chocwell.inpatient.connector.entity.ConnectorSource;
import cn.chocwell.inpatient.connector.mapper.ConnectorEndpointMapper;
import cn.chocwell.inpatient.connector.mapper.ConnectorSourceMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.OffsetDateTime;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;

/**
 * 入站 webhook 接收器。
 *
 * 流程：
 *   1. 按 code 找 Connector，校验 source_type='webhook' & status='active'
 *   2. 校 HMAC-SHA256（共享密钥来自 config_json.webhookConfig.sharedSecret，已 vault 加密）
 *   3. 计算 raw_hash 去重（最近 24h 同 hash 视为重放，直接 200 OK 不二次落库）
 *   4. 落 raw_event（process_status='pending'）
 *   5. 找到该 connector 默认 endpoint（path='/' 或第一条 enabled 的）→ 应用 mapping → 写 CDR
 *   6. 标 raw_event.process_status='processed' + 写 connector_event_log
 *
 * 安全：
 *   - 仅允许 Content-Type=application/json
 *   - 时间窗 5 分钟（X-Timestamp 头），防重放
 *   - HMAC 算法 sha256，header 名 X-Signature（hex）
 *   - 失败均返 401/400，不暴露内部错误
 */
@Service
public class WebhookReceiver {
    private static final Logger log = LoggerFactory.getLogger(WebhookReceiver.class);
    private static final long MAX_CLOCK_SKEW_MS = 5 * 60_000L;
    private static final long DEDUP_WINDOW_SEC = 86_400L;   // 24h

    private final ConnectorSourceMapper connectorMapper;
    private final ConnectorEndpointMapper endpointMapper;
    private final MappingExecutor mapper;
    private final CdrWriter cdr;
    private final CdrDispatcher dispatcher;
    private final CredentialVault vault;
    private final JdbcTemplate jdbc;
    private final IdGenerator idGen;
    private final ObjectMapper json = new ObjectMapper();

    public WebhookReceiver(ConnectorSourceMapper connectorMapper,
                           ConnectorEndpointMapper endpointMapper,
                           MappingExecutor mapper,
                           CdrWriter cdr,
                           CdrDispatcher dispatcher,
                           CredentialVault vault,
                           JdbcTemplate jdbc,
                           IdGenerator idGen) {
        this.connectorMapper = connectorMapper;
        this.endpointMapper = endpointMapper;
        this.mapper = mapper;
        this.cdr = cdr;
        this.dispatcher = dispatcher;
        this.vault = vault;
        this.jdbc = jdbc;
        this.idGen = idGen;
    }

    public Result receive(String connectorCode, String rawBody, String signatureHex, String timestampHeader, String eventType) {
        long started = System.currentTimeMillis();
        if (rawBody == null) return Result.bad(400, "empty body");

        ConnectorSource conn = connectorMapper.selectOne(
            new QueryWrapper<ConnectorSource>().eq("code", connectorCode).isNull("deleted_at"));
        if (conn == null) return Result.bad(404, "connector not found");
        if (!"webhook".equalsIgnoreCase(conn.getSourceType())) return Result.bad(400, "connector type mismatch");
        if (conn.getStatus() != null && !"active".equalsIgnoreCase(conn.getStatus())) return Result.bad(403, "connector inactive");

        // 1. HMAC + 时间窗
        Map<String, Object> cfg = loadWebhookCfg(conn.getId());
        String encryptedSecret = (String) cfg.getOrDefault("sharedSecret", cfg.get("secret"));
        String secret = vault.decrypt(encryptedSecret);
        if (secret == null || secret.isBlank()) {
            log.warn("[webhook] connector {} 未配置 sharedSecret，拒收", connectorCode);
            return Result.bad(401, "secret not configured");
        }
        if (timestampHeader != null && !timestampHeader.isBlank()) {
            try {
                long ts = Long.parseLong(timestampHeader);
                if (Math.abs(System.currentTimeMillis() - ts) > MAX_CLOCK_SKEW_MS) {
                    return Result.bad(401, "timestamp out of window");
                }
            } catch (NumberFormatException e) { return Result.bad(400, "bad X-Timestamp"); }
        }
        String signSubject = (timestampHeader == null ? "" : timestampHeader) + "." + rawBody;
        String expected = hmacSha256Hex(secret, signSubject);
        if (signatureHex == null || !constantTimeEquals(expected, signatureHex.trim().toLowerCase())) {
            return Result.bad(401, "signature mismatch");
        }

        // 2. 去重
        String rawHash = sha256Hex(rawBody);
        Integer dup = jdbc.queryForObject(
            "SELECT COUNT(*) FROM raw_event WHERE source_id = ? AND raw_hash = ? " +
            "  AND received_at > now() - (? || ' seconds')::interval",
            Integer.class, conn.getId(), rawHash, DEDUP_WINDOW_SEC);
        if (dup != null && dup > 0) {
            return Result.ok(0, "deduped", System.currentTimeMillis() - started);
        }

        // 3. 落 raw_event
        Long eventId = idGen.nextId();
        OffsetDateTime now = OffsetDateTime.now();
        try {
            jdbc.update(
                "INSERT INTO raw_event (id, source_id, event_type, raw_payload, raw_hash, received_at) " +
                "VALUES (?, ?, ?, ?::jsonb, ?, ?)",
                eventId, conn.getId(), nz(eventType, "webhook"),
                rawBody, rawHash, now
            );
        } catch (Exception e) {
            log.warn("[webhook] raw_event insert failed: {}", e.getMessage());
            return Result.bad(500, "persist failed");
        }

        // 4. 解析 + 跑 mapping + 写 CDR
        int rowsWritten = 0;
        String processError = null;
        try {
            JsonNode payload = json.readTree(rawBody);
            ConnectorEndpoint ep = resolveEndpoint(conn.getId());
            if (ep != null && ep.getMappingId() != null) {
                List<MappingExecutor.FieldRule> rules = loadMappingRules(ep.getMappingId());
                Iterable<JsonNode> rows = payload.isArray() ? payload : List.of(payload);
                for (JsonNode row : rows) {
                    ObjectNode mapped = mapper.apply(row, rules);
                    rowsWritten += writeToCdr(ep.getResourceType(), conn.getCode(), row, mapped);
                }
            }
            jdbc.update(
                "UPDATE raw_event SET process_status='processed', processed_at = ? WHERE id = ? AND received_at = ?",
                OffsetDateTime.now(), eventId, now);
        } catch (Exception e) {
            processError = e.getClass().getSimpleName() + ": " + e.getMessage();
            log.warn("[webhook] process failed eventId={}: {}", eventId, processError);
            jdbc.update(
                "UPDATE raw_event SET process_status='failed', process_error = ?, " +
                "retry_count = retry_count + 1 WHERE id = ? AND received_at = ?",
                processError, eventId, now);
        }

        // 5. 审计 event log
        try {
            jdbc.update(
                "INSERT INTO connector_event_log (connector_id, ts, level, event_type, resource_type, message, raw_payload) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?::jsonb)",
                conn.getId(), OffsetDateTime.now(),
                processError == null ? "info" : "warning",
                "webhook_inbound", null,
                "webhook ok=" + (processError == null) + " rows=" + rowsWritten,
                json.writeValueAsString(Map.of(
                    "eventId", eventId, "rawHash", rawHash, "rowsWritten", rowsWritten,
                    "error", processError == null ? "" : processError))
            );
        } catch (Exception ignore) {}

        return new Result(true, 200, eventId, rowsWritten, processError, System.currentTimeMillis() - started);
    }

    // ============================== helpers ==============================

    private Map<String, Object> loadWebhookCfg(Long connectorId) {
        try {
            String cfgJson = jdbc.queryForObject(
                "SELECT config_json::text FROM connector_source WHERE id = ?",
                String.class, connectorId);
            if (cfgJson == null) return Map.of();
            JsonNode root = json.readTree(cfgJson);
            JsonNode w = root.get("webhookConfig");
            JsonNode use = (w != null && w.isObject()) ? w : root;
            Map<String, Object> out = new java.util.LinkedHashMap<>();
            use.fieldNames().forEachRemaining(k -> out.put(k, use.get(k).isValueNode() ? use.get(k).asText() : use.get(k).toString()));
            return out;
        } catch (Exception e) {
            return Map.of();
        }
    }

    private ConnectorEndpoint resolveEndpoint(Long connectorId) {
        List<ConnectorEndpoint> eps = endpointMapper.selectList(
            new QueryWrapper<ConnectorEndpoint>().eq("connector_id", connectorId).eq("enabled", true)
                .orderByAsc("sort_order"));
        return eps.isEmpty() ? null : eps.get(0);
    }

    private List<MappingExecutor.FieldRule> loadMappingRules(Long mappingId) {
        return jdbc.query(
            "SELECT source_field, target_field, rule_type, transformation, default_value " +
            "FROM connector_mapping_field WHERE mapping_id = ? ORDER BY sort_order",
            ps -> ps.setLong(1, mappingId),
            (rs, i) -> new MappingExecutor.FieldRule(
                rs.getString("source_field"), rs.getString("target_field"),
                rs.getString("rule_type"), rs.getString("transformation"), rs.getString("default_value")
            )
        );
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

    private String hmacSha256Hex(String secret, String body) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(body.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException("hmac failed", e);
        }
    }

    private String sha256Hex(String s) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(s.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) { return ""; }
    }

    private boolean constantTimeEquals(String a, String b) {
        if (a == null || b == null || a.length() != b.length()) return false;
        int diff = 0;
        for (int i = 0; i < a.length(); i++) diff |= a.charAt(i) ^ b.charAt(i);
        return diff == 0;
    }

    private String nz(String s, String d) { return s == null || s.isBlank() ? d : s; }

    public record Result(boolean ok, int httpStatus, Long eventId, int rowsWritten, String error, long durationMs) {
        public static Result bad(int s, String e) { return new Result(false, s, null, 0, e, 0); }
        public static Result ok(int rows, String msg, long ms) { return new Result(true, 200, null, rows, msg, ms); }
    }
}
