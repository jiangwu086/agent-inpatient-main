package cn.chocwell.inpatient.iam.controller;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import cn.chocwell.inpatient.iam.dto.*;
import cn.chocwell.inpatient.iam.service.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/iam/users")
@Tag(name = "IAM · 用户")
public class UserController {

    private final UserService userService;
    private final cn.chocwell.inpatient.iam.service.AuthService authService;

    public UserController(UserService userService, cn.chocwell.inpatient.iam.service.AuthService authService) {
        this.userService = userService;
        this.authService = authService;
    }

    @GetMapping
    @Operation(summary = "用户列表")
    @RequiresPermission("iam:user_manage")
    public Result<PageResult<UserDto>> list(@RequestParam(defaultValue = "1") long page,
                                            @RequestParam(defaultValue = "20") long size,
                                            @RequestParam(required = false) String q,
                                            @RequestParam(required = false) String status,
                                            @RequestParam(name = "role", required = false) String role,
                                            @RequestParam(name = "dept", required = false) Long dept) {
        return Result.ok(userService.page(page, size, q, status, role, dept));
    }

    @GetMapping("/{id}")
    @Operation(summary = "用户详情")
    @RequiresPermission("iam:user_manage")
    public Result<UserDetailDto> detail(@PathVariable Long id) {
        return Result.ok(userService.detail(id));
    }

    @PostMapping
    @Operation(summary = "创建用户")
    @RequiresPermission("iam:user_manage")
    @AuditLog(action = "user_create", resourceType = "user", module = "iam", category = "admin", risk = "high")
    public Result<UserDetailDto> create(@Valid @RequestBody UserCreateRequest req) {
        return Result.ok(userService.create(req));
    }

    @PutMapping("/{id}")
    @Operation(summary = "编辑用户")
    @RequiresPermission("iam:user_manage")
    @AuditLog(action = "user_update", resourceType = "user", module = "iam", category = "admin")
    public Result<UserDetailDto> update(@PathVariable Long id, @RequestBody UserUpdateRequest req) {
        return Result.ok(userService.update(id, req));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "删除用户")
    @RequiresPermission("iam:user_manage")
    @AuditLog(action = "user_delete", resourceType = "user", module = "iam", category = "admin", risk = "high")
    public Result<Void> delete(@PathVariable Long id) {
        userService.delete(id);
        return Result.ok();
    }

    @PostMapping("/{id}/_reset-password")
    @Operation(summary = "重置密码")
    @RequiresPermission("iam:user_manage")
    @AuditLog(action = "user_reset_password", resourceType = "user", module = "iam", category = "admin", risk = "high")
    public Result<Void> resetPassword(@PathVariable Long id, @Valid @RequestBody UserResetPasswordRequest req) {
        userService.resetPassword(id, req);
        return Result.ok();
    }

    @PostMapping("/{id}/_disable")
    @Operation(summary = "停用")
    @RequiresPermission("iam:user_manage")
    @AuditLog(action = "user_disable", resourceType = "user", module = "iam", category = "admin", risk = "medium")
    public Result<Void> disable(@PathVariable Long id) {
        userService.setStatus(id, "disabled");
        return Result.ok();
    }

    @PostMapping("/{id}/_enable")
    @Operation(summary = "启用")
    @RequiresPermission("iam:user_manage")
    @AuditLog(action = "user_enable", resourceType = "user", module = "iam", category = "admin")
    public Result<Void> enable(@PathVariable Long id) {
        userService.setStatus(id, "active");
        return Result.ok();
    }

    @PostMapping("/{id}/_reset-mfa")
    @Operation(summary = "管理员重置该用户的 MFA（手机+备份码都丢失时的兜底）")
    @RequiresPermission("iam:user_manage")
    @AuditLog(action = "user_reset_mfa", resourceType = "user", module = "iam", category = "admin", risk = "high")
    public Result<Void> resetMfa(@PathVariable Long id) {
        authService.adminResetMfa(id);
        return Result.ok();
    }

    @PostMapping("/{id}/_unlock")
    @Operation(summary = "解锁")
    @RequiresPermission("iam:user_manage")
    @AuditLog(action = "user_unlock", resourceType = "user", module = "iam", category = "admin")
    public Result<Void> unlock(@PathVariable Long id) {
        userService.setStatus(id, "active");
        return Result.ok();
    }

    @DeleteMapping("/{id}/sessions/{sid}")
    @Operation(summary = "强制下线指定会话")
    @RequiresPermission("iam:user_manage")
    @AuditLog(action = "user_kick_session", resourceType = "user", module = "iam", category = "admin", risk = "high")
    public Result<Void> kickSession(@PathVariable Long id, @PathVariable String sid) {
        userService.revokeSession(id, sid);
        return Result.ok();
    }

    @PostMapping("/_sync-his")
    @Operation(summary = "从 HIS 同步用户")
    @RequiresPermission("iam:user_manage")
    @AuditLog(action = "user_sync_his", module = "iam", category = "admin", risk = "high")
    public Result<Map<String, Object>> syncHis() {
        return Result.ok(userService.syncHis());
    }
}
