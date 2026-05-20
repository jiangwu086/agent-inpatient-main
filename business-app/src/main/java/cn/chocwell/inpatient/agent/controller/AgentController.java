package cn.chocwell.inpatient.agent.controller;

import cn.chocwell.inpatient.agent.dto.*;
import cn.chocwell.inpatient.agent.service.AgentService;
import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/agent/agents")
@Tag(name = "Agent · 智能体")
public class AgentController {
    private final AgentService agentService;

    public AgentController(AgentService agentService) {
        this.agentService = agentService;
    }

    @GetMapping
    @Operation(summary = "智能体列表")
    @RequiresPermission("agent:manage")
    public Result<PageResult<AgentDto>> list(@RequestParam(defaultValue = "1") long page,
                                             @RequestParam(defaultValue = "20") long size,
                                             @RequestParam(required = false) String q,
                                             @RequestParam(required = false) String status,
                                             @RequestParam(required = false) String businessCategory,
                                             @RequestParam(required = false) Long ownerUserId,
                                             @RequestParam(required = false) String stage) {
        return Result.ok(agentService.page(page, size, q, status, businessCategory, ownerUserId, stage));
    }

    @GetMapping("/{id}")
    @Operation(summary = "智能体详情")
    @RequiresPermission("agent:manage")
    public Result<AgentDetailDto> detail(@PathVariable Long id) {
        return Result.ok(agentService.detail(id));
    }

    @PostMapping
    @Operation(summary = "创建智能体")
    @RequiresPermission("agent:manage")
    @AuditLog(action = "agent_create", resourceType = "agent", module = "agent", category = "config_change", risk = "medium")
    public Result<AgentDetailDto> create(@Valid @RequestBody AgentCreateRequest req) {
        return Result.ok(agentService.create(req));
    }

    @PutMapping("/{id}")
    @Operation(summary = "更新智能体")
    @RequiresPermission("agent:manage")
    @AuditLog(action = "agent_update", resourceType = "agent", module = "agent", category = "config_change", risk = "medium")
    public Result<AgentDetailDto> update(@PathVariable Long id, @RequestBody AgentUpdateRequest req) {
        return Result.ok(agentService.update(id, req));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "删除智能体")
    @RequiresPermission("agent:manage")
    @AuditLog(action = "agent_delete", resourceType = "agent", module = "agent", category = "config_change", risk = "high")
    public Result<Void> delete(@PathVariable Long id) {
        agentService.delete(id);
        return Result.ok();
    }

    @PostMapping("/{id}/_copy")
    @Operation(summary = "复制智能体")
    @RequiresPermission("agent:manage")
    @AuditLog(action = "agent_copy", resourceType = "agent", module = "agent", category = "config_change", risk = "low")
    public Result<AgentDetailDto> copy(@PathVariable Long id) {
        return Result.ok(agentService.copy(id));
    }

    @PostMapping("/{id}/_pause")
    @Operation(summary = "暂停智能体")
    @RequiresPermission("agent:manage")
    @AuditLog(action = "agent_pause", resourceType = "agent", module = "agent", category = "state_change", risk = "medium")
    public Result<Void> pause(@PathVariable Long id) {
        agentService.pause(id);
        return Result.ok();
    }

    @PostMapping("/{id}/_enable")
    @Operation(summary = "启用智能体")
    @RequiresPermission("agent:manage")
    @AuditLog(action = "agent_enable", resourceType = "agent", module = "agent", category = "state_change", risk = "medium")
    public Result<Void> enable(@PathVariable Long id) {
        agentService.enable(id);
        return Result.ok();
    }

    // ---- versions ----

    @GetMapping("/{id}/versions")
    @Operation(summary = "版本列表")
    @RequiresPermission("agent:manage")
    public Result<List<AgentVersionDto>> versions(@PathVariable Long id) {
        return Result.ok(agentService.versionList(id));
    }

    @PostMapping("/{id}/versions")
    @Operation(summary = "新增版本")
    @RequiresPermission("agent:manage")
    @AuditLog(action = "agent_version_create", resourceType = "agent_version", module = "agent", category = "config_change", risk = "medium")
    public Result<AgentVersionDto> createVersion(@PathVariable Long id, @RequestBody AgentVersionCreateRequest req) {
        return Result.ok(agentService.createVersion(id, req));
    }

    @PostMapping("/{id}/versions/{ver}/_publish")
    @Operation(summary = "发布版本")
    @RequiresPermission("agent:manage")
    @AuditLog(action = "agent_version_publish", resourceType = "agent_version", module = "agent", category = "state_change", risk = "high")
    public Result<Void> publish(@PathVariable Long id, @PathVariable Integer ver) {
        agentService.publish(id, ver);
        return Result.ok();
    }

    @PostMapping("/{id}/versions/{ver}/_canary")
    @Operation(summary = "灰度发布")
    @RequiresPermission("agent:manage")
    @AuditLog(action = "agent_version_canary", resourceType = "agent_version", module = "agent", category = "state_change", risk = "high")
    public Result<Void> canary(@PathVariable Long id, @PathVariable Integer ver, @RequestBody(required = false) AgentCanaryRequest req) {
        agentService.canary(id, ver, req);
        return Result.ok();
    }

    @PostMapping("/{id}/versions/{ver}/_cancel-canary")
    @Operation(summary = "取消灰度")
    @RequiresPermission("agent:manage")
    @AuditLog(action = "agent_version_cancel_canary", resourceType = "agent_version", module = "agent", category = "state_change", risk = "medium")
    public Result<Void> cancelCanary(@PathVariable Long id, @PathVariable Integer ver) {
        agentService.cancelCanary(id, ver);
        return Result.ok();
    }

    @PostMapping("/{id}/versions/{ver}/_rollback")
    @Operation(summary = "回滚到指定版本")
    @RequiresPermission("agent:manage")
    @AuditLog(action = "agent_version_rollback", resourceType = "agent_version", module = "agent", category = "state_change", risk = "high")
    public Result<Void> rollback(@PathVariable Long id, @PathVariable Integer ver) {
        agentService.rollback(id, ver);
        return Result.ok();
    }

    // ---- triggers ----

    @GetMapping("/{id}/triggers")
    @Operation(summary = "触发规则列表")
    @RequiresPermission("agent:manage")
    public Result<List<AgentTriggerRuleDto>> triggers(@PathVariable Long id) {
        return Result.ok(agentService.triggers(id));
    }

    @PostMapping("/{id}/triggers")
    @Operation(summary = "新增触发规则")
    @RequiresPermission("agent:manage")
    @AuditLog(action = "agent_trigger_create", resourceType = "agent_trigger_rule", module = "agent", category = "config_change", risk = "medium")
    public Result<AgentTriggerRuleDto> addTrigger(@PathVariable Long id, @RequestBody AgentTriggerRuleRequest req) {
        return Result.ok(agentService.addTrigger(id, req));
    }

    @PutMapping("/{id}/triggers/{ruleId}")
    @Operation(summary = "更新触发规则")
    @RequiresPermission("agent:manage")
    @AuditLog(action = "agent_trigger_update", resourceType = "agent_trigger_rule", module = "agent", category = "config_change", risk = "medium")
    public Result<AgentTriggerRuleDto> updateTrigger(@PathVariable Long id, @PathVariable Long ruleId, @RequestBody AgentTriggerRuleRequest req) {
        return Result.ok(agentService.updateTrigger(id, ruleId, req));
    }

    @DeleteMapping("/{id}/triggers/{ruleId}")
    @Operation(summary = "删除触发规则")
    @RequiresPermission("agent:manage")
    @AuditLog(action = "agent_trigger_delete", resourceType = "agent_trigger_rule", module = "agent", category = "config_change", risk = "medium")
    public Result<Void> deleteTrigger(@PathVariable Long id, @PathVariable Long ruleId) {
        agentService.deleteTrigger(id, ruleId);
        return Result.ok();
    }

    // ---- skills ----

    @GetMapping("/{id}/skills")
    @Operation(summary = "关联 Skill 列表")
    @RequiresPermission("agent:manage")
    public Result<List<AgentSkillDto>> skills(@PathVariable Long id) {
        return Result.ok(agentService.skills(id));
    }

    @PutMapping("/{id}/skills")
    @Operation(summary = "整体替换关联 Skill")
    @RequiresPermission("agent:manage")
    @AuditLog(action = "agent_skills_replace", resourceType = "agent_skill_ref", module = "agent", category = "config_change", risk = "medium")
    public Result<List<AgentSkillDto>> replaceSkills(@PathVariable Long id, @RequestBody AgentSkillRequest req) {
        return Result.ok(agentService.replaceSkills(id, req));
    }
}
