package cn.chocwell.inpatient.workbench.controller;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import cn.chocwell.inpatient.workbench.dto.PrescriptionDecisionRequest;
import cn.chocwell.inpatient.workbench.dto.PrescriptionReviewDto;
import cn.chocwell.inpatient.workbench.service.PpiReviewWorkflowService;
import cn.chocwell.inpatient.workbench.service.PrescriptionReviewService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/workbench/prescription-reviews")
@Tag(name = "工作台 · 审方")
public class PrescriptionReviewController {

    private final PrescriptionReviewService service;
    private final PpiReviewWorkflowService ppiWorkflowService;

    public PrescriptionReviewController(PrescriptionReviewService service,
                                        PpiReviewWorkflowService ppiWorkflowService) {
        this.service = service;
        this.ppiWorkflowService = ppiWorkflowService;
    }

    @GetMapping
    @Operation(summary = "审方列表")
    @RequiresPermission("prescription:review")
    public Result<PageResult<PrescriptionReviewDto>> list(@RequestParam(defaultValue = "1") long page,
                                                          @RequestParam(defaultValue = "20") long size,
                                                          @RequestParam(required = false) String status,
                                                          @RequestParam(required = false) String risk,
                                                          @RequestParam(name = "dept", required = false) Long dept,
                                                          @RequestParam(name = "reviewer", required = false) Long reviewer,
                                                          @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime from,
                                                          @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime to,
                                                          @RequestParam(required = false) String q) {
        return Result.ok(service.page(page, size, status, risk, dept, reviewer, from, to, q));
    }

    @GetMapping("/{id}")
    @Operation(summary = "审方详情")
    @RequiresPermission("prescription:review")
    public Result<PrescriptionReviewDto> detail(@PathVariable Long id) {
        return Result.ok(service.detail(id));
    }

    @GetMapping("/{id}/ppi-workflow")
    @Operation(summary = "PPI-Single 药学服务闭环状态")
    @RequiresPermission("prescription:review")
    public Result<Map<String, Object>> ppiWorkflow(@PathVariable Long id) {
        return Result.ok(ppiWorkflowService.detail(id));
    }

    @PostMapping("/{id}/_run-ppi-skill")
    @Operation(summary = "运行 PPI-Single 外部 Skill")
    @RequiresPermission("prescription:review")
    @AuditLog(action = "ppi_skill_run", resourceType = "prescription_review",
              module = "workbench", category = "data_event", risk = "high")
    public Result<Map<String, Object>> runPpiSkill(@PathVariable Long id) {
        return Result.ok(ppiWorkflowService.runSkill(id));
    }

    @PostMapping("/{id}/_ppi-service-record")
    @Operation(summary = "生成并签署 PPI 药学服务记录")
    @RequiresPermission("prescription:review")
    @AuditLog(action = "ppi_service_record", resourceType = "prescription_review",
              module = "workbench", category = "data", risk = "high")
    public Result<Map<String, Object>> ppiServiceRecord(@PathVariable Long id,
                                                        @RequestBody(required = false) Map<String, Object> body) {
        return Result.ok(ppiWorkflowService.createServiceRecord(id, body));
    }

    @PostMapping("/{id}/_ppi-fee-candidate")
    @Operation(summary = "生成 PPI 药学服务收费候选")
    @RequiresPermission("prescription:review")
    @AuditLog(action = "ppi_fee_candidate", resourceType = "prescription_review",
              module = "workbench", category = "fee", risk = "high")
    public Result<Map<String, Object>> ppiFeeCandidate(@PathVariable Long id) {
        return Result.ok(ppiWorkflowService.createFeeCandidate(id));
    }

    @PostMapping("/{id}/_ppi-push-his")
    @Operation(summary = "推送 PPI 收费候选到 HIS")
    @RequiresPermission("prescription:review")
    @AuditLog(action = "ppi_push_his", resourceType = "prescription_review",
              module = "workbench", category = "external_push", risk = "high")
    public Result<Map<String, Object>> ppiPushHis(@PathVariable Long id) {
        return Result.ok(ppiWorkflowService.pushHis(id));
    }

    @GetMapping("/{id}/_ppi-evidence-bundle")
    @Operation(summary = "生成 / 查看 PPI 医保检查证据包")
    @RequiresPermission("prescription:review")
    public Result<Map<String, Object>> ppiEvidenceBundle(@PathVariable Long id) {
        return Result.ok(ppiWorkflowService.evidenceBundle(id));
    }

    @GetMapping(value = "/{id}/_ppi-evidence-zip", produces = "application/zip")
    @Operation(summary = "下载 PPI 医保检查证据 ZIP")
    @RequiresPermission("evidence:export")
    @AuditLog(action = "ppi_evidence_zip_download", resourceType = "prescription_review",
              module = "workbench", category = "export", risk = "high")
    public ResponseEntity<byte[]> ppiEvidenceZip(@PathVariable Long id) {
        byte[] zip = ppiWorkflowService.evidenceZip(id);
        String filename = "ppi-evidence-" + id + ".zip";
        return ResponseEntity.ok()
            .contentType(MediaType.parseMediaType("application/zip"))
            .header(HttpHeaders.CONTENT_DISPOSITION,
                ContentDisposition.attachment().filename(filename).build().toString())
            .body(zip);
    }

    @PostMapping("/{id}/_approve")
    @Operation(summary = "审方通过")
    @RequiresPermission("prescription:review")
    @AuditLog(action = "prescription_approve", resourceType = "prescription_review",
              module = "workbench", category = "data", risk = "medium")
    public Result<PrescriptionReviewDto> approve(@PathVariable Long id,
                                                 @RequestBody(required = false) PrescriptionDecisionRequest req) {
        return Result.ok(service.approve(id, req));
    }

    @PostMapping("/{id}/_amend")
    @Operation(summary = "审方要求修改")
    @RequiresPermission("prescription:review")
    @AuditLog(action = "prescription_amend", resourceType = "prescription_review",
              module = "workbench", category = "data", risk = "high")
    public Result<PrescriptionReviewDto> amend(@PathVariable Long id,
                                               @RequestBody(required = false) PrescriptionDecisionRequest req) {
        return Result.ok(service.amend(id, req));
    }

    @PostMapping("/{id}/_reject")
    @Operation(summary = "审方驳回")
    @RequiresPermission("prescription:review")
    @AuditLog(action = "prescription_reject", resourceType = "prescription_review",
              module = "workbench", category = "data", risk = "high")
    public Result<PrescriptionReviewDto> reject(@PathVariable Long id,
                                                @RequestBody(required = false) PrescriptionDecisionRequest req) {
        return Result.ok(service.reject(id, req));
    }

    @PostMapping("/_batch-approve")
    @Operation(summary = "批量通过")
    @RequiresPermission("prescription:review")
    @AuditLog(action = "prescription_batch_approve", resourceType = "prescription_review",
              module = "workbench", category = "data", risk = "medium")
    public Result<Map<String, Object>> batchApprove(@RequestBody PrescriptionDecisionRequest req) {
        return Result.ok(service.batchDecide("approve", req.getIds(), req));
    }

    @PostMapping("/_batch-amend")
    @Operation(summary = "批量要求修改")
    @RequiresPermission("prescription:review")
    @AuditLog(action = "prescription_batch_amend", resourceType = "prescription_review",
              module = "workbench", category = "data", risk = "high")
    public Result<Map<String, Object>> batchAmend(@RequestBody PrescriptionDecisionRequest req) {
        return Result.ok(service.batchDecide("amend", req.getIds(), req));
    }

    @PostMapping("/_batch-reject")
    @Operation(summary = "批量驳回")
    @RequiresPermission("prescription:review")
    @AuditLog(action = "prescription_batch_reject", resourceType = "prescription_review",
              module = "workbench", category = "data", risk = "high")
    public Result<Map<String, Object>> batchReject(@RequestBody PrescriptionDecisionRequest req) {
        return Result.ok(service.batchDecide("reject", req.getIds(), req));
    }
}
