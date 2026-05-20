package cn.chocwell.inpatient.settings.controller;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import cn.chocwell.inpatient.settings.service.AlertService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.*;

import java.io.BufferedReader;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/settings/alerts")
@Tag(name = "管理后台 · 监控告警")
public class AlertController {

    private final AlertService alertService;

    @Value("${chocwell.alerts.webhook-secret:}")
    private String webhookSecret;

    public AlertController(AlertService alertService) {
        this.alertService = alertService;
    }

    @GetMapping
    @Operation(summary = "告警列表")
    @RequiresPermission("system:monitor_view")
    public Result<PageResult<Map<String, Object>>> list(@RequestParam(defaultValue = "1") long page,
                                                        @RequestParam(defaultValue = "20") long size,
                                                        @RequestParam(required = false) String status,
                                                        @RequestParam(required = false) String level,
                                                        @RequestParam(required = false) String component) {
        return Result.ok(alertService.list(status, level, component, page, size));
    }

    @GetMapping("/{id}")
    @RequiresPermission("system:monitor_view")
    public Result<Map<String, Object>> detail(@PathVariable Long id) {
        return Result.ok(alertService.get(id));
    }

    @PostMapping("/{id}/_ack")
    @RequiresPermission("system:monitor_view")
    @AuditLog(action = "alert_ack", resourceType = "alert", module = "system", category = "admin")
    public Result<Void> ack(@PathVariable Long id, @RequestBody(required = false) Map<String, String> body) {
        String comment = body == null ? null : body.get("comment");
        alertService.ack(id, comment);
        return Result.ok();
    }

    @PostMapping("/{id}/_resolve")
    @RequiresPermission("system:monitor_view")
    @AuditLog(action = "alert_resolve", resourceType = "alert", module = "system", category = "admin")
    public Result<Void> resolve(@PathVariable Long id, @RequestBody(required = false) Map<String, String> body) {
        String resolution = body == null ? null : body.get("resolution");
        alertService.resolve(id, resolution);
        return Result.ok();
    }

    /**
     * Prometheus Alertmanager webhook 接收。
     * 白名单豁免 auth（whitelist 在 application.yml 配置）。共享 secret header 校验。
     */
    @PostMapping("/_webhook")
    public Result<Map<String, Object>> webhook(HttpServletRequest req,
                                               @RequestHeader(value = "X-Webhook-Secret", required = false) String secret) throws Exception {
        if (webhookSecret != null && !webhookSecret.isBlank()
                && !webhookSecret.equals(secret)) {
            return Result.error(cn.chocwell.inpatient.common.api.ErrorCode.UNAUTHORIZED, "webhook secret invalid");
        }
        StringBuilder sb = new StringBuilder();
        try (BufferedReader r = req.getReader()) {
            String line;
            while ((line = r.readLine()) != null) sb.append(line);
        }
        int n = alertService.receiveWebhook(sb.toString());
        return Result.ok(Map.of("received", n));
    }
}
