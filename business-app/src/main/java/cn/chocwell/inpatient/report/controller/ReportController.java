package cn.chocwell.inpatient.report.controller;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import cn.chocwell.inpatient.report.dto.*;
import cn.chocwell.inpatient.report.service.ReportAuditService;
import cn.chocwell.inpatient.report.service.ReportReferenceService;
import cn.chocwell.inpatient.report.service.ReportSectionService;
import cn.chocwell.inpatient.report.service.ReportService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/report/reports")
@Tag(name = "报告 · Report")
public class ReportController {

    private final ReportService service;
    private final ReportSectionService sectionService;
    private final ReportAuditService auditService;
    private final ReportReferenceService referenceService;

    public ReportController(ReportService service,
                            ReportSectionService sectionService,
                            ReportAuditService auditService,
                            ReportReferenceService referenceService) {
        this.service = service;
        this.sectionService = sectionService;
        this.auditService = auditService;
        this.referenceService = referenceService;
    }

    @GetMapping
    @Operation(summary = "报告列表")
    @RequiresPermission("report:view")
    public Result<PageResult<ReportDto>> list(@RequestParam(defaultValue = "1") long page,
                                              @RequestParam(defaultValue = "20") long size,
                                              @RequestParam(required = false) String type,
                                              @RequestParam(required = false) String status,
                                              @RequestParam(name = "dept", required = false) Long deptId,
                                              @RequestParam(name = "patient", required = false) Long patientId,
                                              @RequestParam(name = "cohort", required = false) Long cohortId,
                                              @RequestParam(required = false) String q) {
        return Result.ok(service.page(page, size, type, status, deptId, patientId, cohortId, q));
    }

    @GetMapping("/{id}")
    @Operation(summary = "报告详情")
    @RequiresPermission("report:view")
    public Result<ReportDto> detail(@PathVariable Long id) {
        return Result.ok(service.detail(id));
    }

    @PostMapping
    @Operation(summary = "新建报告")
    @RequiresPermission("report:manage")
    @AuditLog(action = "report_create", resourceType = "report", module = "report", category = "data", risk = "medium")
    public Result<ReportDto> create(@RequestBody ReportCreateRequest req) {
        return Result.ok(service.create(req));
    }

    @PutMapping("/{id}")
    @Operation(summary = "更新报告基础字段")
    @RequiresPermission("report:manage")
    @AuditLog(action = "report_update", resourceType = "report", module = "report", category = "data", risk = "low")
    public Result<ReportDto> update(@PathVariable Long id, @RequestBody ReportUpdateRequest req) {
        return Result.ok(service.update(id, req));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "删除报告")
    @RequiresPermission("report:manage")
    @AuditLog(action = "report_delete", resourceType = "report", module = "report", category = "data", risk = "high")
    public Result<Void> delete(@PathVariable Long id) {
        service.delete(id);
        return Result.ok();
    }

    @PostMapping("/{id}/_submit")
    @Operation(summary = "提交审核")
    @RequiresPermission("report:manage")
    @AuditLog(action = "report_submit", resourceType = "report", module = "report", category = "data", risk = "low")
    public Result<ReportDto> submit(@PathVariable Long id, @RequestBody(required = false) ReportStatusTransitionRequest req) {
        return Result.ok(service.submit(id, req));
    }

    @PostMapping("/{id}/_approve")
    @Operation(summary = "审核通过")
    @RequiresPermission("report:review")
    @AuditLog(action = "report_approve", resourceType = "report", module = "report", category = "data", risk = "medium")
    public Result<ReportDto> approve(@PathVariable Long id, @RequestBody(required = false) ReportStatusTransitionRequest req) {
        return Result.ok(service.approve(id, req));
    }

    @PostMapping("/{id}/_reject")
    @Operation(summary = "退回")
    @RequiresPermission("report:review")
    @AuditLog(action = "report_reject", resourceType = "report", module = "report", category = "data", risk = "medium")
    public Result<ReportDto> reject(@PathVariable Long id, @RequestBody ReportStatusTransitionRequest req) {
        return Result.ok(service.reject(id, req));
    }

    @PostMapping("/{id}/_publish")
    @Operation(summary = "发布")
    @RequiresPermission("report:review")
    @AuditLog(action = "report_publish", resourceType = "report", module = "report", category = "data", risk = "medium")
    public Result<ReportDto> publish(@PathVariable Long id, @RequestBody(required = false) ReportStatusTransitionRequest req) {
        return Result.ok(service.publish(id, req));
    }

    @PostMapping("/{id}/_archive")
    @Operation(summary = "归档")
    @RequiresPermission("report:manage")
    @AuditLog(action = "report_archive", resourceType = "report", module = "report", category = "data", risk = "low")
    public Result<ReportDto> archive(@PathVariable Long id, @RequestBody(required = false) ReportStatusTransitionRequest req) {
        return Result.ok(service.archive(id, req));
    }

    @PostMapping("/{id}/_export")
    @Operation(summary = "导出（占位）")
    @RequiresPermission("report:view")
    @AuditLog(action = "report_export", resourceType = "report", module = "report", category = "data", risk = "low")
    public Result<Map<String, Object>> export(@PathVariable Long id,
                                              @RequestParam(defaultValue = "pdf") String format) {
        return Result.ok(service.exportPlaceholder(id, format));
    }

    // 子资源：audit-events / sections / references

    @GetMapping("/{id}/audit-events")
    @Operation(summary = "审核事件列表")
    @RequiresPermission("report:view")
    public Result<List<ReportAuditEventDto>> events(@PathVariable Long id) {
        return Result.ok(auditService.list(id));
    }

    @GetMapping("/{id}/sections")
    @Operation(summary = "章节列表")
    @RequiresPermission("report:view")
    public Result<List<ReportSectionDto>> sections(@PathVariable Long id) {
        return Result.ok(sectionService.list(id));
    }

    @PutMapping("/{id}/sections")
    @Operation(summary = "整体替换章节")
    @RequiresPermission("report:manage")
    @AuditLog(action = "report_set_sections", resourceType = "report", module = "report", category = "data", risk = "medium")
    public Result<Void> setSections(@PathVariable Long id, @RequestBody ReportSectionSetRequest req) {
        sectionService.replace(id, req == null ? null : req.getSections());
        return Result.ok();
    }

    @GetMapping("/{id}/references")
    @Operation(summary = "引用列表")
    @RequiresPermission("report:view")
    public Result<List<ReportReferenceDto>> references(@PathVariable Long id) {
        return Result.ok(referenceService.list(id));
    }

    @PostMapping("/{id}/references")
    @Operation(summary = "新增引用")
    @RequiresPermission("report:manage")
    public Result<ReportReferenceDto> addReference(@PathVariable Long id, @RequestBody ReportReferenceDto dto) {
        return Result.ok(referenceService.add(id, dto));
    }

    @DeleteMapping("/{id}/references/{refId}")
    @Operation(summary = "删除引用")
    @RequiresPermission("report:manage")
    public Result<Void> deleteReference(@PathVariable Long id, @PathVariable Long refId) {
        referenceService.delete(id, refId);
        return Result.ok();
    }
}
