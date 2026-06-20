package cn.chocwell.inpatient.connector.runtime;

import cn.chocwell.inpatient.connector.entity.ConnectorSource;
import cn.chocwell.inpatient.connector.mapper.ConnectorSourceMapper;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 出站推送工人（outbox 模式）。
 *
 * 表：connector_push_log
 *   - 业务侧把推送任务 INSERT 进来，status='queued'
 *   - 工人扫描 queued / retrying 且 next_retry_at ≤ now 的行
 *   - 调 HttpFetcher.fetch 同步发出
 *   - 成功 → 'sent'；失败 → retry_count+1，指数退避，5 次后 'dead'
 *
 * 退避策略：next_retry_at = now + 2^retry_count 秒（封顶 1 小时）。
 */
@Component
public class ConnectorPushWorker {
    private static final Logger log = LoggerFactory.getLogger(ConnectorPushWorker.class);
    private static final int MAX_RETRY = 5;
    private static final int BATCH = 20;

    private final JdbcTemplate jdbc;
    private final ConnectorSourceMapper connectorMapper;
    private final HttpFetcher fetcher;
    private final CredentialVault vault;
    private final OAuth2TokenManager oauth2;
    private final ObjectMapper json = new ObjectMapper();

    public ConnectorPushWorker(JdbcTemplate jdbc, ConnectorSourceMapper connectorMapper,
                               HttpFetcher fetcher, CredentialVault vault,
                               OAuth2TokenManager oauth2) {
        this.jdbc = jdbc;
        this.connectorMapper = connectorMapper;
        this.fetcher = fetcher;
        this.vault = vault;
        this.oauth2 = oauth2;
    }

    @Scheduled(fixedDelay = 15_000L, initialDelay = 20_000L)
    public void tick() {
        try {
            List<Long> ids = jdbc.queryForList(
                "SELECT id FROM connector_push_log " +
                " WHERE status IN ('queued','retrying') AND (next_retry_at IS NULL OR next_retry_at <= now()) " +
                " ORDER BY id ASC LIMIT ?",
                Long.class, BATCH
            );
            for (Long id : ids) {
                try { processOne(id); }
                catch (Exception e) { log.warn("[push] row #{} failed: {}", id, e.getMessage()); }
            }
        } catch (Exception e) {
            log.warn("[push] tick failed: {}", e.getMessage());
        }
    }

    @Transactional
    public void processOne(Long id) {
        // 行级锁，避免多副本工人争抢
        Map<String, Object> row;
        try {
            row = jdbc.queryForMap(
                "SELECT * FROM connector_push_log WHERE id = ? FOR UPDATE SKIP LOCKED", id);
        } catch (Exception miss) {
            return; // 被别人拿走了
        }
        String status = (String) row.get("status");
        if (!"queued".equals(status) && !"retrying".equals(status)) return;

        jdbc.update("UPDATE connector_push_log SET status='sending' WHERE id = ?", id);

        Long connectorId = row.get("connector_id") instanceof Number n ? n.longValue() : null;
        ConnectorSource conn = connectorId == null ? null : connectorMapper.selectById(connectorId);
        if (conn == null) {
            markDead(id, "connector_id 为空或不存在");
            return;
        }
        Map<String, Object> cfg = loadConnectorConfig(connectorId);

        // URL = baseUrl + endpoint_path
        String baseUrl = (String) cfg.getOrDefault("baseUrl", conn.getEndpoint());
        String path = (String) row.get("endpoint_path");
        if (path == null || path.isBlank()) {
            markDead(id, "endpoint_path 为空");
            return;
        }
        String url = (baseUrl == null ? "" : baseUrl.replaceAll("/+$", ""))
                   + (path.startsWith("/") ? path : "/" + path);

        // 解密凭据 + 处理 OAuth2
        String authType = (String) cfg.getOrDefault("authType", "none");
        String authToken = vault.decrypt((String) cfg.get("authToken"));
        String authHeaderName = (String) cfg.get("authHeaderName");
        if ("oauth2".equalsIgnoreCase(authType)) {
            try {
                authToken = oauth2.acquire(
                    (String) cfg.get("oauth2TokenUrl"),
                    (String) cfg.get("oauth2ClientId"),
                    vault.decrypt((String) cfg.get("oauth2ClientSecret")),
                    (String) cfg.get("oauth2Scope"),
                    "basic".equalsIgnoreCase((String) cfg.getOrDefault("oauth2AuthMethod", "form"))
                );
                authType = "bearer";
            } catch (Exception e) {
                bumpRetry(id, row, "OAuth2 失败: " + e.getMessage());
                return;
            }
        }
        String mtlsCertPem = (String) cfg.get("mtlsCertPem");
        String mtlsKeyPem  = vault.decrypt((String) cfg.get("mtlsKeyPem"));
        String mtlsCaPem   = (String) cfg.get("mtlsCaPem");

        // headers
        Map<String, String> headers = new LinkedHashMap<>();
        Object reqHeaders = row.get("request_headers");
        if (reqHeaders != null) {
            try {
                JsonNode n = json.readTree(reqHeaders.toString());
                n.fieldNames().forEachRemaining(k -> headers.put(k, n.path(k).asText()));
            } catch (Exception ignore) {}
        }

        String method = row.get("request_method") instanceof String m && !m.isBlank() ? m : "POST";
        String body = row.get("request_payload") == null ? null : row.get("request_payload").toString();

        HttpFetcher.Request req = new HttpFetcher.Request(
            url, method, headers, body,
            authType, authToken, authHeaderName, 60,
            mtlsCertPem, mtlsKeyPem, mtlsCaPem
        );
        OffsetDateTime sentAt = OffsetDateTime.now();
        HttpFetcher.Result r = fetcher.fetch(req);
        OffsetDateTime recvAt = OffsetDateTime.now();

        if (r.ok()) {
            jdbc.update(
                "UPDATE connector_push_log SET status='sent', response_status=?, response_body=?, " +
                "request_sent_at=?, response_received_at=?, duration_ms=?, last_error=NULL " +
                "WHERE id = ?",
                r.statusCode(), truncate(r.rawBody(), 8192),
                sentAt, recvAt, (int) r.durationMs(), id
            );
        } else {
            String err = r.error() != null ? r.error() : ("HTTP " + r.statusCode());
            jdbc.update(
                "UPDATE connector_push_log SET response_status=?, response_body=?, " +
                "request_sent_at=?, response_received_at=?, duration_ms=? WHERE id = ?",
                r.statusCode(), truncate(r.rawBody(), 8192),
                sentAt, recvAt, (int) r.durationMs(), id
            );
            bumpRetry(id, row, err);
        }
    }

    private void bumpRetry(Long id, Map<String, Object> row, String err) {
        int rc = row.get("retry_count") instanceof Number n ? n.intValue() : 0;
        int next = rc + 1;
        if (next >= MAX_RETRY) {
            markDead(id, "重试 " + next + " 次后仍失败: " + err);
            return;
        }
        long backoff = Math.min(3600L, (long) Math.pow(2, next));
        jdbc.update(
            "UPDATE connector_push_log SET status='retrying', retry_count=?, " +
            "next_retry_at = now() + (? || ' seconds')::interval, last_error=? WHERE id = ?",
            next, backoff, truncate(err, 1024), id
        );
        log.info("[push] row #{} retry={} backoff={}s err={}", id, next, backoff, truncate(err, 120));
    }

    private void markDead(Long id, String err) {
        jdbc.update(
            "UPDATE connector_push_log SET status='dead', last_error=?, next_retry_at=NULL WHERE id = ?",
            truncate(err, 1024), id);
        log.warn("[push] row #{} → DEAD: {}", id, err);
    }

    private Map<String, Object> loadConnectorConfig(Long connectorId) {
        try {
            String cfgJson = jdbc.queryForObject(
                "SELECT config_json::text FROM connector_source WHERE id = ?",
                String.class, connectorId
            );
            if (cfgJson == null || cfgJson.isBlank() || "null".equals(cfgJson)) return new LinkedHashMap<>();
            JsonNode root = json.readTree(cfgJson);
            JsonNode rest = root.get("restConfig");
            JsonNode use = (rest != null && rest.isObject()) ? rest : root;
            Map<String, Object> out = new LinkedHashMap<>();
            use.fieldNames().forEachRemaining((k) -> out.put(k, asValue(use.get(k))));
            return out;
        } catch (Exception ignore) {
            return new HashMap<>();
        }
    }

    private Object asValue(JsonNode n) {
        if (n == null || n.isNull()) return null;
        if (n.isTextual()) return n.asText();
        if (n.isBoolean()) return n.asBoolean();
        if (n.isInt() || n.isLong()) return n.asLong();
        if (n.isDouble()) return n.asDouble();
        return n.toString();
    }

    private String truncate(String s, int max) {
        if (s == null) return null;
        return s.length() > max ? s.substring(0, max) + "..." : s;
    }
}
