package cn.chocwell.inpatient.workbench.controller;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import cn.chocwell.inpatient.workbench.dto.ExecutionBatchDto;
import cn.chocwell.inpatient.workbench.entity.ExecutionBatchItem;
import cn.chocwell.inpatient.workbench.service.ExecutionBatchService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/workbench/execution-batches")
@Tag(name = "工作台 · 智能体执行批次")
public class ExecutionBatchController {

    private final ExecutionBatchService service;

    public ExecutionBatchController(ExecutionBatchService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(summary = "批次列表")
    @RequiresPermission("workbench:view")
    public Result<PageResult<ExecutionBatchDto>> list(@RequestParam(defaultValue = "1") long page,
                                                      @RequestParam(defaultValue = "20") long size,
                                                      @RequestParam(required = false) String status,
                                                      @RequestParam(name = "dept", required = false) Long deptId) {
        return Result.ok(service.page(page, size, status, deptId));
    }

    @GetMapping("/{id}")
    @Operation(summary = "批次详情")
    @RequiresPermission("workbench:view")
    public Result<ExecutionBatchDto> detail(@PathVariable Long id) {
        return Result.ok(service.detail(id));
    }

    @GetMapping("/{id}/items")
    @Operation(summary = "批次明细列表")
    @RequiresPermission("workbench:view")
    public Result<List<ExecutionBatchItem>> items(@PathVariable Long id) {
        return Result.ok(service.items(id));
    }

    @PostMapping("/{id}/_cancel")
    @Operation(summary = "取消批次")
    @RequiresPermission("workbench:view")
    @AuditLog(action = "execution_batch_cancel", resourceType = "execution_batch",
              module = "workbench", category = "data", risk = "medium")
    public Result<ExecutionBatchDto> cancel(@PathVariable Long id) {
        return Result.ok(service.cancel(id));
    }
}
