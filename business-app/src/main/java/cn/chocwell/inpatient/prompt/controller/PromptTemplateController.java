package cn.chocwell.inpatient.prompt.controller;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import cn.chocwell.inpatient.prompt.dto.*;
import cn.chocwell.inpatient.prompt.service.PromptTemplateService;
import cn.chocwell.inpatient.prompt.service.PromptTestService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/prompt/templates")
@Tag(name = "Prompt · 模板")
public class PromptTemplateController {
    private final PromptTemplateService templateService;
    private final PromptTestService testService;

    public PromptTemplateController(PromptTemplateService templateService, PromptTestService testService) {
        this.templateService = templateService;
        this.testService = testService;
    }

    @GetMapping
    @Operation(summary = "Prompt 模板列表")
    @RequiresPermission("prompt:manage")
    public Result<PageResult<PromptTemplateDto>> list(@RequestParam(defaultValue = "1") long page,
                                                      @RequestParam(defaultValue = "20") long size,
                                                      @RequestParam(required = false) String q,
                                                      @RequestParam(required = false) String category) {
        return Result.ok(templateService.page(page, size, q, category));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Prompt 模板详情")
    @RequiresPermission("prompt:manage")
    public Result<PromptTemplateDetailDto> detail(@PathVariable Long id) {
        return Result.ok(templateService.detail(id));
    }

    @PostMapping
    @Operation(summary = "创建 Prompt 模板")
    @RequiresPermission("prompt:manage")
    @AuditLog(action = "prompt_create", resourceType = "prompt_template", module = "prompt", category = "config_change", risk = "low")
    public Result<PromptTemplateDetailDto> create(@Valid @RequestBody PromptTemplateCreateRequest req) {
        return Result.ok(templateService.create(req));
    }

    @PutMapping("/{id}")
    @Operation(summary = "更新 Prompt 模板")
    @RequiresPermission("prompt:manage")
    @AuditLog(action = "prompt_update", resourceType = "prompt_template", module = "prompt", category = "config_change", risk = "low")
    public Result<PromptTemplateDetailDto> update(@PathVariable Long id, @RequestBody PromptTemplateUpdateRequest req) {
        return Result.ok(templateService.update(id, req));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "删除 Prompt 模板")
    @RequiresPermission("prompt:manage")
    @AuditLog(action = "prompt_delete", resourceType = "prompt_template", module = "prompt", category = "config_change", risk = "medium")
    public Result<Void> delete(@PathVariable Long id) {
        templateService.delete(id);
        return Result.ok();
    }

    @GetMapping("/{id}/versions")
    @Operation(summary = "版本列表")
    @RequiresPermission("prompt:manage")
    public Result<List<PromptVersionDto>> versions(@PathVariable Long id) {
        return Result.ok(templateService.versions(id));
    }

    @PostMapping("/{id}/versions")
    @Operation(summary = "新增版本")
    @RequiresPermission("prompt:manage")
    @AuditLog(action = "prompt_version_create", resourceType = "prompt_template_version", module = "prompt", category = "config_change", risk = "low")
    public Result<PromptVersionDto> createVersion(@PathVariable Long id, @RequestBody PromptVersionCreateRequest req) {
        return Result.ok(templateService.createVersion(id, req));
    }

    @PostMapping("/{id}/versions/{ver}/_publish")
    @Operation(summary = "发布版本")
    @RequiresPermission("prompt:manage")
    @AuditLog(action = "prompt_version_publish", resourceType = "prompt_template_version", module = "prompt", category = "state_change", risk = "medium")
    public Result<Void> publish(@PathVariable Long id, @PathVariable Integer ver) {
        templateService.publish(id, ver);
        return Result.ok();
    }

    @PostMapping("/{id}/versions/{ver}/_canary")
    @Operation(summary = "灰度发布")
    @RequiresPermission("prompt:manage")
    @AuditLog(action = "prompt_version_canary", resourceType = "prompt_template_version", module = "prompt", category = "state_change", risk = "medium")
    public Result<Void> canary(@PathVariable Long id, @PathVariable Integer ver,
                               @RequestBody(required = false) Map<String, Integer> body) {
        Integer pct = body == null ? null : body.get("canaryPct");
        templateService.canary(id, ver, pct);
        return Result.ok();
    }

    @PostMapping("/{id}/versions/{ver}/_rollback")
    @Operation(summary = "回滚")
    @RequiresPermission("prompt:manage")
    @AuditLog(action = "prompt_version_rollback", resourceType = "prompt_template_version", module = "prompt", category = "state_change", risk = "medium")
    public Result<Void> rollback(@PathVariable Long id, @PathVariable Integer ver) {
        templateService.rollback(id, ver);
        return Result.ok();
    }

    @PostMapping("/{id}/versions/{ver}/_duplicate")
    @Operation(summary = "复制版本")
    @RequiresPermission("prompt:manage")
    @AuditLog(action = "prompt_version_duplicate", resourceType = "prompt_template_version", module = "prompt", category = "config_change", risk = "low")
    public Result<PromptVersionDto> duplicate(@PathVariable Long id, @PathVariable Integer ver) {
        return Result.ok(templateService.duplicate(id, ver));
    }

    @GetMapping("/{id}/test-cases")
    @Operation(summary = "测试用例列表")
    @RequiresPermission("prompt:manage")
    public Result<List<PromptTestCaseDto>> listCases(@PathVariable Long id) {
        return Result.ok(testService.list(id));
    }

    @PostMapping("/{id}/test-cases")
    @Operation(summary = "新增测试用例")
    @RequiresPermission("prompt:manage")
    @AuditLog(action = "prompt_testcase_create", resourceType = "prompt_test_case", module = "prompt", category = "config_change", risk = "low")
    public Result<PromptTestCaseDto> createCase(@PathVariable Long id, @RequestBody PromptTestCaseRequest req) {
        return Result.ok(testService.create(id, req));
    }

    @PostMapping("/{id}/test-cases/{caseId}/_run")
    @Operation(summary = "运行测试用例（占位）")
    @RequiresPermission("prompt:manage")
    @AuditLog(action = "prompt_testcase_run", resourceType = "prompt_test_case", module = "prompt", category = "operation", risk = "low")
    public Result<Map<String, Object>> runCase(@PathVariable Long id, @PathVariable Long caseId) {
        return Result.ok(testService.run(id, caseId));
    }
}
