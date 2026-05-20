package cn.chocwell.inpatient.cdr.controller;

import cn.chocwell.inpatient.cdr.dto.EncounterDto;
import cn.chocwell.inpatient.cdr.service.EncounterService;
import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/cdr/encounters")
@Tag(name = "CDR · 就诊")
@RequiresPermission("patient:view")
public class EncounterController {

    private final EncounterService encounterService;

    public EncounterController(EncounterService encounterService) {
        this.encounterService = encounterService;
    }

    @GetMapping("/_current-by-patient/{patientId}")
    @Operation(summary = "患者当前住院 encounter")
    public Result<EncounterDto> current(@PathVariable Long patientId) {
        EncounterDto e = encounterService.currentByPatient(patientId);
        if (e == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        return Result.ok(e);
    }
}
