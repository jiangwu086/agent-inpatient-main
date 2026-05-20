package cn.chocwell.inpatient.iam.controller;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.CurrentUser;
import cn.chocwell.inpatient.common.web.CurrentUserArg;
import cn.chocwell.inpatient.iam.dto.*;
import cn.chocwell.inpatient.iam.service.ProfileService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/iam/profile")
@Tag(name = "IAM · 个人资料")
public class ProfileController {

    private final ProfileService profileService;

    public ProfileController(ProfileService profileService) {
        this.profileService = profileService;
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

    @PostMapping("/bindings/{provider}")
    @AuditLog(action = "profile_bind", module = "iam", category = "admin")
    public Result<Void> bind(@CurrentUserArg CurrentUser u, @PathVariable String provider,
                             @RequestBody(required = false) Map<String, Object> body) {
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
