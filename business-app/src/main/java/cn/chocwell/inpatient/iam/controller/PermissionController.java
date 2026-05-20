package cn.chocwell.inpatient.iam.controller;

import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.iam.dto.PermissionDto;
import cn.chocwell.inpatient.iam.service.PermissionService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/iam/permissions")
@Tag(name = "IAM · 权限")
public class PermissionController {

    private final PermissionService permissionService;

    public PermissionController(PermissionService permissionService) {
        this.permissionService = permissionService;
    }

    @GetMapping
    @Operation(summary = "权限列表")
    public Result<List<PermissionDto>> list() {
        return Result.ok(permissionService.listAll());
    }

    @GetMapping("/_by-category")
    @Operation(summary = "按 category 分组")
    public Result<Map<String, List<PermissionDto>>> byCategory() {
        return Result.ok(permissionService.listByCategory());
    }
}
