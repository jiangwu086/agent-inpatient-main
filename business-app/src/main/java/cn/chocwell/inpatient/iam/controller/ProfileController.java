package cn.chocwell.inpatient.iam.controller;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.CurrentUser;
import cn.chocwell.inpatient.common.web.CurrentUserArg;
import cn.chocwell.inpatient.iam.dto.*;
import cn.chocwell.inpatient.iam.service.ProfileService;
import cn.chocwell.inpatient.iam.service.TotpService;
import cn.chocwell.inpatient.iam.service.UserService;
import cn.chocwell.inpatient.iam.entity.User;
import cn.chocwell.inpatient.iam.mapper.UserMapper;
import cn.chocwell.inpatient.settings.util.CryptoUtil;
import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import org.springframework.jdbc.core.JdbcTemplate;
import java.security.MessageDigest;
import java.nio.charset.StandardCharsets;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/iam/profile")
@Tag(name = "IAM · 个人资料")
public class ProfileController {

    private final ProfileService profileService;
    private final TotpService totpService;
    private final UserService userService;
    private final UserMapper userMapper;
    private final CryptoUtil crypto;
    private final JdbcTemplate jdbc;

    public ProfileController(ProfileService profileService, TotpService totpService,
                             UserService userService, UserMapper userMapper, CryptoUtil crypto,
                             JdbcTemplate jdbc) {
        this.profileService = profileService;
        this.totpService = totpService;
        this.userService = userService;
        this.userMapper = userMapper;
        this.crypto = crypto;
        this.jdbc = jdbc;
    }

    /** SHA-256 hash 后 base64，用于备份码入库。 */
    static String hashRecoveryCode(String code) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] h = md.digest(code.getBytes(StandardCharsets.UTF_8));
            return java.util.Base64.getEncoder().encodeToString(h);
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    @GetMapping
    @Operation(summary = "我的资料")
    public Result<UserProfileDto> me(@CurrentUserArg CurrentUser u) {
        return Result.ok(profileService.profile(u.getId()));
    }

    @PutMapping
    @Operation(summary = "更新资料")
    @AuditLog(action = "profile_update", module = "iam", category = "admin")
    public Result<Void> update(@CurrentUserArg CurrentUser u, @RequestBody UserProfileUpdateRequest req) {
        profileService.update(u.getId(), req);
        return Result.ok();
    }

    @PostMapping("/_change-password")
    @Operation(summary = "修改密码")
    @AuditLog(action = "profile_change_password", module = "iam", category = "auth", risk = "high")
    public Result<Void> changePassword(@CurrentUserArg CurrentUser u, @Valid @RequestBody ChangePasswordRequest req) {
        profileService.changePassword(u.getId(), req);
        return Result.ok();
    }

    // ─── MFA TOTP ────────────────────────────────────
    @PostMapping("/mfa/_setup")
    @Operation(summary = "MFA · 生成 secret + 二维码（未启用前不真正生效）")
    @AuditLog(action = "mfa_setup", module = "iam", category = "auth", risk = "high")
    public Result<Map<String, Object>> mfaSetup(@CurrentUserArg CurrentUser u) {
        String secret = totpService.generateSecret();
        User user = userService.findById(u.getId());
        if (user == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        // 用 crypto vault 加密后入库
        user.setMfaSecretEncrypted(crypto.encrypt(secret));
        // mfa_enabled 暂保持 false，直到 confirm 用一次验证码确认
        user.setMfaEnabled(false);
        userMapper.updateById(user);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("secret", secret);  // 仅这一次返回明文给前端展示
        out.put("otpauthUri", totpService.otpAuthUri("Chocwell", user.getUsername(), secret));
        return Result.ok(out);
    }

    @PostMapping("/mfa/_confirm")
    @Operation(summary = "MFA · 用 6 位码确认绑定 → 开启 MFA")
    @AuditLog(action = "mfa_enable", module = "iam", category = "auth", risk = "high")
    public Result<Map<String, Object>> mfaConfirm(@CurrentUserArg CurrentUser u,
                                                  @RequestBody Map<String, String> body) {
        String code = body.get("code");
        User user = userService.findById(u.getId());
        if (user == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        if (user.getMfaSecretEncrypted() == null) {
            throw new BusinessException(ErrorCode.VALIDATION, "请先 /_setup 生成 secret");
        }
        String secret = crypto.decrypt(user.getMfaSecretEncrypted());
        if (!totpService.verify(secret, code)) {
            throw new BusinessException(ErrorCode.IAM_BAD_CREDENTIALS, "验证码错误");
        }
        user.setMfaEnabled(true);
        user.setMfaMethod("totp");
        userMapper.updateById(user);
        // 清掉旧备份码（重新生成场景）
        jdbc.update("DELETE FROM iam_user_mfa_recovery WHERE user_id = ?", user.getId());
        // 生成 10 个 recovery code 并 sha256 哈希入库
        String[] codes = totpService.generateRecoveryCodes(10);
        for (String rc : codes) {
            jdbc.update(
                "INSERT INTO iam_user_mfa_recovery (user_id, code_hash) VALUES (?, ?)",
                user.getId(), hashRecoveryCode(rc));
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("mfaEnabled", true);
        out.put("recoveryCodes", codes);  // 明文只返回这一次给用户保存
        return Result.ok(out);
    }

    @PostMapping("/mfa/_disable")
    @Operation(summary = "MFA · 关闭")
    @AuditLog(action = "mfa_disable", module = "iam", category = "auth", risk = "high")
    public Result<Void> mfaDisable(@CurrentUserArg CurrentUser u) {
        User user = userService.findById(u.getId());
        if (user == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        user.setMfaEnabled(false);
        user.setMfaSecretEncrypted(null);
        userMapper.updateById(user);
        jdbc.update("DELETE FROM iam_user_mfa_recovery WHERE user_id = ?", user.getId());
        return Result.ok();
    }

    @GetMapping("/tokens")
    public Result<List<UserTokenDto>> listTokens(@CurrentUserArg CurrentUser u) {
        return Result.ok(profileService.listTokens(u.getId()));
    }

    @PostMapping("/tokens")
    @AuditLog(action = "profile_token_create", module = "iam", category = "admin", risk = "high")
    public Result<UserTokenDto> createToken(@CurrentUserArg CurrentUser u, @Valid @RequestBody UserTokenCreateRequest req) {
        return Result.ok(profileService.createToken(u.getId(), req));
    }

    @DeleteMapping("/tokens/{id}")
    @AuditLog(action = "profile_token_revoke", module = "iam", category = "admin")
    public Result<Void> revokeToken(@CurrentUserArg CurrentUser u, @PathVariable Long id) {
        profileService.revokeToken(u.getId(), id);
        return Result.ok();
    }

    @GetMapping("/sessions")
    public Result<List<UserSessionDto>> listSessions(@CurrentUserArg CurrentUser u) {
        return Result.ok(profileService.listSessions(u.getId()));
    }

    @DeleteMapping("/sessions/{id}")
    @AuditLog(action = "profile_session_revoke", module = "iam", category = "auth")
    public Result<Void> revokeSession(@CurrentUserArg CurrentUser u, @PathVariable String id) {
        profileService.revokeSession(u.getId(), id);
        return Result.ok();
    }

    @GetMapping("/bindings")
    public Result<UserProfileDto> bindings(@CurrentUserArg CurrentUser u) {
        return Result.ok(profileService.profile(u.getId()));
    }

    private static final java.util.Set<String> VALID_BINDING_PROVIDERS =
        java.util.Set.of("dingtalk", "wecom", "sso");

    @PostMapping("/bindings/{provider}")
    @AuditLog(action = "profile_bind", module = "iam", category = "admin")
    public Result<Void> bind(@CurrentUserArg CurrentUser u, @PathVariable String provider,
                             @RequestBody(required = false) Map<String, Object> body) {
        if (!VALID_BINDING_PROVIDERS.contains(provider)) {
            throw new cn.chocwell.inpatient.common.api.BusinessException(
                cn.chocwell.inpatient.common.api.ErrorCode.VALIDATION,
                "不支持的 provider：" + provider + "（只支持 dingtalk / wecom / sso）");
        }
        String account = body == null ? null : (String) body.get("account");
        profileService.bind(u.getId(), provider, account);
        return Result.ok();
    }

    @DeleteMapping("/bindings/{provider}")
    @AuditLog(action = "profile_unbind", module = "iam", category = "admin")
    public Result<Void> unbind(@CurrentUserArg CurrentUser u, @PathVariable String provider) {
        profileService.unbind(u.getId(), provider);
        return Result.ok();
    }

    @GetMapping("/preferences")
    public Result<PreferencesDto> getPreferences(@CurrentUserArg CurrentUser u) {
        return Result.ok(profileService.getPreferences(u.getId()));
    }

    @PutMapping("/preferences")
    @AuditLog(action = "profile_preferences_update", module = "iam", category = "admin")
    public Result<Void> savePreferences(@CurrentUserArg CurrentUser u, @RequestBody PreferencesDto req) {
        profileService.savePreferences(u.getId(), req);
        return Result.ok();
    }
}
