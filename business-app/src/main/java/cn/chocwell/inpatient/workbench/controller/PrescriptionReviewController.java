package cn.chocwell.inpatient.workbench.controller;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import cn.chocwell.inpatient.workbench.dto.PrescriptionDecisionRequest;
import cn.chocwell.inpatient.workbench.dto.PrescriptionReviewDto;
import cn.chocwell.inpatient.workbench.service.PrescriptionReviewService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/workbench/prescription-reviews")
@Tag(name = "工作台 · 审方")
public class PrescriptionReviewController {

    private final PrescriptionReviewService service;

    public PrescriptionReviewController(PrescriptionReviewService service) {
        this.service = service;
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
