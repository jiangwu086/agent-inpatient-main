package cn.chocwell.inpatient.cdr.controller;

import cn.chocwell.inpatient.cdr.dto.*;
import cn.chocwell.inpatient.cdr.service.*;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/cdr/patients")
@Tag(name = "CDR · 患者")
@RequiresPermission("patient:view")
public class PatientController {

    private final PatientService patientService;
    private final EncounterService encounterService;
    private final ObservationService observationService;
    private final MedicationService medicationService;
    private final MicrobiologyService microbiologyService;
    private final ProgressNoteService progressNoteService;
    private final IntakeOutputService intakeOutputService;
    private final SurgeryService surgeryService;
    private final AllergyService allergyService;
    private final DiagnosisService diagnosisService;

    public PatientController(PatientService patientService, EncounterService encounterService,
                             ObservationService observationService, MedicationService medicationService,
                             MicrobiologyService microbiologyService, ProgressNoteService progressNoteService,
                             IntakeOutputService intakeOutputService, SurgeryService surgeryService,
                             AllergyService allergyService, DiagnosisService diagnosisService) {
        this.patientService = patientService;
        this.encounterService = encounterService;
        this.observationService = observationService;
        this.medicationService = medicationService;
        this.microbiologyService = microbiologyService;
        this.progressNoteService = progressNoteService;
        this.intakeOutputService = intakeOutputService;
        this.surgeryService = surgeryService;
        this.allergyService = allergyService;
        this.diagnosisService = diagnosisService;
    }

    @GetMapping
    @Operation(summary = "患者列表")
    public Result<PageResult<PatientListItemDto>> list(@RequestParam(defaultValue = "1") long page,
                                                      @RequestParam(defaultValue = "20") long size,
                                                      @RequestParam(required = false) String q,
                                                      @RequestParam(name = "dept", required = false) Long dept,
                                                      @RequestParam(required = false) String ward,
                                                      @RequestParam(required = false) String risk,
                                                      @RequestParam(required = false) String tag) {
        return Result.ok(patientService.page(page, size, q, dept, ward, risk, tag));
    }

    @GetMapping("/{id}")
    @Operation(summary = "患者 360 详情（病案首页 + 当前 encounter + 概要）")
    public Result<PatientDetailDto> detail(@PathVariable Long id) {
        return Result.ok(patientService.detail(id));
    }

    @GetMapping("/{id}/encounters")
    @Operation(summary = "患者就诊列表")
    public Result<List<EncounterDto>> encounters(@PathVariable Long id) {
        return Result.ok(encounterService.listByPatient(id));
    }

    @GetMapping("/{id}/vitals")
    @Operation(summary = "生命体征时点列表")
    public Result<List<VitalSignsDto>> vitals(@PathVariable Long id,
                                              @RequestParam(required = false) String code,
                                              @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime from,
                                              @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime to) {
        return Result.ok(observationService.listVitals(id, code, from, to));
    }

    @GetMapping("/{id}/labs")
    @Operation(summary = "检验结果列表")
    public Result<List<LabItemDto>> labs(@PathVariable Long id,
                                         @RequestParam(required = false) String code,
                                         @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime from,
                                         @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime to) {
        return Result.ok(observationService.listLabs(id, code, from, to));
    }

    @GetMapping("/{id}/imaging")
    @Operation(summary = "影像 / 检查报告")
    public Result<List<ImagingDto>> imaging(@PathVariable Long id,
                                            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime from,
                                            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime to) {
        return Result.ok(observationService.listImaging(id, from, to));
    }

    @GetMapping("/{id}/microbiology")
    @Operation(summary = "微生物培养")
    public Result<List<MicrobiologyResultDto>> microbiology(@PathVariable Long id,
                                                            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime from,
                                                            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime to) {
        return Result.ok(microbiologyService.listByPatient(id, from, to));
    }

    @GetMapping("/{id}/progress-notes")
    @Operation(summary = "病程记录")
    public Result<List<ProgressNoteDto>> progressNotes(@PathVariable Long id,
                                                       @RequestParam(required = false) String category,
                                                       @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime from,
                                                       @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime to) {
        return Result.ok(progressNoteService.listByPatient(id, category, from, to));
    }

    @GetMapping("/{id}/intake-output")
    @Operation(summary = "出入量")
    public Result<List<IntakeOutputDto>> intakeOutput(@PathVariable Long id,
                                                      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                                      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return Result.ok(intakeOutputService.listByPatient(id, from, to));
    }

    @GetMapping("/{id}/surgeries")
    @Operation(summary = "手术记录")
    public Result<List<SurgeryDto>> surgeries(@PathVariable Long id) {
        return Result.ok(surgeryService.listByPatient(id));
    }

    @GetMapping("/{id}/medications")
    @Operation(summary = "用药列表（医嘱）")
    public Result<List<PatientMedicationDto>> medications(@PathVariable Long id,
                                                          @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime from,
                                                          @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime to,
                                                          @RequestParam(required = false) Boolean isActive,
                                                          @RequestParam(required = false) Boolean isAntibiotic,
                                                          @RequestParam(required = false) Boolean isHighRisk) {
        return Result.ok(medicationService.listByPatient(id, from, to, isActive, isAntibiotic, isHighRisk));
    }

    @GetMapping("/{id}/allergies")
    @Operation(summary = "过敏史")
    public Result<List<AllergyDetailDto>> allergies(@PathVariable Long id) {
        return Result.ok(allergyService.listByPatient(id));
    }

    @GetMapping("/{id}/diagnoses")
    @Operation(summary = "诊断列表")
    public Result<List<DiagnosisDto>> diagnoses(@PathVariable Long id,
                                                @RequestParam(required = false) String category) {
        return Result.ok(diagnosisService.listByPatient(id, category));
    }

    @PostMapping("/_export")
    @Operation(summary = "批量导出（队列模式）")
    public Result<Map<String, Object>> export(@RequestBody Map<String, Object> req) {
        // B2 占位：实际异步导出留 B6/B7。此处只返回任务 id
        long taskId = System.currentTimeMillis();
        return Result.ok(Map.of(
                "taskId", taskId,
                "status", "queued",
                "message", "导出任务已入队，待后续 batch job 处理"
        ));
    }
}
