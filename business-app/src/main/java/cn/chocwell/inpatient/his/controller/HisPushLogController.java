package cn.chocwell.inpatient.his.controller;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import cn.chocwell.inpatient.his.service.ConnectorPushService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/his/push-logs")
@Tag(name = "HIS · 推送日志")
public class HisPushLogController {

    private final ConnectorPushService service;

    public HisPushLogController(ConnectorPushService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(summary = "推送日志列表")
    @RequiresPermission("his:push_manage")
    public Result<PageResult<Map<String, Object>>> list(@RequestParam(defaultValue = "1") long page,
                                                        @RequestParam(defaultValue = "20") long size,
                                                        @RequestParam(required = false) String status,
                                                        @RequestParam(required = false) String resource) {
        return Result.ok(service.page(page, size, status, resource));
    }

    @GetMapping("/{id}")
    @Operation(summary = "推送日志详情")
    @RequiresPermission("his:push_manage")
    public Result<Map<String, Object>> detail(@PathVariable Long id) {
        return Result.ok(service.detail(id));
    }

    @PostMapping("/{id}/_retry")
    @Operation(summary = "手动重试")
    @RequiresPermission("his:push_manage")
    @AuditLog(action = "push_log_retry", resourceType = "connector_push_log",
              module = "his", category = "admin", risk = "high")
    public Result<Map<String, Object>> retry(@PathVariable Long id) {
        return Result.ok(service.detail(service.manualRetry(id).getId()));
    }

    @PostMapping("/{id}/_mark-dead")
    @Operation(summary = "标记死信")
    @RequiresPermission("his:push_manage")
    @AuditLog(action = "push_log_mark_dead", resourceType = "connector_push_log",
              module = "his", category = "admin", risk = "high")
    public Result<Void> markDead(@PathVariable Long id,
                                 @RequestBody(required = false) Map<String, Object> body) {
        String reason = body == null ? null : String.valueOf(body.get("reason"));
        service.markDead(id, reason);
        return Result.ok();
    }

    @GetMapping("/_fail-top")
    @Operation(summary = "故障 TOP N")
    @RequiresPermission("his:push_manage")
    public Result<List<Map<String, Object>>> failTop(@RequestParam(defaultValue = "5") int limit) {
        return Result.ok(service.failTop(limit));
    }
}
