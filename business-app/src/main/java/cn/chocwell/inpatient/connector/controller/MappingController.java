package cn.chocwell.inpatient.connector.controller;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import cn.chocwell.inpatient.connector.dto.*;
import cn.chocwell.inpatient.connector.service.MappingService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/connector/mappings")
@Tag(name = "Connector · Mapping")
public class MappingController {
    private final MappingService service;
    private final cn.chocwell.inpatient.connector.runtime.MappingDryRun dryRun;

    public MappingController(MappingService service,
                             cn.chocwell.inpatient.connector.runtime.MappingDryRun dryRun) {
        this.service = service;
        this.dryRun = dryRun;
    }

    @PostMapping("/{id}/_dry-run")
    @Operation(summary = "Mapping 上线前 dry-run：拉样本 → 跑映射 → 报覆盖率与 schema diff")
    @RequiresPermission("connector:mapping")
    public Result<cn.chocwell.inpatient.connector.runtime.MappingDryRun.Result> dryRun(
            @PathVariable Long id,
            @RequestBody(required = false) java.util.Map<String, Object> req) {
        Long endpointId = null;
        com.fasterxml.jackson.databind.JsonNode sample = null;
        if (req != null) {
            Object e = req.get("endpointId");
            if (e instanceof Number n) endpointId = n.longValue();
            Object s = req.get("sample");
            if (s != null) sample = new com.fasterxml.jackson.databind.ObjectMapper().valueToTree(s);
        }
        return Result.ok(dryRun.run(id, endpointId, sample));
    }

    @GetMapping
    @Operation(summary = "Mapping 列表")
    @RequiresPermission("connector:mapping")
    public Result<PageResult<MappingRuleDto>> list(@RequestParam(defaultValue = "1") long page,
                                                   @RequestParam(defaultValue = "20") long size,
                                                   @RequestParam(required = false) String q,
                                                   @RequestParam(required = false) Long connectorId,
                                                   @RequestParam(required = false) String targetResource,
                                                   @RequestParam(required = false) String status) {
        return Result.ok(service.page(page, size, q, connectorId, targetResource, status));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Mapping 详情")
    @RequiresPermission("connector:mapping")
    public Result<MappingRuleDetailDto> detail(@PathVariable Long id) {
        return Result.ok(service.detail(id));
    }

    @PostMapping
    @Operation(summary = "创建 Mapping")
    @RequiresPermission("connector:mapping")
    @AuditLog(action = "mapping_create", resourceType = "mapping", module = "connector", category = "config_change", risk = "medium")
    public Result<MappingRuleDetailDto> create(@Valid @RequestBody MappingCreateRequest req) {
        return Result.ok(service.create(req));
    }

    @PutMapping("/{id}")
    @Operation(summary = "更新 Mapping（含字段整体替换 + 自动 diff）")
    @RequiresPermission("connector:mapping")
    @AuditLog(action = "mapping_update", resourceType = "mapping", module = "connector", category = "config_change", risk = "medium")
    public Result<MappingRuleDetailDto> update(@PathVariable Long id, @RequestBody MappingUpdateRequest req) {
        return Result.ok(service.update(id, req));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "删除 Mapping")
    @RequiresPermission("connector:mapping")
    @AuditLog(action = "mapping_delete", resourceType = "mapping", module = "connector", category = "config_change", risk = "high")
    public Result<Void> delete(@PathVariable Long id) {
        service.delete(id);
        return Result.ok();
    }

    @GetMapping("/{id}/versions")
    @Operation(summary = "Mapping 版本历史")
    @RequiresPermission("connector:mapping")
    public Result<List<MappingVersionDto>> versions(@PathVariable Long id) {
        return Result.ok(service.versions(id));
    }

    @PostMapping("/{id}/_test")
    @Operation(summary = "Mapping 试运行")
    @RequiresPermission("connector:mapping")
    public Result<MappingTestResponse> test(@PathVariable Long id, @RequestBody(required = false) MappingTestRequest req) {
        return Result.ok(service.test(id, req));
    }

    @PostMapping("/{id}/versions/{version}/_publish")
    @Operation(summary = "发布版本")
    @RequiresPermission("connector:mapping")
    @AuditLog(action = "mapping_publish", resourceType = "mapping", module = "connector", category = "config_change", risk = "high")
    public Result<Void> publish(@PathVariable Long id, @PathVariable String version) {
        service.publishVersion(id, version);
        return Result.ok();
    }

    @PostMapping("/{id}/versions/{version}/_rollback")
    @Operation(summary = "回滚到指定版本")
    @RequiresPermission("connector:mapping")
    @AuditLog(action = "mapping_rollback", resourceType = "mapping", module = "connector", category = "config_change", risk = "high")
    public Result<Void> rollback(@PathVariable Long id, @PathVariable String version) {
        service.rollbackToVersion(id, version);
        return Result.ok();
    }
}
