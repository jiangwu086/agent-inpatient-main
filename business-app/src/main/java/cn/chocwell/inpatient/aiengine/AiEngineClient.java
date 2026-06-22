package cn.chocwell.inpatient.aiengine;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Python ai-engine 客户端（业务层唯一 LLM 入口）。
 *
 * 所有需要 LLM 抽取 / 嵌入 / 评估的代码必须走这里。直接连 vLLM/Qwen 的写法
 * 一律拒绝（见 CLAUDE.md "LLM 调用 → 走 AiEngineClient 抽象层"）。
 */
@Component
public class AiEngineClient {
    private static final Logger log = LoggerFactory.getLogger(AiEngineClient.class);
    private final HttpClient http = HttpClient.newBuilder()
        .connectTimeout(Duration.ofSeconds(10))
        .version(HttpClient.Version.HTTP_1_1)  // 强制 HTTP/1.1，HTTP/2 在某些 FastAPI/uvicorn 路径上 body 解析不一致
        .build();
    private final ObjectMapper json = new ObjectMapper()
        // BigDecimal 序列化为普通十进制（30 而非 3E+1），下游 FastAPI/pydantic 接不了科学计数法
        .configure(com.fasterxml.jackson.databind.SerializationFeature.WRITE_BIGDECIMAL_AS_PLAIN, true);
    private final String baseUrl;

    public AiEngineClient(@Value("${ai-engine.base-url:http://localhost:8000}") String baseUrl) {
        this.baseUrl = baseUrl.replaceAll("/+$", "");
    }

    /**
     * 结构化抽取：从一段自由文本里抽出指定 schema 的字段（mapping 引擎 llm_extract 用）。
     * ai-engine 必须实现 POST /v1/extract，请求体 { text, schema, hint }，
     * 响应 { ok, extracted: {...}, model, durationMs }
     */
    public ExtractResult extract(String text, String fieldHint, Map<String, Object> schemaProps) {
        if (text == null || text.isBlank()) return ExtractResult.empty();
        try {
            ObjectNode body = json.createObjectNode();
            body.put("text", text);
            body.put("hint", fieldHint == null ? "" : fieldHint);
            ObjectNode schema = body.putObject("schema");
            schema.put("type", "object");
            ObjectNode props = schema.putObject("properties");
            if (schemaProps != null) {
                for (var e : schemaProps.entrySet()) {
                    ObjectNode p = props.putObject(e.getKey());
                    p.put("type", e.getValue() == null ? "string" : String.valueOf(e.getValue()));
                }
            } else {
                props.putObject("value").put("type", "string");
            }
            HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(baseUrl + "/v1/extract"))
                .timeout(Duration.ofSeconds(30))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body), StandardCharsets.UTF_8))
                .build();
            HttpResponse<String> resp = http.send(req, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                log.warn("[ai-engine] extract HTTP {}: {}", resp.statusCode(), truncate(resp.body()));
                return ExtractResult.failed("HTTP " + resp.statusCode());
            }
            JsonNode root = json.readTree(resp.body());
            JsonNode ex = root.path("extracted");
            Map<String, Object> out = new LinkedHashMap<>();
            if (ex.isObject()) {
                ex.fieldNames().forEachRemaining(k -> out.put(k, ex.path(k).isValueNode() ? ex.path(k).asText() : ex.path(k).toString()));
            }
            return new ExtractResult(true, out, null);
        } catch (Exception e) {
            log.warn("[ai-engine] extract failed: {}", e.getMessage());
            return ExtractResult.failed(e.getMessage());
        }
    }

    /**
     * 审方智能体调用：ai-engine POST /v1/prescription/review。
     * 失败 / 不可解析 → 返回 failed result（调用方决定是否兜底）
     */
    public ReviewResult reviewPrescription(Map<String, Object> patient, Map<String, Object> medication, String requestId) {
        try {
            ObjectNode body = json.createObjectNode();
            body.set("patient",    json.valueToTree(patient));
            body.set("medication", json.valueToTree(medication));
            if (requestId != null) body.put("requestId", requestId);
            String bodyJson = json.writeValueAsString(body);
            // 不打印患者 body（含 PII）；仅记端点与字节数，便于排障
            log.info("[ai-engine] review → {} ({} bytes)", baseUrl + "/v1/prescription/review", bodyJson.length());
            byte[] payload = bodyJson.getBytes(StandardCharsets.UTF_8);
            HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(baseUrl + "/v1/prescription/review"))
                .timeout(Duration.ofSeconds(30))
                .header("Content-Type", "application/json; charset=utf-8")
                .POST(HttpRequest.BodyPublishers.ofByteArray(payload))
                .build();
            HttpResponse<String> resp = http.send(req, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                log.warn("[ai-engine] review HTTP {}: {}", resp.statusCode(), truncate(resp.body()));
                return ReviewResult.failed("HTTP " + resp.statusCode());
            }
            return new ReviewResult(true, resp.body(), null);
        } catch (Exception e) {
            log.warn("[ai-engine] review failed: {}", e.getMessage());
            return ReviewResult.failed(e.getMessage());
        }
    }

    /**
     * 通用 LLM chat — 任意 agent 都能调用，直接走 ai-engine /v1/chat/completions 透传到下游 LLM。
     * 用于审方以外的 agent（药学查房 / TDM 解读 / 个体化给药 / 出院教育 等）做 demo 演示。
     */
    public ReviewResult chat(String systemPrompt, String userPrompt, int maxTokens) {
        try {
            ObjectNode body = json.createObjectNode();
            body.put("system", systemPrompt == null ? "你是临床药师。" : systemPrompt);
            body.put("user", userPrompt);
            body.put("maxTokens", maxTokens);
            byte[] payload = json.writeValueAsBytes(body);
            HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(baseUrl + "/v1/chat"))
                .timeout(Duration.ofSeconds(60))
                .header("Content-Type", "application/json; charset=utf-8")
                .POST(HttpRequest.BodyPublishers.ofByteArray(payload))
                .build();
            HttpResponse<String> resp = http.send(req, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                log.warn("[ai-engine] chat HTTP {}: {}", resp.statusCode(), truncate(resp.body()));
                return ReviewResult.failed("HTTP " + resp.statusCode());
            }
            return new ReviewResult(true, resp.body(), null);
        } catch (Exception e) {
            log.warn("[ai-engine] chat failed: {}", e.getMessage());
            return ReviewResult.failed(e.getMessage());
        }
    }

    public boolean healthy() {
        try {
            HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(baseUrl + "/health"))   // ai-engine 暴露的是 /health（非 /healthz）
                .timeout(Duration.ofSeconds(3))
                .GET().build();
            HttpResponse<String> r = http.send(req, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            return r.statusCode() == 200;
        } catch (Exception e) { return false; }
    }

    private String truncate(String s) { return s == null ? "" : (s.length() > 256 ? s.substring(0, 256) + "..." : s); }

    public record ExtractResult(boolean ok, Map<String, Object> extracted, String error) {
        public static ExtractResult empty()              { return new ExtractResult(true, Map.of(), null); }
        public static ExtractResult failed(String err)   { return new ExtractResult(false, Map.of(), err); }
    }

    public record ReviewResult(boolean ok, String rawJson, String error) {
        public static ReviewResult failed(String err) { return new ReviewResult(false, null, err); }
    }
}
