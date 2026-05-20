package cn.chocwell.inpatient.skill.controller;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import cn.chocwell.inpatient.skill.dto.SkillCreateRequest;
import cn.chocwell.inpatient.skill.dto.SkillDto;
import cn.chocwell.inpatient.skill.dto.SkillInvocationDto;
import cn.chocwell.inpatient.skill.dto.SkillUpdateRequest;
import cn.chocwell.inpatient.skill.service.SkillInvocationService;
import cn.chocwell.inpatient.skill.service.SkillService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/skill/skills")
@Tag(name = "Skill · 外部 Skill")
public class SkillController {
    private final SkillService skillService;
    private final SkillInvocationService invocationService;

    public SkillController(SkillService skillService, SkillInvocationService invocationService) {
        this.skillService = skillService;
        this.invocationService = invocationService;
    }

    @GetMapping
    @Operation(summary = "Skill 列表")
    @RequiresPermission("skill:manage")
    public Result<PageResult<SkillDto>> list(@RequestParam(defaultValue = "1") long page,
                                             @RequestParam(defaultValue = "20") long size,
                                             @RequestParam(required = false) String q,
                                             @RequestParam(required = false) String category,
                                             @RequestParam(required = false) String status) {
        return Result.ok(skillService.page(page, size, q, category, status));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Skill 详情")
    @RequiresPermission("skill:manage")
    public Result<SkillDto> detail(@PathVariable Long id) {
        return Result.ok(skillService.detail(id));
    }

    @PostMapping
    @Operation(summary = "创建 Skill")
    @RequiresPermission("skill:manage")
    @AuditLog(action = "skill_create", resourceType = "skill", module = "skill", category = "config_change", risk = "medium")
    public Result<SkillDto> create(@Valid @RequestBody SkillCreateRequest req) {
        return Result.ok(skillService.create(req));
    }

    @PutMapping("/{id}")
    @Operation(summary = "更新 Skill")
    @RequiresPermission("skill:manage")
    @AuditLog(action = "skill_update", resourceType = "skill", module = "skill", category = "config_change", risk = "medium")
    public Result<SkillDto> update(@PathVariable Long id, @RequestBody SkillUpdateRequest req) {
        return Result.ok(skillService.update(id, req));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "删除 Skill")
    @RequiresPermission("skill:manage")
    @AuditLog(action = "skill_delete", resourceType = "skill", module = "skill", category = "config_change", risk = "high")
    public Result<Void> delete(@PathVariable Long id) {
        skillService.delete(id);
        return Result.ok();
    }

    @PostMapping("/{id}/_subscribe")
    @Operation(summary = "订阅 Skill")
    @RequiresPermission("skill:manage")
    @AuditLog(action = "skill_subscribe", resourceType = "skill_subscription", module = "skill", category = "operation", risk = "low")
    public Result<Void> subscribe(@PathVariable Long id) {
        skillService.subscribe(id);
        return Result.ok();
    }

    @PostMapping("/{id}/_unsubscribe")
    @Operation(summary = "取消订阅")
    @RequiresPermission("skill:manage")
    @AuditLog(action = "skill_unsubscribe", resourceType = "skill_subscription", module = "skill", category = "operation", risk = "low")
    public Result<Void> unsubscribe(@PathVariable Long id) {
        skillService.unsubscribe(id);
        return Result.ok();
    }

    @PostMapping("/_sync")
    @Operation(summary = "同步外部 Skill 系统（占位）")
    @RequiresPermission("skill:manage")
    @AuditLog(action = "skill_sync", resourceType = "skill", module = "skill", category = "operation", risk = "medium")
    public Result<Map<String, Object>> sync() {
        return Result.ok(skillService.sync());
    }

    @GetMapping("/{id}/invocations")
    @Operation(summary = "调用历史")
    @RequiresPermission("skill:manage")
    public Result<PageResult<SkillInvocationDto>> invocations(@PathVariable Long id,
                                                              @RequestParam(defaultValue = "1") long page,
                                                              @RequestParam(defaultValue = "20") long size,
                                                              @RequestParam(required = false) String status,
                                                              @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime from,
                                                              @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime to) {
        return Result.ok(invocationService.page(page, size, id, status, from, to));
    }
}
