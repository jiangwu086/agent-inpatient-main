package cn.chocwell.inpatient.cdr.controller;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.cdr.entity.*;
import cn.chocwell.inpatient.cdr.service.ExternalMirrorService;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * 外部 Connector 内部推送 API（B7）。
 *
 * <p>所有 endpoint 需 connector:internal 权限（只允许 connector 系统账号）。
 */
@RestController
@RequestMapping("/api/v1/cdr/_internal")
@Tag(name = "CDR · 外部 Connector 内部推送")
@RequiresPermission("connector:internal")
public class ExternalMirrorController {

    private final ExternalMirrorService service;

    public ExternalMirrorController(ExternalMirrorService service) {
        this.service = service;
    }

    @PostMapping("/ward-status/batch")
    @Operation(summary = "HIS 床位 / 病区状态批量推送")
    @AuditLog(action = "ext_ward_status_push", module = "cdr", category = "connector")
    public Result<Map<String, Object>> pushWardStatus(@RequestBody List<WardStatusDaily> rows) {
        int n = service.upsertWardStatus(rows);
        return Result.ok(Map.of("upserted", n));
    }

    @PostMapping("/business-volume/batch")
    @Operation(summary = "业务量批量推送（surgery/er/clinic/lis/pacs）")
    @AuditLog(action = "ext_business_volume_push", module = "cdr", category = "connector")
    public Result<Map<String, Object>> pushBusinessVolume(@RequestBody List<BusinessVolumeDaily> rows) {
        int n = service.upsertBusinessVolume(rows);
        return Result.ok(Map.of("upserted", n));
    }

    @PostMapping("/finance/batch")
    @Operation(summary = "财务（药品收入）批量推送")
    @AuditLog(action = "ext_finance_push", module = "cdr", category = "connector")
    public Result<Map<String, Object>> pushFinance(@RequestBody List<FinanceDrugRevenue> rows) {
        int n = service.insertFinance(rows);
        return Result.ok(Map.of("inserted", n));
    }

    @PostMapping("/compliance/batch")
    @Operation(summary = "合规事件批量推送")
    @AuditLog(action = "ext_compliance_push", module = "cdr", category = "connector")
    public Result<Map<String, Object>> pushCompliance(@RequestBody List<ComplianceEvent> rows) {
        int n = service.insertCompliance(rows);
        return Result.ok(Map.of("inserted", n));
    }

    @PostMapping("/security/batch")
    @Operation(summary = "安全事件批量推送（SOC/WAF/HIDS）")
    @AuditLog(action = "ext_security_push", module = "cdr", category = "connector", risk = "high")
    public Result<Map<String, Object>> pushSecurity(@RequestBody List<SecurityEventMirror> rows) {
        int n = service.insertSecurity(rows);
        return Result.ok(Map.of("inserted", n));
    }
}
