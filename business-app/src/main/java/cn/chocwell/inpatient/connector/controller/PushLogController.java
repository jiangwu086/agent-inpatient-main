package cn.chocwell.inpatient.connector.controller;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import cn.chocwell.inpatient.connector.runtime.PushLogService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/connector/push-log")
@Tag(name = "Connector · outbox 推送日志")
public class PushLogController {
    private final PushLogService service;

    public PushLogController(PushLogService service) { this.service = service; }

    @GetMapping
    @Operation(summary = "outbox 列表（按 connector / status / resource_type 筛）")
    @RequiresPermission("connector:manage")
    public Result<PushLogService.Page> list(
            @RequestParam(required = false) Long connectorId,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String resourceType,
            @RequestParam(defaultValue = "1") long page,
            @RequestParam(defaultValue = "20") long size) {
        return Result.ok(service.page(connectorId, status, resourceType, page, Math.min(200, size)));
    }

    @GetMapping("/{id}")
    @Operation(summary = "outbox 详情（含 payload / 响应 / 错误）")
    @RequiresPermission("connector:manage")
    public Result<Map<String, Object>> detail(@PathVariable Long id) {
        return Result.ok(service.detail(id));
    }

    @PostMapping("/{id}/_requeue")
    @Operation(summary = "把 dead 行重新入队（status → queued）")
    @RequiresPermission("connector:manage")
    @AuditLog(action = "push_log_requeue", resourceType = "connector_push_log",
              module = "connector", category = "operation", risk = "medium")
    public Result<Boolean> requeue(@PathVariable Long id) {
        return Result.ok(service.requeue(id));
    }

    @PostMapping("/{id}/_cancel")
    @Operation(summary = "把 queued/retrying 行标记为 dead（放弃重发）")
    @RequiresPermission("connector:manage")
    @AuditLog(action = "push_log_cancel", resourceType = "connector_push_log",
              module = "connector", category = "operation", risk = "medium")
    public Result<Boolean> cancel(@PathVariable Long id) {
        return Result.ok(service.cancel(id));
    }

    @GetMapping("/_summary")
    @Operation(summary = "近 7 天 outbox 聚合")
    @RequiresPermission("connector:manage")
    public Result<Map<String, Object>> summary(@RequestParam(required = false) Long connectorId) {
        return Result.ok(service.summary(connectorId));
    }
}
