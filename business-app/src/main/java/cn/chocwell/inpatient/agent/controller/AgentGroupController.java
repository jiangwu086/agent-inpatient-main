package cn.chocwell.inpatient.agent.controller;

import cn.chocwell.inpatient.agent.dto.*;
import cn.chocwell.inpatient.agent.service.AgentGroupService;
import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/agent/groups")
@Tag(name = "Agent · 智能体组")
public class AgentGroupController {
    private final AgentGroupService groupService;

    public AgentGroupController(AgentGroupService groupService) {
        this.groupService = groupService;
    }

    @GetMapping
    @Operation(summary = "智能体组列表")
    @RequiresPermission("agent:manage")
    public Result<PageResult<AgentGroupDto>> list(@RequestParam(defaultValue = "1") long page,
                                                  @RequestParam(defaultValue = "20") long size,
                                                  @RequestParam(required = false) String q,
                                                  @RequestParam(required = false) String status) {
        return Result.ok(groupService.page(page, size, q, status));
    }

    @GetMapping("/{id}")
    @Operation(summary = "智能体组详情")
    @RequiresPermission("agent:manage")
    public Result<AgentGroupDetailDto> detail(@PathVariable Long id) {
        return Result.ok(groupService.detail(id));
    }

    @GetMapping("/{id}/runs")
    @Operation(summary = "智能体组的执行历史（M2 阶段灌入数据，当前返回空列表）")
    @RequiresPermission("agent:manage")
    public Result<java.util.List<Object>> runs(@PathVariable Long id) {
        return Result.ok(java.util.Collections.emptyList());
    }

    @PostMapping
    @Operation(summary = "创建智能体组")
    @RequiresPermission("agent:manage")
    @AuditLog(action = "agent_group_create", resourceType = "agent_group", module = "agent", category = "config_change", risk = "medium")
    public Result<AgentGroupDetailDto> create(@Valid @RequestBody AgentGroupCreateRequest req) {
        return Result.ok(groupService.create(req));
    }

    @PutMapping("/{id}")
    @Operation(summary = "更新智能体组（DAG 整体替换）")
    @RequiresPermission("agent:manage")
    @AuditLog(action = "agent_group_update", resourceType = "agent_group", module = "agent", category = "config_change", risk = "medium")
    public Result<AgentGroupDetailDto> update(@PathVariable Long id, @RequestBody AgentGroupUpdateRequest req) {
        return Result.ok(groupService.update(id, req));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "删除智能体组")
    @RequiresPermission("agent:manage")
    @AuditLog(action = "agent_group_delete", resourceType = "agent_group", module = "agent", category = "config_change", risk = "high")
    public Result<Void> delete(@PathVariable Long id) {
        groupService.delete(id);
        return Result.ok();
    }

    @PostMapping("/{id}/_run")
    @Operation(summary = "手动触发执行")
    @RequiresPermission("agent:manage")
    @AuditLog(action = "agent_group_run", resourceType = "agent_group", module = "agent", category = "operation", risk = "medium")
    public Result<Map<String, Object>> run(@PathVariable Long id,
                                           @RequestParam(required = false) Long patientId) {
        return Result.ok(groupService.run(id, patientId));
    }
}
