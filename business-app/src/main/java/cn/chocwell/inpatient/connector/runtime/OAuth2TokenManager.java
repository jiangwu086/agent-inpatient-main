package cn.chocwell.inpatient.connector.runtime;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * OAuth2 client_credentials Token 管理。
 *
 * 缓存策略：按 (tokenUrl + clientId + scope) 缓存 access_token，提前 60s 过期。
 * 凭据本身已在 ConnectorService 入库时被 vault 加密，调用方负责先 decrypt。
 *
 * 失败处理：抛 IllegalStateException，上层 EndpointExecutor 统一记入 connector_event_log。
 */
@Component
public class OAuth2TokenManager {
    private static final Logger log = LoggerFactory.getLogger(OAuth2TokenManager.class);
    private final HttpClient client = HttpClient.newBuilder()
        .connectTimeout(Duration.ofSeconds(10))
        .build();
    private final ObjectMapper json = new ObjectMapper();
    private final ConcurrentHashMap<String, Entry> cache = new ConcurrentHashMap<>();

    public String acquire(String tokenUrl, String clientId, String clientSecret, String scope, boolean basicAuth) {
        if (tokenUrl == null || tokenUrl.isBlank()) throw new IllegalArgumentException("OAuth2 tokenUrl 为空");
        String key = tokenUrl + "|" + clientId + "|" + (scope == null ? "" : scope);
        Entry e = cache.get(key);
        Instant now = Instant.now();
        if (e != null && e.expiresAt.isAfter(now.plusSeconds(60))) {
            return e.accessToken;
        }
        Entry fresh = fetch(tokenUrl, clientId, clientSecret, scope, basicAuth);
        cache.put(key, fresh);
        return fresh.accessToken;
    }

    public void invalidate(String tokenUrl, String clientId, String scope) {
        cache.remove(tokenUrl + "|" + clientId + "|" + (scope == null ? "" : scope));
    }

    private Entry fetch(String tokenUrl, String clientId, String clientSecret, String scope, boolean basicAuth) {
        try {
            List<String> form = new ArrayList<>();
            form.add("grant_type=client_credentials");
            if (scope != null && !scope.isBlank()) form.add("scope=" + URLEncoder.encode(scope, StandardCharsets.UTF_8));
            if (!basicAuth) {
                form.add("client_id=" + URLEncoder.encode(clientId == null ? "" : clientId, StandardCharsets.UTF_8));
                form.add("client_secret=" + URLEncoder.encode(clientSecret == null ? "" : clientSecret, StandardCharsets.UTF_8));
            }
            HttpRequest.Builder b = HttpRequest.newBuilder()
                .uri(URI.create(tokenUrl))
                .timeout(Duration.ofSeconds(15))
                .header("Content-Type", "application/x-www-form-urlencoded")
                .header("Accept", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(String.join("&", form), StandardCharsets.UTF_8));
            if (basicAuth) {
                String raw = (clientId == null ? "" : clientId) + ":" + (clientSecret == null ? "" : clientSecret);
                b.header("Authorization", "Basic " + Base64.getEncoder().encodeToString(raw.getBytes(StandardCharsets.UTF_8)));
            }
            HttpResponse<String> resp = client.send(b.build(), HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                throw new IllegalStateException("OAuth2 token endpoint 返回 " + resp.statusCode() + ": " + truncate(resp.body()));
            }
            JsonNode root = json.readTree(resp.body());
            String token = root.path("access_token").asText(null);
            if (token == null || token.isBlank()) throw new IllegalStateException("响应缺少 access_token: " + truncate(resp.body()));
            long ttl = root.path("expires_in").asLong(3600);
            Instant expires = Instant.now().plusSeconds(Math.max(60, ttl));
            log.info("[oauth2] token fetched, tokenUrl={}, scope={}, ttl={}s", tokenUrl, scope, ttl);
            return new Entry(token, expires);
        } catch (RuntimeException re) {
            throw re;
        } catch (Exception ex) {
            throw new IllegalStateException("OAuth2 token 获取失败: " + ex.getMessage(), ex);
        }
    }

    private String truncate(String s) {
        if (s == null) return "";
        return s.length() > 256 ? s.substring(0, 256) + "..." : s;
    }

    record Entry(String accessToken, Instant expiresAt) {}
}
