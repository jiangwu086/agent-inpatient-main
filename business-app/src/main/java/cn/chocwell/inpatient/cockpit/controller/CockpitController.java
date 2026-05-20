package cn.chocwell.inpatient.cockpit.controller;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.cockpit.dto.CockpitDirectorDataDto;
import cn.chocwell.inpatient.cockpit.dto.CockpitEnvelope;
import cn.chocwell.inpatient.cockpit.dto.CockpitHospitalDataDto;
import cn.chocwell.inpatient.cockpit.dto.CockpitOperationsDataDto;
import cn.chocwell.inpatient.cockpit.service.CockpitService;
import cn.chocwell.inpatient.cockpit.service.MaterializedViewService;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/cockpit")
@Tag(name = "驾驶舱")
public class CockpitController {

    private final CockpitService cockpitService;
    private final MaterializedViewService mvService;

    public CockpitController(CockpitService cockpitService, MaterializedViewService mvService) {
        this.cockpitService = cockpitService;
        this.mvService = mvService;
    }

    @GetMapping("/director")
    @Operation(summary = "驾驶舱 · 药剂科主任")
    @RequiresPermission("cockpit:view")
    public Result<CockpitEnvelope<CockpitDirectorDataDto>> director() {
        return Result.ok(cockpitService.director());
    }

    @GetMapping("/hospital")
    @Operation(summary = "驾驶舱 · 院领导")
    @RequiresPermission("cockpit:view")
    public Result<CockpitEnvelope<CockpitHospitalDataDto>> hospital() {
        return Result.ok(cockpitService.hospital());
    }

    @GetMapping("/operations")
    @Operation(summary = "驾驶舱 · 运营")
    @RequiresPermission("cockpit:view")
    public Result<CockpitEnvelope<CockpitOperationsDataDto>> operations() {
        return Result.ok(cockpitService.operations());
    }

    @PostMapping("/_refresh")
    @Operation(summary = "手动 refresh 物化视图")
    @RequiresPermission("system:settings_manage")
    @AuditLog(action = "cockpit_mv_refresh", module = "cockpit", category = "admin")
    public Result<Map<String, Object>> refresh(@RequestParam(defaultValue = "true") boolean concurrent) {
        return Result.ok(mvService.refreshAll(concurrent));
    }
}
