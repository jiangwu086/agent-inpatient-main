package cn.chocwell.inpatient.connector.runtime;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

import javax.net.ssl.KeyManagerFactory;
import javax.net.ssl.SSLContext;
import javax.net.ssl.TrustManagerFactory;
import java.io.ByteArrayInputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.KeyFactory;
import java.security.KeyStore;
import java.security.MessageDigest;
import java.security.PrivateKey;
import java.security.cert.CertificateFactory;
import java.security.cert.X509Certificate;
import java.security.spec.PKCS8EncodedKeySpec;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 真实 HTTP 拉取器（Phase 1）。
 *
 * 支持的认证：
 *   - bearer : Authorization: Bearer {token}
 *   - basic  : Authorization: Basic base64(user:pass)
 *   - apikey : Header {authHeaderName}: {token}
 *   - none   : 不带认证
 *
 * 传输层：
 *   - mTLS  ： Request 携带 PEM 证书/私钥/CA，自动构造 SSLContext
 *             （缓存 HttpClient，按证书指纹复用，避免每次重建）
 *
 * OAuth2 在 OAuth2TokenManager 中先换 token，再以 bearer 注入。
 */
@Component
public class HttpFetcher {
    private final HttpClient defaultClient;
    private final ObjectMapper json = new ObjectMapper();
    private final ConcurrentHashMap<String, HttpClient> mtlsClients = new ConcurrentHashMap<>();

    public HttpFetcher() {
        this.defaultClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .followRedirects(HttpClient.Redirect.NORMAL)
            .build();
    }

    public Result fetch(Request req) {
        long start = System.currentTimeMillis();
        try {
            HttpRequest.Builder b = HttpRequest.newBuilder()
                .uri(URI.create(req.url()))
                .timeout(Duration.ofSeconds(req.timeoutSec() > 0 ? req.timeoutSec() : 60));

            // 通用 headers
            if (req.headers() != null) {
                for (Map.Entry<String, String> h : req.headers().entrySet()) {
                    b.header(h.getKey(), h.getValue());
                }
            }
            // 认证
            applyAuth(b, req);

            // method + body
            switch (req.method().toUpperCase()) {
                case "GET"    -> b.GET();
                case "DELETE" -> b.DELETE();
                case "POST"   -> b.POST(HttpRequest.BodyPublishers.ofString(req.body() == null ? "" : req.body(), StandardCharsets.UTF_8));
                case "PUT"    -> b.PUT(HttpRequest.BodyPublishers.ofString(req.body() == null ? "" : req.body(), StandardCharsets.UTF_8));
                default       -> b.GET();
            }
            if ((req.method().equalsIgnoreCase("POST") || req.method().equalsIgnoreCase("PUT"))
                && (req.headers() == null || !req.headers().containsKey("Content-Type"))) {
                b.header("Content-Type", "application/json; charset=utf-8");
            }

            HttpClient cli = pickClient(req);
            HttpResponse<String> resp = cli.send(b.build(), HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            long ms = System.currentTimeMillis() - start;
            String body = resp.body();
            JsonNode parsed = null;
            if (body != null && !body.isBlank() && (body.startsWith("{") || body.startsWith("["))) {
                try { parsed = json.readTree(body); } catch (Exception ignore) { /* 非 JSON */ }
            }
            return new Result(
                resp.statusCode() >= 200 && resp.statusCode() < 300,
                resp.statusCode(),
                body,
                parsed,
                null,
                ms
            );
        } catch (Exception e) {
            long ms = System.currentTimeMillis() - start;
            return new Result(false, 0, null, null, e.getClass().getSimpleName() + ": " + e.getMessage(), ms);
        }
    }

    private void applyAuth(HttpRequest.Builder b, Request req) {
        String type = req.authType() == null ? "none" : req.authType().toLowerCase();
        String token = req.authToken();
        switch (type) {
            case "bearer" -> {
                if (token != null && !token.isBlank()) b.header("Authorization", "Bearer " + token);
            }
            case "basic" -> {
                if (token != null && token.contains(":")) {
                    String encoded = Base64.getEncoder().encodeToString(token.getBytes(StandardCharsets.UTF_8));
                    b.header("Authorization", "Basic " + encoded);
                }
            }
            case "apikey" -> {
                String hn = (req.authHeaderName() == null || req.authHeaderName().isBlank()) ? "X-Api-Key" : req.authHeaderName();
                if (token != null) b.header(hn, token);
            }
            default -> { /* none */ }
        }
    }

    private HttpClient pickClient(Request req) {
        boolean hasMtls = req.mtlsCertPem() != null && !req.mtlsCertPem().isBlank()
            && req.mtlsKeyPem() != null && !req.mtlsKeyPem().isBlank();
        if (!hasMtls) return defaultClient;
        String fp = fingerprint(req.mtlsCertPem(), req.mtlsKeyPem(), req.mtlsCaPem());
        return mtlsClients.computeIfAbsent(fp, k -> buildMtlsClient(req.mtlsCertPem(), req.mtlsKeyPem(), req.mtlsCaPem()));
    }

    private String fingerprint(String cert, String key, String ca) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            md.update(cert.getBytes(StandardCharsets.UTF_8));
            md.update(key.getBytes(StandardCharsets.UTF_8));
            if (ca != null) md.update(ca.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(md.digest());
        } catch (Exception e) {
            throw new IllegalStateException("mtls fp failed", e);
        }
    }

    private HttpClient buildMtlsClient(String certPem, String keyPem, String caPem) {
        try {
            List<X509Certificate> clientChain = parseCertChain(certPem);
            PrivateKey pk = parsePrivateKey(keyPem);

            KeyStore ks = KeyStore.getInstance("PKCS12");
            ks.load(null, null);
            ks.setKeyEntry("client", pk, new char[0],
                clientChain.toArray(new java.security.cert.Certificate[0]));

            KeyManagerFactory kmf = KeyManagerFactory.getInstance(KeyManagerFactory.getDefaultAlgorithm());
            kmf.init(ks, new char[0]);

            TrustManagerFactory tmf;
            if (caPem != null && !caPem.isBlank()) {
                KeyStore ts = KeyStore.getInstance("PKCS12");
                ts.load(null, null);
                int i = 0;
                for (X509Certificate c : parseCertChain(caPem)) {
                    ts.setCertificateEntry("ca-" + (i++), c);
                }
                tmf = TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm());
                tmf.init(ts);
            } else {
                tmf = TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm());
                tmf.init((KeyStore) null); // 默认 JVM 信任库
            }

            SSLContext ctx = SSLContext.getInstance("TLS");
            ctx.init(kmf.getKeyManagers(), tmf.getTrustManagers(), null);

            return HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .followRedirects(HttpClient.Redirect.NORMAL)
                .sslContext(ctx)
                .build();
        } catch (Exception e) {
            throw new IllegalStateException("mTLS HttpClient 构造失败: " + e.getMessage(), e);
        }
    }

    private List<X509Certificate> parseCertChain(String pem) throws Exception {
        CertificateFactory cf = CertificateFactory.getInstance("X.509");
        List<X509Certificate> out = new ArrayList<>();
        int idx = 0;
        while (true) {
            int begin = pem.indexOf("-----BEGIN CERTIFICATE-----", idx);
            if (begin < 0) break;
            int end = pem.indexOf("-----END CERTIFICATE-----", begin);
            if (end < 0) break;
            String block = pem.substring(begin, end + "-----END CERTIFICATE-----".length());
            out.add((X509Certificate) cf.generateCertificate(new ByteArrayInputStream(block.getBytes(StandardCharsets.UTF_8))));
            idx = end + 1;
        }
        if (out.isEmpty()) throw new IllegalArgumentException("无 BEGIN CERTIFICATE 段，请确认 PEM 是否完整");
        return out;
    }

    private PrivateKey parsePrivateKey(String pem) throws Exception {
        String body = pem.replace("-----BEGIN PRIVATE KEY-----", "")
                         .replace("-----END PRIVATE KEY-----", "")
                         .replaceAll("\\s+", "");
        if (body.isEmpty()) throw new IllegalArgumentException("私钥必须为 PKCS#8 PEM（BEGIN PRIVATE KEY）");
        byte[] der = Base64.getDecoder().decode(body);
        PKCS8EncodedKeySpec spec = new PKCS8EncodedKeySpec(der);
        // 试 RSA → EC → DSA
        for (String alg : new String[]{"RSA", "EC", "DSA"}) {
            try { return KeyFactory.getInstance(alg).generatePrivate(spec); } catch (Exception ignore) {}
        }
        throw new IllegalArgumentException("无法识别的私钥算法（仅支持 RSA/EC/DSA PKCS#8）");
    }

    public record Request(
        String url,
        String method,
        Map<String, String> headers,
        String body,
        String authType,
        String authToken,
        String authHeaderName,
        int timeoutSec,
        String mtlsCertPem,
        String mtlsKeyPem,
        String mtlsCaPem
    ) {
        public Request(String url, String method, Map<String, String> headers, String body,
                       String authType, String authToken, String authHeaderName, int timeoutSec) {
            this(url, method, headers, body, authType, authToken, authHeaderName, timeoutSec, null, null, null);
        }
    }

    public record Result(
        boolean ok,
        int statusCode,
        String rawBody,
        JsonNode parsedJson,
        String error,
        long durationMs
    ) {}
}
