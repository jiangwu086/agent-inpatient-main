package cn.chocwell.inpatient.iam.controller;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.CurrentUser;
import cn.chocwell.inpatient.common.web.CurrentUserArg;
import cn.chocwell.inpatient.iam.dto.LoginRequest;
import cn.chocwell.inpatient.iam.dto.LoginResponse;
import cn.chocwell.inpatient.iam.dto.SsoLoginRequest;
import cn.chocwell.inpatient.iam.dto.UserDto;
import cn.chocwell.inpatient.iam.service.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/iam/auth")
@Tag(name = "IAM · 认证")
public class AuthController {
    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/login")
    @Operation(summary = "用户名密码登录")
    @AuditLog(action = "user_login", module = "iam", category = "auth", risk = "medium")
    public Result<LoginResponse> login(@Valid @RequestBody LoginRequest req, HttpServletRequest http) {
        return Result.ok(authService.login(req, http));
    }

    @PostMapping("/sso")
    @Operation(summary = "SSO 票据登录")
    @AuditLog(action = "user_sso_login", module = "iam", category = "auth", risk = "high")
    public Result<LoginResponse> sso(@Valid @RequestBody SsoLoginRequest req, HttpServletRequest http) {
        return Result.ok(authService.ssoLogin(req, http));
    }

    @PostMapping("/logout")
    @Operation(summary = "登出")
    @AuditLog(action = "user_logout", module = "iam", category = "auth")
    public Result<Void> logout(@CurrentUserArg(required = false) CurrentUser u) {
        authService.logout(u);
        return Result.ok();
    }

    @GetMapping("/me")
    @Operation(summary = "当前用户（轻量）")
    public Result<UserDto> me(@CurrentUserArg CurrentUser u) {
        UserDto d = new UserDto();
        d.setId(u.getId());
        d.setUsername(u.getUsername());
        d.setDisplayName(u.getDisplayName());
        d.setRoleIds(u.getRoleCodes() == null ? List.of() : List.copyOf(u.getRoleCodes()));
        d.setPermissions(u.getPermissions() == null ? List.of() : List.copyOf(u.getPermissions()));
        return Result.ok(d);
    }
}
