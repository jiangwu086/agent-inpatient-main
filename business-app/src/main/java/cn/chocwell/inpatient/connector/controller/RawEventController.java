package cn.chocwell.inpatient.connector.controller;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import cn.chocwell.inpatient.connector.runtime.RawEventService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/connector/raw-events")
@Tag(name = "Connector · 原始事件")
public class RawEventController {
    private final RawEventService service;

    public RawEventController(RawEventService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(summary = "原始事件列表（按 source_id / status / event_type / 时间筛）")
    @RequiresPermission("connector:manage")
    public Result<RawEventService.Page> list(
            @RequestParam(required = false) Long sourceId,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String eventType,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime to,
            @RequestParam(defaultValue = "1") long page,
            @RequestParam(defaultValue = "20") long size) {
        return Result.ok(service.page(sourceId, status, eventType, from, to, page, Math.min(200, size)));
    }

    @GetMapping("/{id}")
    @Operation(summary = "原始事件详情（含完整 raw_payload）")
    @RequiresPermission("connector:manage")
    public Result<Map<String, Object>> detail(
            @PathVariable Long id,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime receivedAt) {
        return Result.ok(service.detail(id, receivedAt));
    }

    @PostMapping("/{id}/_replay")
    @Operation(summary = "手动重放：重新解析 + 跑映射 + 写 CDR")
    @RequiresPermission("connector:manage")
    @AuditLog(action = "raw_event_replay", resourceType = "raw_event", module = "connector",
              category = "operation", risk = "medium")
    public Result<RawEventService.ReplayResult> replay(
            @PathVariable Long id,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime receivedAt) {
        return Result.ok(service.replay(id, receivedAt));
    }

    @GetMapping("/_summary")
    @Operation(summary = "近 7 天聚合（按 source 或全局）")
    @RequiresPermission("connector:manage")
    public Result<Map<String, Object>> summary(@RequestParam(required = false) Long sourceId) {
        return Result.ok(service.summary(sourceId));
    }
}
