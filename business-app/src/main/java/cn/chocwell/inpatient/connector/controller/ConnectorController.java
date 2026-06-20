package cn.chocwell.inpatient.connector.controller;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import cn.chocwell.inpatient.connector.dto.*;
import cn.chocwell.inpatient.connector.entity.ConnectorEndpoint;
import cn.chocwell.inpatient.connector.runtime.EndpointExecutor;
import cn.chocwell.inpatient.connector.service.ConnectorEndpointService;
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
    private final ConnectorEndpointService endpointService;
    private final EndpointExecutor endpointExecutor;

    public ConnectorController(ConnectorService service, ConnectorEndpointService endpointService, EndpointExecutor endpointExecutor) {
        this.service = service;
        this.endpointService = endpointService;
        this.endpointExecutor = endpointExecutor;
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

    // ─── Endpoints（rest_api_pull / db_pull 共用）───
    @GetMapping("/{id}/endpoints")
    @Operation(summary = "列出 Connector 下的所有 endpoint（rest_api_pull 或 db_pull）")
    @RequiresPermission("connector:manage")
    public Result<java.util.List<ConnectorEndpoint>> listEndpoints(@PathVariable Long id) {
        return Result.ok(endpointService.listByConnector(id));
    }

    @PostMapping("/{id}/endpoints")
    @Operation(summary = "新增 endpoint")
    @RequiresPermission("connector:manage")
    @AuditLog(action = "connector_endpoint_create", resourceType = "connector_endpoint", module = "connector", category = "config_change")
    public Result<ConnectorEndpoint> createEndpoint(@PathVariable Long id, @RequestBody ConnectorEndpoint body) {
        if (body.getName() == null || body.getName().isBlank()) {
            throw new cn.chocwell.inpatient.common.api.BusinessException(
                cn.chocwell.inpatient.common.api.ErrorCode.VALIDATION, "endpoint name 必填");
        }
        body.setConnectorId(id);
        return Result.ok(endpointService.create(body));
    }

    @PutMapping("/endpoints/{endpointId}")
    @Operation(summary = "更新 endpoint")
    @RequiresPermission("connector:manage")
    @AuditLog(action = "connector_endpoint_update", resourceType = "connector_endpoint", module = "connector", category = "config_change")
    public Result<ConnectorEndpoint> updateEndpoint(@PathVariable Long endpointId, @RequestBody ConnectorEndpoint body) {
        return Result.ok(endpointService.update(endpointId, body));
    }

    @DeleteMapping("/endpoints/{endpointId}")
    @Operation(summary = "删除 endpoint")
    @RequiresPermission("connector:manage")
    @AuditLog(action = "connector_endpoint_delete", resourceType = "connector_endpoint", module = "connector", category = "config_change", risk = "medium")
    public Result<Void> deleteEndpoint(@PathVariable Long endpointId) {
        endpointService.delete(endpointId);
        return Result.ok();
    }

    @PostMapping("/endpoints/{endpointId}/_test")
    @Operation(summary = "试拉一次（不入库），返回原始响应 + 映射预览")
    @RequiresPermission("connector:manage")
    public Result<Map<String, Object>> testEndpoint(@PathVariable Long endpointId,
                                                    @RequestParam(defaultValue = "true") boolean dryRun) {
        var r = endpointExecutor.execute(endpointId, dryRun);
        Map<String, Object> out = new java.util.LinkedHashMap<>();
        out.put("ok", r.ok);
        out.put("statusCode", r.statusCode);
        out.put("durationMs", r.durationMs);
        out.put("error", r.error);
        out.put("rawSample", r.rawSample);
        out.put("mappedSample", r.mappedSample);
        out.put("rowsWritten", r.rowsWritten);
        return Result.ok(out);
    }

    @PostMapping("/endpoints/{endpointId}/_run")
    @Operation(summary = "立即拉取一次（入库 + 写 event log）")
    @RequiresPermission("connector:manage")
    @AuditLog(action = "connector_endpoint_run", resourceType = "connector_endpoint", module = "connector", category = "data_event")
    public Result<Map<String, Object>> runEndpoint(@PathVariable Long endpointId) {
        var r = endpointExecutor.execute(endpointId, false);
        Map<String, Object> out = new java.util.LinkedHashMap<>();
        out.put("ok", r.ok);
        out.put("statusCode", r.statusCode);
        out.put("durationMs", r.durationMs);
        out.put("rowsWritten", r.rowsWritten);
        out.put("error", r.error);
        return Result.ok(out);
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
