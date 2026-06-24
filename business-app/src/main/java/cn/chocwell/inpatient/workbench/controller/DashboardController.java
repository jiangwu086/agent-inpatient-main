package cn.chocwell.inpatient.workbench.controller;

import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import cn.chocwell.inpatient.workbench.dto.DashboardSummaryDto;
import cn.chocwell.inpatient.workbench.service.DashboardService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/workbench/dashboard")
@Tag(name = "工作台 · 仪表盘")
public class DashboardController {

    private final DashboardService service;

    public DashboardController(DashboardService service) {
        this.service = service;
    }

    @GetMapping("/summary")
    @Operation(summary = "工作台首页汇总")
    @RequiresPermission("workbench:view")
    public Result<DashboardSummaryDto> summary(@RequestParam(name = "dept", required = false) Long deptId) {
        return Result.ok(service.summary(deptId));
    }

}
