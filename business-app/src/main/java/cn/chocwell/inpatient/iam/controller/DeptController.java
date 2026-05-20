package cn.chocwell.inpatient.iam.controller;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import cn.chocwell.inpatient.iam.dto.DeptCreateRequest;
import cn.chocwell.inpatient.iam.dto.DeptDetailDto;
import cn.chocwell.inpatient.iam.dto.DeptDto;
import cn.chocwell.inpatient.iam.dto.DeptUpdateRequest;
import cn.chocwell.inpatient.iam.service.DeptService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/iam/depts")
@Tag(name = "IAM · 科室")
public class DeptController {

    private final DeptService deptService;

    public DeptController(DeptService deptService) {
        this.deptService = deptService;
    }

    @GetMapping("/tree")
    @Operation(summary = "科室树")
    public Result<List<DeptDto>> tree() {
        return Result.ok(deptService.tree());
    }

    @GetMapping("/{id}")
    @Operation(summary = "科室详情")
    public Result<DeptDetailDto> detail(@PathVariable Long id) {
        return Result.ok(deptService.detail(id));
    }

    @PostMapping
    @Operation(summary = "新建科室")
    @RequiresPermission("iam:dept_manage")
    @AuditLog(action = "dept_create", resourceType = "dept", module = "iam", category = "admin", risk = "medium")
    public Result<DeptDto> create(@Valid @RequestBody DeptCreateRequest req) {
        return Result.ok(deptService.create(req));
    }

    @PutMapping("/{id}")
    @Operation(summary = "编辑科室")
    @RequiresPermission("iam:dept_manage")
    @AuditLog(action = "dept_update", resourceType = "dept", module = "iam", category = "admin")
    public Result<DeptDto> update(@PathVariable Long id, @RequestBody DeptUpdateRequest req) {
        return Result.ok(deptService.update(id, req));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "删除科室")
    @RequiresPermission("iam:dept_manage")
    @AuditLog(action = "dept_delete", resourceType = "dept", module = "iam", category = "admin", risk = "high")
    public Result<Void> delete(@PathVariable Long id) {
        deptService.delete(id);
        return Result.ok();
    }

    @GetMapping("/{id}/_stats")
    @Operation(summary = "科室业务量统计")
    public Result<DeptDetailDto> stats(@PathVariable Long id) {
        return Result.ok(deptService.stats(id));
    }
}
