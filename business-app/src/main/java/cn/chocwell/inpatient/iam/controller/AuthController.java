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
import cn.chocwell.inpatient.iam.service.CaptchaService;
import cn.chocwell.inpatient.iam.service.TotpService;
import cn.chocwell.inpatient.settings.util.CryptoUtil;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/iam/auth")
@Tag(name = "IAM · 认证")
public class AuthController {
    private final AuthService authService;
    private final TotpService totpService;
    private final CryptoUtil crypto;
    private final CaptchaService captchaService;

    public AuthController(AuthService authService, TotpService totpService, CryptoUtil crypto,
                          CaptchaService captchaService) {
        this.authService = authService;
        this.totpService = totpService;
        this.crypto = crypto;
        this.captchaService = captchaService;
    }

    @GetMapping("/captcha")
    @Operation(summary = "签发图形验证码（4 位字符，5 分钟有效）")
    public Result<Map<String, String>> captcha() {
        return Result.ok(captchaService.issue());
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

    @PostMapping("/login/mfa")
    @Operation(summary = "MFA 第二步：提交 TOTP 6 位码")
    @AuditLog(action = "user_login_mfa", module = "iam", category = "auth", risk = "medium")
    public Result<LoginResponse> loginMfa(@RequestBody Map<String, String> body, HttpServletRequest http) {
        String mfaToken = body.get("mfaSessionToken");
        String code = body.get("code");
        return Result.ok(authService.verifyMfa(mfaToken, code, http, totpService, crypto));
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
