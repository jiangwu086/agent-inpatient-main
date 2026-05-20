package cn.chocwell.inpatient.cohort.controller;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.cohort.dto.*;
import cn.chocwell.inpatient.cohort.service.CohortRunService;
import cn.chocwell.inpatient.cohort.service.CohortService;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/cohort/cohorts")
@Tag(name = "群组 · Cohort")
public class CohortController {

    private final CohortService service;
    private final CohortRunService runService;

    public CohortController(CohortService service, CohortRunService runService) {
        this.service = service;
        this.runService = runService;
    }

    @GetMapping
    @Operation(summary = "群组列表")
    @RequiresPermission("cohort:view")
    public Result<PageResult<CohortDto>> list(@RequestParam(defaultValue = "1") long page,
                                              @RequestParam(defaultValue = "20") long size,
                                              @RequestParam(required = false) String type,
                                              @RequestParam(required = false) String visibility,
                                              @RequestParam(name = "owner", required = false) Long ownerId,
                                              @RequestParam(required = false) String q) {
        return Result.ok(service.page(page, size, type, visibility, ownerId, q));
    }

    @GetMapping("/{id}")
    @Operation(summary = "群组详情")
    @RequiresPermission("cohort:view")
    public Result<CohortDetailDto> detail(@PathVariable Long id) {
        return Result.ok(service.detail(id));
    }

    @PostMapping
    @Operation(summary = "新建群组")
    @RequiresPermission("cohort:manage")
    @AuditLog(action = "cohort_create", resourceType = "cohort", module = "cohort", category = "data", risk = "medium")
    public Result<CohortDetailDto> create(@RequestBody CohortCreateRequest req) {
        return Result.ok(service.create(req));
    }

    @PutMapping("/{id}")
    @Operation(summary = "更新群组基本信息")
    @RequiresPermission("cohort:manage")
    @AuditLog(action = "cohort_update", resourceType = "cohort", module = "cohort", category = "data", risk = "low")
    public Result<CohortDetailDto> update(@PathVariable Long id, @RequestBody CohortUpdateRequest req) {
        return Result.ok(service.update(id, req));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "删除群组")
    @RequiresPermission("cohort:manage")
    @AuditLog(action = "cohort_delete", resourceType = "cohort", module = "cohort", category = "data", risk = "high")
    public Result<Void> delete(@PathVariable Long id) {
        service.delete(id);
        return Result.ok();
    }

    @PutMapping("/{id}/rules")
    @Operation(summary = "整体替换群组规则")
    @RequiresPermission("cohort:manage")
    @AuditLog(action = "cohort_set_rules", resourceType = "cohort", module = "cohort", category = "data", risk = "medium")
    public Result<Void> setRules(@PathVariable Long id, @RequestBody CohortRuleSetRequest req) {
        service.setRules(id, req);
        return Result.ok();
    }

    @PostMapping("/{id}/_refresh")
    @Operation(summary = "立即刷新（计算成员 + 快照）")
    @RequiresPermission("cohort:manage")
    @AuditLog(action = "cohort_refresh", resourceType = "cohort", module = "cohort", category = "data", risk = "medium")
    public Result<CohortSnapshotDto> refresh(@PathVariable Long id) {
        return Result.ok(service.refresh(id));
    }

    @PostMapping("/{id}/_subscribe")
    @Operation(summary = "订阅群组")
    @RequiresPermission("cohort:view")
    public Result<Boolean> subscribe(@PathVariable Long id) {
        return Result.ok(service.subscribe(id));
    }

    @PostMapping("/{id}/_unsubscribe")
    @Operation(summary = "取消订阅")
    @RequiresPermission("cohort:view")
    public Result<Boolean> unsubscribe(@PathVariable Long id) {
        return Result.ok(service.unsubscribe(id));
    }

    @PostMapping("/{id}/_run-agent")
    @Operation(summary = "对群组成员触发智能体批量执行")
    @RequiresPermission("cohort:manage")
    @AuditLog(action = "cohort_run_agent", resourceType = "cohort", module = "cohort", category = "ai", risk = "medium")
    public Result<CohortRunDto> runAgent(@PathVariable Long id, @RequestBody CohortRunRequest req) {
        return Result.ok(runService.runAgent(id, req));
    }

    @GetMapping("/{id}/members")
    @Operation(summary = "群组成员列表")
    @RequiresPermission("cohort:view")
    public Result<PageResult<Map<String, Object>>> members(@PathVariable Long id,
                                                           @RequestParam(defaultValue = "1") long page,
                                                           @RequestParam(defaultValue = "20") long size) {
        return Result.ok(service.members(id, page, size));
    }

    @GetMapping("/{id}/snapshots")
    @Operation(summary = "群组历史快照")
    @RequiresPermission("cohort:view")
    public Result<List<CohortSnapshotDto>> snapshots(@PathVariable Long id,
                                                     @RequestParam(defaultValue = "20") int limit) {
        return Result.ok(service.snapshots(id, limit));
    }

    @GetMapping("/{id}/runs")
    @Operation(summary = "群组执行记录")
    @RequiresPermission("cohort:view")
    public Result<List<CohortRunDto>> runs(@PathVariable Long id) {
        return Result.ok(runService.list(id));
    }
}
