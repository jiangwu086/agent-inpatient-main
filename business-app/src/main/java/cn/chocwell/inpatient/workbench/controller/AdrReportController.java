package cn.chocwell.inpatient.workbench.controller;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import cn.chocwell.inpatient.workbench.dto.AdrReportDto;
import cn.chocwell.inpatient.workbench.service.AdrReportService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/workbench/adr-reports")
@Tag(name = "工作台 · ADR 上报")
public class AdrReportController {

    private final AdrReportService service;

    public AdrReportController(AdrReportService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(summary = "ADR 列表")
    @RequiresPermission("adr:view")
    public Result<PageResult<AdrReportDto>> list(@RequestParam(defaultValue = "1") long page,
                                                 @RequestParam(defaultValue = "20") long size,
                                                 @RequestParam(required = false) String status,
                                                 @RequestParam(required = false) String severity,
                                                 @RequestParam(name = "dept", required = false) Long deptId) {
        return Result.ok(service.page(page, size, status, severity, deptId));
    }

    @GetMapping("/{id}")
    @Operation(summary = "ADR 详情")
    @RequiresPermission("adr:view")
    public Result<AdrReportDto> detail(@PathVariable Long id) {
        return Result.ok(service.detail(id));
    }

    @PostMapping
    @Operation(summary = "创建 ADR")
    @RequiresPermission("adr:create")
    @AuditLog(action = "adr_create", resourceType = "adr_report",
              module = "workbench", category = "data", risk = "high")
    public Result<AdrReportDto> create(@RequestBody @jakarta.validation.Valid AdrReportDto req) {
        return Result.ok(service.create(req));
    }
}
