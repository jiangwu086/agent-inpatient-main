package cn.chocwell.inpatient.connector.controller;

import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.connector.runtime.WebhookReceiver;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.io.BufferedReader;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * 入站 webhook 端点。免 JWT，靠 HMAC-SHA256 + 时间戳头校验。
 *
 * HIS / LIS 推送方约定：
 *   POST /api/v1/connector/inbound/{code}
 *   Content-Type: application/json
 *   X-Timestamp:  毫秒时间戳
 *   X-Signature:  hex(HMAC_SHA256(sharedSecret, X-Timestamp + "." + body))
 *   Body:         事件 JSON（单条对象或数组）
 *
 * 响应 200 表示我方已收下；不代表已落 CDR（落 CDR 失败也会返 200，幂等重发由 raw_hash 去重）。
 */
@RestController
@RequestMapping("/api/v1/connector/inbound")
@Tag(name = "Connector · Webhook Inbound")
public class WebhookInboundController {
    private final WebhookReceiver receiver;

    public WebhookInboundController(WebhookReceiver receiver) {
        this.receiver = receiver;
    }

    @PostMapping(value = "/{code}", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "接收 HIS / LIS 等系统的入站推送（HMAC 校验）")
    public ResponseEntity<Result<Map<String, Object>>> receive(
            @PathVariable("code") String code,
            HttpServletRequest req,
            @RequestHeader(value = "X-Signature", required = false) String signature,
            @RequestHeader(value = "X-Timestamp", required = false) String timestamp,
            @RequestHeader(value = "X-Event-Type", required = false) String eventType) {
        String body = readBody(req);
        WebhookReceiver.Result r = receiver.receive(code, body, signature, timestamp, eventType);

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("ok", r.ok());
        data.put("eventId", r.eventId());
        data.put("rowsWritten", r.rowsWritten());
        if (r.error() != null) data.put("error", r.error());
        data.put("durationMs", r.durationMs());

        return ResponseEntity.status(r.httpStatus()).body(
            r.ok() ? Result.ok(data) : Result.error(r.httpStatus(), r.error() == null ? "rejected" : r.error())
        );
    }

    private String readBody(HttpServletRequest req) {
        try (BufferedReader br = req.getReader()) {
            StringBuilder sb = new StringBuilder();
            String line;
            while ((line = br.readLine()) != null) sb.append(line).append('\n');
            return sb.toString();
        } catch (Exception e) {
            return "";
        }
    }
}
