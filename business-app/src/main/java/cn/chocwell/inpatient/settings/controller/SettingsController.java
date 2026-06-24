package cn.chocwell.inpatient.settings.controller;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import cn.chocwell.inpatient.settings.entity.*;
import cn.chocwell.inpatient.settings.service.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api/v1/settings")
@Tag(name = "管理后台 · 系统设置")
public class SettingsController {

    private final SysConfigService configService;
    private final LlmEndpointService llmService;
    private final SsoProviderService ssoService;
    private final SmsTemplateService smsService;
    private final BackupService backupService;
    private final ClusterNodeService clusterService;
    private final LicenseService licenseService;

    public SettingsController(SysConfigService configService, LlmEndpointService llmService,
                              SsoProviderService ssoService, SmsTemplateService smsService,
                              BackupService backupService, ClusterNodeService clusterService,
                              LicenseService licenseService) {
        this.configService = configService;
        this.llmService = llmService;
        this.ssoService = ssoService;
        this.smsService = smsService;
        this.backupService = backupService;
        this.clusterService = clusterService;
        this.licenseService = licenseService;
    }

    // ─── 聚合读取（页面初始化一次拉全部 section）────
    @GetMapping("/_all")
    @Operation(summary = "聚合返回所有配置 section，页面初始化用")
    @RequiresPermission("system:settings_manage")
    public Result<Map<String, Object>> getAll() {
        Map<String, Object> out = new LinkedHashMap<>();
        for (String section : List.of("llm", "smtp", "sms", "password", "security", "backup", "system")) {
            out.put(section, configService.getSection(section));
        }
        return Result.ok(out);
    }

    // ─── LLM ────────────────────────────────────────
    @GetMapping("/llm")
    @Operation(summary = "LLM 配置")
    @RequiresPermission("system:settings_manage")
    public Result<Map<String, Object>> getLlm() {
        Map<String, Object> m = configService.getSection("llm");
        return Result.ok(m);
    }

    @PutMapping("/llm")
    @RequiresPermission("system:settings_manage")
    @AuditLog(action = "settings_llm_update", module = "system", category = "admin", risk = "high")
    public Result<Void> putLlm(@RequestBody Map<String, Object> body) {
        Set<String> enc = Set.of("apiKey");
        configService.upsertSection("llm", body, enc);
        return Result.ok();
    }

    @PostMapping("/llm/_test")
    @RequiresPermission("system:settings_manage")
    public Result<Map<String, Object>> testLlm(@RequestBody Map<String, Object> body) {
        Object id = body.get("id");
        if (id == null) return Result.ok(Map.of("ok", false, "message", "缺少 id"));
        return Result.ok(llmService.testEndpoint(Long.valueOf(id.toString())));
    }

    @PostMapping("/llm/_test-all")
    @RequiresPermission("system:settings_manage")
    public Result<List<Map<String, Object>>> testAllLlm() {
        return Result.ok(llmService.testAll());
    }

    @GetMapping("/llm/endpoints")
    @RequiresPermission("system:settings_manage")
    public Result<List<Map<String, Object>>> listEndpoints(@RequestParam(required = false) Boolean embedding) {
        return Result.ok(llmService.list(embedding));
    }

    @PostMapping("/llm/endpoints")
    @RequiresPermission("system:settings_manage")
    @AuditLog(action = "llm_endpoint_create", resourceType = "llm_endpoint", module = "system", category = "admin")
    public Result<SysLlmEndpoint> createEndpoint(@RequestBody SysLlmEndpoint req) {
        return Result.ok(llmService.create(req));
    }

    @PutMapping("/llm/endpoints/{id}")
    @RequiresPermission("system:settings_manage")
    @AuditLog(action = "llm_endpoint_update", resourceType = "llm_endpoint", module = "system", category = "admin")
    public Result<SysLlmEndpoint> updateEndpoint(@PathVariable Long id, @RequestBody SysLlmEndpoint req) {
        return Result.ok(llmService.update(id, req));
    }

    @DeleteMapping("/llm/endpoints/{id}")
    @RequiresPermission("system:settings_manage")
    @AuditLog(action = "llm_endpoint_delete", resourceType = "llm_endpoint", module = "system", category = "admin", risk = "high")
    public Result<Void> deleteEndpoint(@PathVariable Long id) {
        llmService.delete(id);
        return Result.ok();
    }

    @PostMapping("/llm/endpoints/{id}/_set-default")
    @RequiresPermission("system:settings_manage")
    @AuditLog(action = "llm_endpoint_set_default", resourceType = "llm_endpoint", module = "system", category = "admin")
    public Result<Void> setDefault(@PathVariable Long id) {
        llmService.setDefault(id);
        return Result.ok();
    }

    // ─── SMTP ───────────────────────────────────────
    @GetMapping("/smtp")
    @RequiresPermission("system:settings_manage")
    public Result<Map<String, Object>> getSmtp() {
        return Result.ok(configService.getSection("smtp"));
    }

    @PutMapping("/smtp")
    @RequiresPermission("system:settings_manage")
    @AuditLog(action = "settings_smtp_update", module = "system", category = "admin")
    public Result<Void> putSmtp(@RequestBody Map<String, Object> body) {
        configService.upsertSection("smtp", body, Set.of("password"));
        return Result.ok();
    }

    @PostMapping("/smtp/_test")
    @RequiresPermission("system:settings_manage")
    public Result<Map<String, Object>> testSmtp(@RequestBody(required = false) Map<String, Object> body) {
        throw new cn.chocwell.inpatient.common.api.BusinessException(
            cn.chocwell.inpatient.common.api.ErrorCode.BUSINESS,
            "SMTP 真实连通性测试尚未接入，不能返回模拟成功");
    }

    // ─── SMS ────────────────────────────────────────
    @GetMapping("/sms")
    @RequiresPermission("system:settings_manage")
    public Result<Map<String, Object>> getSms() {
        return Result.ok(configService.getSection("sms"));
    }

    @PutMapping("/sms")
    @RequiresPermission("system:settings_manage")
    @AuditLog(action = "settings_sms_update", module = "system", category = "admin")
    public Result<Void> putSms(@RequestBody Map<String, Object> body) {
        configService.upsertSection("sms", body, Set.of("authHeader"));
        return Result.ok();
    }

    @GetMapping("/sms/templates")
    @RequiresPermission("system:settings_manage")
    public Result<List<SysSmsTemplate>> listSmsTemplates() {
        return Result.ok(smsService.list());
    }

    @PostMapping("/sms/templates")
    @RequiresPermission("system:settings_manage")
    @AuditLog(action = "sms_template_create", resourceType = "sms_template", module = "system", category = "admin")
    public Result<SysSmsTemplate> createSmsTemplate(@RequestBody SysSmsTemplate req) {
        return Result.ok(smsService.create(req));
    }

    @PutMapping("/sms/templates/{id}")
    @RequiresPermission("system:settings_manage")
    @AuditLog(action = "sms_template_update", resourceType = "sms_template", module = "system", category = "admin")
    public Result<SysSmsTemplate> updateSmsTemplate(@PathVariable Long id, @RequestBody SysSmsTemplate req) {
        return Result.ok(smsService.update(id, req));
    }

    @DeleteMapping("/sms/templates/{id}")
    @RequiresPermission("system:settings_manage")
    @AuditLog(action = "sms_template_delete", resourceType = "sms_template", module = "system", category = "admin")
    public Result<Void> deleteSmsTemplate(@PathVariable Long id) {
        smsService.delete(id);
        return Result.ok();
    }

    // ─── Password / Security ─────────────────────────
    @GetMapping("/password")
    @RequiresPermission("system:settings_manage")
    public Result<Map<String, Object>> getPassword() {
        return Result.ok(configService.getSection("password"));
    }

    @PutMapping("/password")
    @RequiresPermission("system:settings_manage")
    @AuditLog(action = "settings_password_update", module = "system", category = "admin", risk = "high")
    public Result<Void> putPassword(@RequestBody Map<String, Object> body) {
        configService.upsertSection("password", body, Set.of());
        return Result.ok();
    }

    @GetMapping("/security")
    @RequiresPermission("system:settings_manage")
    public Result<Map<String, Object>> getSecurity() {
        return Result.ok(configService.getSection("security"));
    }

    @PutMapping("/security")
    @RequiresPermission("system:settings_manage")
    @AuditLog(action = "settings_security_update", module = "system", category = "admin", risk = "high")
    public Result<Void> putSecurity(@RequestBody Map<String, Object> body) {
        configService.upsertSection("security", body, Set.of());
        return Result.ok();
    }

    // ─── SSO ────────────────────────────────────────
    @GetMapping("/sso/providers")
    @RequiresPermission("system:settings_manage")
    public Result<List<SysSsoProvider>> listSso() {
        return Result.ok(ssoService.list());
    }

    @PostMapping("/sso/providers")
    @RequiresPermission("system:settings_manage")
    @AuditLog(action = "sso_provider_create", resourceType = "sso_provider", module = "system", category = "admin", risk = "high")
    public Result<SysSsoProvider> createSso(@RequestBody SysSsoProvider req) {
        return Result.ok(ssoService.create(req));
    }

    @PutMapping("/sso/providers/{id}")
    @RequiresPermission("system:settings_manage")
    @AuditLog(action = "sso_provider_update", resourceType = "sso_provider", module = "system", category = "admin", risk = "high")
    public Result<SysSsoProvider> updateSso(@PathVariable Long id, @RequestBody SysSsoProvider req) {
        return Result.ok(ssoService.update(id, req));
    }

    @DeleteMapping("/sso/providers/{id}")
    @RequiresPermission("system:settings_manage")
    @AuditLog(action = "sso_provider_delete", resourceType = "sso_provider", module = "system", category = "admin", risk = "high")
    public Result<Void> deleteSso(@PathVariable Long id) {
        ssoService.delete(id);
        return Result.ok();
    }

    @PostMapping("/sso/providers/{id}/_test")
    @RequiresPermission("system:settings_manage")
    public Result<Map<String, Object>> testSso(@PathVariable Long id) {
        return Result.ok(ssoService.testConnection(id));
    }

    // ─── Backup ─────────────────────────────────────
    @GetMapping("/backup/history")
    @RequiresPermission("system:settings_manage")
    public Result<List<SysBackupHistory>> backupHistory(@RequestParam(defaultValue = "50") int limit) {
        return Result.ok(backupService.history(limit));
    }

    @PostMapping("/backup/_run-now")
    @RequiresPermission("system:settings_manage")
    @AuditLog(action = "backup_run_now", module = "system", category = "admin", risk = "high")
    public Result<SysBackupHistory> runBackup() {
        return Result.ok(backupService.runNow());
    }

    // ─── System (含 cluster + license) ───────────────
    @GetMapping("/system")
    @RequiresPermission("system:settings_manage")
    public Result<Map<String, Object>> getSystem() {
        Map<String, Object> base = new LinkedHashMap<>(configService.getSection("system"));
        base.put("cluster", clusterService.list());
        base.put("license", licenseService.current());
        return Result.ok(base);
    }

    @GetMapping("/system/cluster")
    @RequiresPermission("system:settings_manage")
    public Result<List<Map<String, Object>>> getCluster() {
        return Result.ok(clusterService.list());
    }

    @GetMapping("/system/license")
    @RequiresPermission("system:settings_manage")
    public Result<Map<String, Object>> getLicense() {
        return Result.ok(licenseService.current());
    }
}
