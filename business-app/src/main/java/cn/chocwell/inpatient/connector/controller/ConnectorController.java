package cn.chocwell.inpatient.connector.controller;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import cn.chocwell.inpatient.connector.dto.*;
import cn.chocwell.inpatient.connector.service.ConnectorService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/connector/connectors")
@Tag(name = "Connector · 数据源")
public class ConnectorController {
    private final ConnectorService service;

    public ConnectorController(ConnectorService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(summary = "Connector 列表")
    @RequiresPermission("connector:manage")
    public Result<PageResult<ConnectorDto>> list(@RequestParam(defaultValue = "1") long page,
                                                 @RequestParam(defaultValue = "20") long size,
                                                 @RequestParam(required = false) String q,
                                                 @RequestParam(required = false) String vendorType,
                                                 @RequestParam(required = false) String sourceType,
                                                 @RequestParam(required = false) String status,
                                                 @RequestParam(required = false) String direction) {
        return Result.ok(service.page(page, size, q, vendorType, sourceType, status, direction));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Connector 详情")
    @RequiresPermission("connector:manage")
    public Result<ConnectorDetailDto> detail(@PathVariable Long id) {
        return Result.ok(service.detail(id));
    }

    @PostMapping
    @Operation(summary = "创建 Connector")
    @RequiresPermission("connector:manage")
    @AuditLog(action = "connector_create", resourceType = "connector", module = "connector", category = "config_change", risk = "medium")
    public Result<ConnectorDetailDto> create(@Valid @RequestBody ConnectorCreateRequest req) {
        return Result.ok(service.create(req));
    }

    @PutMapping("/{id}")
    @Operation(summary = "更新 Connector")
    @RequiresPermission("connector:manage")
    @AuditLog(action = "connector_update", resourceType = "connector", module = "connector", category = "config_change", risk = "medium")
    public Result<ConnectorDetailDto> update(@PathVariable Long id, @RequestBody ConnectorUpdateRequest req) {
        return Result.ok(service.update(id, req));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "删除 Connector")
    @RequiresPermission("connector:manage")
    @AuditLog(action = "connector_delete", resourceType = "connector", module = "connector", category = "config_change", risk = "high")
    public Result<Void> delete(@PathVariable Long id) {
        service.delete(id);
        return Result.ok();
    }

    @PostMapping("/{id}/_start")
    @Operation(summary = "启动")
    @RequiresPermission("connector:manage")
    @AuditLog(action = "connector_start", resourceType = "connector", module = "connector", category = "config_change", risk = "medium")
    public Result<Void> start(@PathVariable Long id) {
        service.setStatus(id, "active");
        return Result.ok();
    }

    @PostMapping("/{id}/_stop")
    @Operation(summary = "停止")
    @RequiresPermission("connector:manage")
    @AuditLog(action = "connector_stop", resourceType = "connector", module = "connector", category = "config_change", risk = "high")
    public Result<Void> stop(@PathVariable Long id) {
        service.setStatus(id, "paused");
        return Result.ok();
    }

    @PostMapping("/{id}/_pause")
    @Operation(summary = "暂停")
    @RequiresPermission("connector:manage")
    @AuditLog(action = "connector_pause", resourceType = "connector", module = "connector", category = "config_change", risk = "medium")
    public Result<Void> pause(@PathVariable Long id) {
        service.setStatus(id, "paused");
        return Result.ok();
    }

    @PostMapping("/{id}/_resume")
    @Operation(summary = "恢复")
    @RequiresPermission("connector:manage")
    @AuditLog(action = "connector_resume", resourceType = "connector", module = "connector", category = "config_change", risk = "medium")
    public Result<Void> resume(@PathVariable Long id) {
        service.setStatus(id, "active");
        return Result.ok();
    }

    @PostMapping("/{id}/_test")
    @Operation(summary = "测试已有 Connector 连通性")
    @RequiresPermission("connector:manage")
    @AuditLog(action = "connector_test", resourceType = "connector", module = "connector", category = "config_change")
    public Result<Map<String, Object>> test(@PathVariable Long id) {
        return Result.ok(service.testConnection(id));
    }

    @PostMapping("/_test")
    @Operation(summary = "新建态测试（body 含 config）")
    @RequiresPermission("connector:manage")
    public Result<Map<String, Object>> testByConfig(@RequestBody ConnectorCreateRequest body) {
        return Result.ok(service.testConnectionByConfig(body));
    }

    @GetMapping("/{id}/events")
    @Operation(summary = "Connector 事件日志")
    @RequiresPermission("connector:manage")
    public Result<PageResult<ConnectorEventLogDto>> events(@PathVariable Long id,
                                                           @RequestParam(defaultValue = "1") long page,
                                                           @RequestParam(defaultValue = "50") long size,
                                                           @RequestParam(required = false) String level,
                                                           @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime from,
                                                           @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime to) {
        return Result.ok(service.eventPage(id, page, size, level, from, to));
    }
}
