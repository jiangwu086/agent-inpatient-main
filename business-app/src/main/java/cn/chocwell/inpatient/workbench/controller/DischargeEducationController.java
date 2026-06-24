package cn.chocwell.inpatient.workbench.controller;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import cn.chocwell.inpatient.workbench.dto.DischargeEducationDto;
import cn.chocwell.inpatient.workbench.service.DischargeEducationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/workbench/discharge-education")
@Tag(name = "工作台 · 出院教育")
public class DischargeEducationController {

    private final DischargeEducationService service;

    public DischargeEducationController(DischargeEducationService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(summary = "出院教育列表")
    @RequiresPermission("discharge_education:view")
    public Result<PageResult<DischargeEducationDto>> list(@RequestParam(defaultValue = "1") long page,
                                                          @RequestParam(defaultValue = "20") long size,
                                                          @RequestParam(required = false) String status,
                                                          @RequestParam(required = false) Long patientId,
                                                          @RequestParam(name = "dept", required = false) Long deptId) {
        return Result.ok(service.page(page, size, status, patientId, deptId));
    }

    @GetMapping("/{id}")
    @Operation(summary = "出院教育详情")
    @RequiresPermission("discharge_education:view")
    public Result<DischargeEducationDto> detail(@PathVariable Long id) {
        return Result.ok(service.detail(id));
    }

    @PostMapping("/_generate")
    @Operation(summary = "AI 生成出院教育材料")
    @RequiresPermission("discharge_education:create")
    @AuditLog(action = "discharge_edu_generate", resourceType = "discharge_education",
              module = "workbench", category = "data", risk = "medium")
    public Result<DischargeEducationDto> generate(@RequestBody Map<String, Object> req) {
        Long pid = req.get("patientId") == null ? null : ((Number) req.get("patientId")).longValue();
        if (pid == null) {
            throw new cn.chocwell.inpatient.common.api.BusinessException(
                cn.chocwell.inpatient.common.api.ErrorCode.VALIDATION, "patientId 必填");
        }
        Long eid = req.get("encounterId") == null ? null : ((Number) req.get("encounterId")).longValue();
        String level = (String) req.get("targetEducationLevel");
        String lang = (String) req.get("language");
        return Result.ok(service.generate(pid, eid, level, lang));
    }

    @PostMapping("/{id}/_send")
    @Operation(summary = "发送给患者")
    @RequiresPermission("discharge_education:send")
    @AuditLog(action = "discharge_edu_send", resourceType = "discharge_education",
              module = "workbench", category = "data", risk = "medium")
    public Result<DischargeEducationDto> send(@PathVariable Long id, @RequestBody Map<String, String> req) {
        String channel = req == null ? null : req.get("channel");
        return Result.ok(service.send(id, channel));
    }
}
