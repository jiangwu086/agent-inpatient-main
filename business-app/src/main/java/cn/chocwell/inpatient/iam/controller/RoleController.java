package cn.chocwell.inpatient.iam.controller;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import cn.chocwell.inpatient.iam.dto.RoleCreateRequest;
import cn.chocwell.inpatient.iam.dto.RoleDetailDto;
import cn.chocwell.inpatient.iam.dto.RoleDto;
import cn.chocwell.inpatient.iam.dto.RoleUpdateRequest;
import cn.chocwell.inpatient.iam.service.RoleService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/iam/roles")
@Tag(name = "IAM · 角色")
public class RoleController {

    private final RoleService roleService;

    public RoleController(RoleService roleService) {
        this.roleService = roleService;
    }

    @GetMapping
    @Operation(summary = "角色列表")
    @RequiresPermission("iam:role_manage")
    public Result<List<RoleDto>> list() {
        return Result.ok(roleService.list());
    }

    @GetMapping("/{code}")
    @Operation(summary = "角色详情")
    @RequiresPermission("iam:role_manage")
    public Result<RoleDetailDto> detail(@PathVariable String code) {
        return Result.ok(roleService.detail(code));
    }

    @PostMapping
    @Operation(summary = "创建角色")
    @RequiresPermission("iam:role_manage")
    @AuditLog(action = "role_create", resourceType = "role", module = "iam", category = "admin", risk = "high")
    public Result<RoleDto> create(@Valid @RequestBody RoleCreateRequest req) {
        return Result.ok(roleService.create(req));
    }

    @PutMapping("/{code}")
    @Operation(summary = "更新角色")
    @RequiresPermission("iam:role_manage")
    @AuditLog(action = "role_update", resourceType = "role", module = "iam", category = "admin", risk = "high")
    public Result<RoleDto> update(@PathVariable String code, @RequestBody RoleUpdateRequest req) {
        return Result.ok(roleService.update(code, req));
    }

    @DeleteMapping("/{code}")
    @Operation(summary = "删除角色")
    @RequiresPermission("iam:role_manage")
    @AuditLog(action = "role_delete", resourceType = "role", module = "iam", category = "admin", risk = "high")
    public Result<Void> delete(@PathVariable String code) {
        roleService.delete(code);
        return Result.ok();
    }

    @PostMapping("/{code}/_duplicate")
    @Operation(summary = "复制角色")
    @RequiresPermission("iam:role_manage")
    @AuditLog(action = "role_duplicate", resourceType = "role", module = "iam", category = "admin")
    public Result<RoleDto> duplicate(@PathVariable String code) {
        return Result.ok(roleService.duplicate(code));
    }

    @GetMapping("/{code}/changes")
    @Operation(summary = "角色变更历史")
    @RequiresPermission("iam:role_manage")
    public Result<RoleDetailDto> changes(@PathVariable String code) {
        return Result.ok(roleService.detail(code));
    }
}
