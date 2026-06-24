package cn.chocwell.inpatient.connector.runtime;

import cn.chocwell.inpatient.connector.entity.ConnectorEndpoint;
import cn.chocwell.inpatient.connector.entity.ConnectorSource;
import cn.chocwell.inpatient.connector.mapper.ConnectorEndpointMapper;
import cn.chocwell.inpatient.connector.mapper.ConnectorSourceMapper;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.time.OffsetDateTime;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Endpoint 单次执行主流程（Phase 1）：
 *   1. 读 endpoint 配置 + 所属 Connector
 *   2. 解密凭据
 *   3. HttpFetcher 发请求 → 得到 JSON
 *   4. 如果关联了 mapping_id：MappingExecutor 跑映射
 *   5. 如果 resourceType=patient：CdrWriter UPSERT
 *   6. 更新 endpoint last_pulled_at / last_status / last_rows + 写 connector_event_log
 *
 * 返回结果对象供 UI 试拉展示 + Scheduler 串接。
 */
@Service
public class EndpointExecutor {
    private final ConnectorEndpointMapper endpointMapper;
    private final ConnectorSourceMapper connectorMapper;
    private final HttpFetcher fetcher;
    private final MappingExecutor mapper;
    private final CdrWriter cdr;
    private final CdrDispatcher dispatcher;
    private final CredentialVault vault;
    private final JdbcTemplate jdbc;
    private final OAuth2TokenManager oauth2;
    private final JdbcDataSourceManager jdbcPools;
    private final DbPullFetcher dbFetcher;
    private final ObjectMapper json = new ObjectMapper();

    public EndpointExecutor(ConnectorEndpointMapper endpointMapper,
                            ConnectorSourceMapper connectorMapper,
                            HttpFetcher fetcher,
                            MappingExecutor mapper,
                            CdrWriter cdr,
                            CdrDispatcher dispatcher,
                            CredentialVault vault,
                            JdbcTemplate jdbc,
                            OAuth2TokenManager oauth2,
                            JdbcDataSourceManager jdbcPools,
                            DbPullFetcher dbFetcher) {
        this.endpointMapper = endpointMapper;
        this.connectorMapper = connectorMapper;
        this.fetcher = fetcher;
        this.mapper = mapper;
        this.cdr = cdr;
        this.dispatcher = dispatcher;
        this.vault = vault;
        this.jdbc = jdbc;
        this.oauth2 = oauth2;
        this.jdbcPools = jdbcPools;
        this.dbFetcher = dbFetcher;
    }

    public ExecuteResult execute(Long endpointId, boolean dryRun) {
        ConnectorEndpoint ep = endpointMapper.selectById(endpointId);
        if (ep == null) return ExecuteResult.failed("endpoint 不存在");
        ConnectorSource conn = connectorMapper.selectById(ep.getConnectorId());
        if (conn == null) return ExecuteResult.failed("Connector 不存在");

        String sourceType = conn.getSourceType() == null ? "rest_api_pull" : conn.getSourceType();
        return switch (sourceType) {
            case "db_pull"            -> executeDbPull(ep, conn, dryRun);
            case "rest_api_pull"      -> executeRest(ep, conn, dryRun, false);
            case "fhir_subscription"  -> executeRest(ep, conn, dryRun, true);
            default                   -> ExecuteResult.failed("source_type=" + sourceType + " 暂未实现");
        };
    }

    // ============================== REST / FHIR ==============================

    private ExecuteResult executeRest(ConnectorEndpoint ep, ConnectorSource conn, boolean dryRun, boolean fhirBundle) {
        // 读取 connector 配置（base_url + auth）
        // fhir_subscription 优先读 fhirConfig 子对象，rest_api_pull 读 restConfig
        Map<String, Object> cfg = loadConnectorConfig(conn.getId(), fhirBundle ? "fhirConfig" : "restConfig");
        String baseUrl = (String) cfg.getOrDefault("baseUrl", conn.getEndpoint());
        String authType = (String) cfg.getOrDefault("authType", "none");
        String authTokenEnc = (String) cfg.get("authToken");
        String authToken = vault.decrypt(authTokenEnc);
        String authHeaderName = (String) cfg.get("authHeaderName");
        @SuppressWarnings("unchecked")
        Map<String, String> commonHeaders = (Map<String, String>) cfg.getOrDefault("commonHeaders", new HashMap<>());

        // OAuth2 client_credentials：先换 token，再以 bearer 注入
        if ("oauth2".equalsIgnoreCase(authType)) {
            try {
                String tokenUrl = (String) cfg.get("oauth2TokenUrl");
                String clientId = (String) cfg.get("oauth2ClientId");
                String clientSecret = vault.decrypt((String) cfg.get("oauth2ClientSecret"));
                String scope = (String) cfg.get("oauth2Scope");
                boolean basicAuth = "basic".equalsIgnoreCase((String) cfg.getOrDefault("oauth2AuthMethod", "form"));
                authToken = oauth2.acquire(tokenUrl, clientId, clientSecret, scope, basicAuth);
                authType = "bearer";   // 后续走 bearer
            } catch (Exception e) {
                return failResult(ep, "OAuth2 取 token 失败: " + e.getMessage());
            }
        }

        // mTLS（与 bearer/apikey/none 正交，凡是配了证书都启用）
        String mtlsCertPem = (String) cfg.get("mtlsCertPem");
        String mtlsKeyPem  = vault.decrypt((String) cfg.get("mtlsKeyPem"));
        String mtlsCaPem   = (String) cfg.get("mtlsCaPem");
        if ("mtls".equalsIgnoreCase(authType)) authType = "none"; // 单 mTLS 场景

        // 简单替换 {{lastSync}}
        String path = ep.getPath() == null ? "" : ep.getPath();
        String lastSync = ep.getLastPulledAt() == null ? "" : ep.getLastPulledAt().toString();
        path = path.replace("{{lastSync}}", lastSync).replace("{{since}}", lastSync);
        String url = (baseUrl == null ? "" : baseUrl.replaceAll("/+$", "")) + (path.startsWith("/") ? path : "/" + path);

        HttpFetcher.Request req = new HttpFetcher.Request(
            url, ep.getHttpMethod() == null ? "GET" : ep.getHttpMethod(),
            commonHeaders, ep.getBodyTemplate(),
            authType, authToken, authHeaderName,
            60,
            mtlsCertPem, mtlsKeyPem, mtlsCaPem
        );
        HttpFetcher.Result r = fetcher.fetch(req);

        ExecuteResult exec = new ExecuteResult();
        exec.ok = r.ok();
        exec.statusCode = r.statusCode();
        exec.durationMs = r.durationMs();
        exec.error = r.error();
        exec.rawSample = r.rawBody() == null ? null : (r.rawBody().length() > 4096 ? r.rawBody().substring(0, 4096) + "...(truncated)" : r.rawBody());

        // 应用 mapping
        if (r.ok() && r.parsedJson() != null && ep.getMappingId() != null) {
            List<MappingExecutor.FieldRule> rules = loadMappingRules(ep.getMappingId());
            JsonNode src = r.parsedJson();
            if (fhirBundle) src = unwrapFhirBundle(src);
            // 如果是数组取每条
            if (src.isArray()) {
                int rowsWritten = 0;
                for (JsonNode row : src) {
                    ObjectNode mapped = mapper.apply(row, rules);
                    if (exec.mappedSample == null) exec.mappedSample = mapped.toPrettyString();
                    if (!dryRun) rowsWritten += writeToCdr(ep.getResourceType(), conn.getCode(), row, mapped);
                }
                exec.rowsWritten = rowsWritten;
            } else {
                ObjectNode mapped = mapper.apply(src, rules);
                exec.mappedSample = mapped.toPrettyString();
                if (!dryRun) exec.rowsWritten = writeToCdr(ep.getResourceType(), conn.getCode(), src, mapped);
            }
        }

        // 更新 endpoint 状态
        if (!dryRun) {
            ep.setLastPulledAt(OffsetDateTime.now());
            ep.setLastStatus(r.ok() ? "success" : "failed");
            ep.setLastError(r.error());
            ep.setLastRows(exec.rowsWritten);
            endpointMapper.updateById(ep);
            logHttpEvent(ep, r, exec);
        }
        return exec;
    }

    // ============================== DB Pull ==============================

    private ExecuteResult executeDbPull(ConnectorEndpoint ep, ConnectorSource conn, boolean dryRun) {
        ExecuteResult exec = new ExecuteResult();
        Map<String, Object> cfg = loadConnectorConfig(conn.getId(), "dbConfig");
        // 解密密码（与 rest_api_pull 一致，走 vault）
        Object pwd = cfg.get("password");
        if (pwd instanceof String s) cfg.put("password", vault.decrypt(s));

        javax.sql.DataSource ds;
        try {
            ds = jdbcPools.acquire(conn.getId(), cfg);
        } catch (Exception e) {
            return failResult(ep, "db 连接池构造失败: " + e.getMessage());
        }
        int fetchSize = ep.getFetchSize() == null ? 500 : ep.getFetchSize();
        DbPullFetcher.Result r = dbFetcher.fetch(ds, ep.getQueryTemplate(), ep.getLastPulledAt(), fetchSize);
        exec.ok = r.ok();
        exec.durationMs = r.durationMs();
        exec.error = r.error();
        exec.statusCode = r.ok() ? 200 : 0;
        // rawSample：留前 8 行 JSON 数组的预览，避免一次贴几万行
        if (r.rows() != null && r.rows().size() > 0) {
            com.fasterxml.jackson.databind.node.ArrayNode preview = json.createArrayNode();
            int n = Math.min(8, r.rows().size());
            for (int i = 0; i < n; i++) preview.add(r.rows().get(i));
            exec.rawSample = preview.toPrettyString();
        }

        if (r.ok() && ep.getMappingId() != null && r.rows() != null) {
            List<MappingExecutor.FieldRule> rules = loadMappingRules(ep.getMappingId());
            int rowsWritten = 0;
            for (JsonNode row : r.rows()) {
                ObjectNode mapped = mapper.apply(row, rules);
                if (exec.mappedSample == null) exec.mappedSample = mapped.toPrettyString();
                if (!dryRun) rowsWritten += writeToCdr(ep.getResourceType(), conn.getCode(), row, mapped);
            }
            exec.rowsWritten = rowsWritten;
        }

        if (!dryRun) {
            ep.setLastPulledAt(OffsetDateTime.now());
            ep.setLastStatus(r.ok() ? "success" : "failed");
            ep.setLastError(r.error());
            ep.setLastRows(exec.rowsWritten == null ? r.rowCount() : exec.rowsWritten);
            endpointMapper.updateById(ep);
            logDbEvent(ep, r, exec);
        }
        return exec;
    }

    private void logDbEvent(ConnectorEndpoint ep, DbPullFetcher.Result r, ExecuteResult exec) {
        try {
            jdbc.update(
                "INSERT INTO connector_event_log (connector_id, ts, level, event_type, resource_type, message, raw_payload) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?::jsonb)",
                ep.getConnectorId(), OffsetDateTime.now(),
                r.ok() ? "info" : "critical", "db_pull",
                ep.getResourceType(),
                "db_pull " + ep.getName() + " " + (r.ok() ? "rows=" + r.rowCount() : "failed: " + r.error()),
                json.writeValueAsString(Map.of(
                    "endpointId", ep.getId(),
                    "rowsFetched", r.rowCount(),
                    "rowsWritten", exec.rowsWritten == null ? 0 : exec.rowsWritten,
                    "durationMs", r.durationMs()
                ))
            );
        } catch (Exception ignore) {}
    }

    private Map<String, Object> loadConnectorConfig(Long connectorId) {
        return loadConnectorConfig(connectorId, "restConfig");
    }

    private Map<String, Object> loadConnectorConfig(Long connectorId, String preferChildKey) {
        try {
            String cfgJson = jdbc.queryForObject(
                "SELECT config_json::text FROM connector_source WHERE id = ?",
                String.class, connectorId
            );
            if (cfgJson == null || cfgJson.isBlank() || "null".equals(cfgJson)) return new LinkedHashMap<>();
            JsonNode root = json.readTree(cfgJson);
            JsonNode child = preferChildKey == null ? null : root.get(preferChildKey);
            JsonNode use = (child != null && child.isObject()) ? child : root;
            Map<String, Object> out = new LinkedHashMap<>();
            use.fieldNames().forEachRemaining((k) -> out.put(k, jsonNodeToValue(use.get(k))));
            return out;
        } catch (Exception ignore) {
            return new LinkedHashMap<>();
        }
    }

    private Object jsonNodeToValue(JsonNode n) {
        if (n == null || n.isNull()) return null;
        if (n.isTextual()) return n.asText();
        if (n.isBoolean()) return n.asBoolean();
        if (n.isInt() || n.isLong()) return n.asLong();
        if (n.isDouble()) return n.asDouble();
        if (n.isObject()) {
            Map<String, Object> m = new LinkedHashMap<>();
            n.fieldNames().forEachRemaining((k) -> m.put(k, jsonNodeToValue(n.get(k))));
            return m;
        }
        return n.toString();
    }

    private List<MappingExecutor.FieldRule> loadMappingRules(Long mappingId) {
        // mapping_yaml 字段在 connector_mapping 表里。Phase 1 先支持读取已存的 fields JSON (mapping_yaml 或单独子表)
        // 为了快速 e2e，这里使用 connector_mapping_field 子表（如有）
        try {
            return jdbc.query(
                "SELECT source_field, target_field, rule_type, transformation, default_value " +
                "FROM connector_mapping_field WHERE mapping_id = ? ORDER BY sort_order",
                ps -> ps.setLong(1, mappingId),
                (rs, i) -> new MappingExecutor.FieldRule(
                    rs.getString("source_field"),
                    rs.getString("target_field"),
                    rs.getString("rule_type"),
                    rs.getString("transformation"),
                    rs.getString("default_value")
                )
            );
        } catch (Exception e) {
            return java.util.Collections.emptyList();
        }
    }

    /**
     * 按 resourceType 分发到对应 CdrWriter。
     * mapped 输出的根可能直接是字段，也可能套了一层 (patient/encounter/observation/medicationRequest)。
     */
    private int writeToCdr(String resourceType, String sourceSystem, JsonNode raw, ObjectNode mapped) {
        if (resourceType == null) return 0;
        if (mapped != null && mapped.has("__skipped")) return 0;
        String src = pickSourceId(raw, mapped);
        if (src == null) return 0;
        return dispatcher.dispatch(resourceType, sourceSystem, src, mapped);
    }

    /**
     * 解包 FHIR R4 Bundle：{ resourceType:"Bundle", entry:[{resource:{...}}, ...] }
     * → ArrayNode([resource, ...])
     * 不是 Bundle 就原样返回。
     */
    private JsonNode unwrapFhirBundle(JsonNode src) {
        if (src == null || !src.isObject()) return src;
        JsonNode rt = src.get("resourceType");
        if (rt == null || !"Bundle".equals(rt.asText())) return src;
        JsonNode entries = src.get("entry");
        if (entries == null || !entries.isArray()) return src;
        com.fasterxml.jackson.databind.node.ArrayNode out = json.createArrayNode();
        for (JsonNode e : entries) {
            JsonNode resource = e.get("resource");
            if (resource != null && !resource.isNull()) out.add(resource);
        }
        return out.isEmpty() ? src : out;
    }

    private String pickSourceId(JsonNode raw, ObjectNode mapped) {
        // 优先 mapped.id 或 mapped.patient.id；否则 raw 任意 ID 字段
        if (mapped.has("id")) return mapped.get("id").asText();
        JsonNode pid = mapped.path("patient").path("id");
        if (!pid.isMissingNode() && !pid.isNull()) return pid.asText();
        for (String key : new String[]{"id", "ID", "PAT_ID", "patient_id", "patientId"}) {
            JsonNode v = raw.get(key);
            if (v != null && !v.isNull()) return v.asText();
        }
        return null;
    }

    private void logHttpEvent(ConnectorEndpoint ep, HttpFetcher.Result r, ExecuteResult exec) {
        try {
            jdbc.update(
                "INSERT INTO connector_event_log (connector_id, ts, level, event_type, resource_type, message, raw_payload) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?::jsonb)",
                ep.getConnectorId(),
                OffsetDateTime.now(),
                r.ok() ? "info" : "critical",
                "endpoint_pull",
                ep.getResourceType(),
                "endpoint " + ep.getName() + " " + (r.ok() ? "ok" : "failed: " + r.error()),
                json.writeValueAsString(Map.of(
                    "endpointId", ep.getId(),
                    "url", ep.getPath(),
                    "statusCode", r.statusCode(),
                    "durationMs", r.durationMs(),
                    "rowsWritten", exec.rowsWritten == null ? 0 : exec.rowsWritten
                ))
            );
        } catch (Exception ignore) { /* 不让日志失败阻塞主流程 */ }
    }

    private ExecuteResult failResult(ConnectorEndpoint ep, String msg) {
        ep.setLastPulledAt(OffsetDateTime.now());
        ep.setLastStatus("failed");
        ep.setLastError(msg);
        endpointMapper.updateById(ep);
        try {
            jdbc.update(
                "INSERT INTO connector_event_log (connector_id, ts, level, event_type, resource_type, message, raw_payload) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?::jsonb)",
                ep.getConnectorId(), OffsetDateTime.now(), "critical", "endpoint_pull",
                ep.getResourceType(), msg, "{}"
            );
        } catch (Exception ignore) {}
        return ExecuteResult.failed(msg);
    }

    public static class ExecuteResult {
        public boolean ok;
        public int statusCode;
        public long durationMs;
        public String error;
        public String rawSample;
        public String mappedSample;
        public Integer rowsWritten;

        public static ExecuteResult failed(String msg) {
            ExecuteResult r = new ExecuteResult();
            r.ok = false; r.error = msg;
            return r;
        }
    }
}
