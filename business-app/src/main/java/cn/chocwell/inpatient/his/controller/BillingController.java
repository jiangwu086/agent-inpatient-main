package cn.chocwell.inpatient.his.controller;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import cn.chocwell.inpatient.his.service.BillingService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/his/billing-charges")
@Tag(name = "HIS · 15 元加收")
public class BillingController {

    private final BillingService service;

    public BillingController(BillingService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(summary = "加收列表")
    @RequiresPermission("billing:view")
    public Result<PageResult<Map<String, Object>>> list(@RequestParam(defaultValue = "1") long page,
                                                        @RequestParam(defaultValue = "20") long size,
                                                        @RequestParam(required = false) String date,
                                                        @RequestParam(required = false) String status,
                                                        @RequestParam(name = "dept", required = false) Long dept,
                                                        @RequestParam(name = "patient", required = false) Long patient) {
        return Result.ok(service.page(page, size, date, status, dept, patient));
    }

    @GetMapping("/{id}")
    @Operation(summary = "加收详情")
    @RequiresPermission("billing:view")
    public Result<Map<String, Object>> detail(@PathVariable String id) {
        return Result.ok(service.detail(parseBcId(id)));
    }

    /** 兼容前端传 "BC-2000001" 和裸 "2000001" 两种 id 形式。 */
    private static Long parseBcId(String raw) {
        if (raw == null) return null;
        String s = raw.startsWith("BC-") ? raw.substring(3) : raw;
        try { return Long.parseLong(s); }
        catch (Exception e) {
            throw new cn.chocwell.inpatient.common.api.BusinessException(
                cn.chocwell.inpatient.common.api.ErrorCode.NOT_FOUND, "billing id 无效: " + raw);
        }
    }

    @PostMapping("/{id}/_retry")
    @Operation(summary = "管理员手动重试加收")
    @RequiresPermission("billing:retry")
    @AuditLog(action = "billing_retry", resourceType = "billing_charge",
              module = "his", category = "admin", risk = "high")
    public Result<Map<String, Object>> retry(@PathVariable String id) {
        var bc = service.retry(parseBcId(id));
        return Result.ok(service.detail(bc.getId()));
    }

    @PostMapping("/{id}/_manual-resolve")
    @Operation(summary = "人工标记完成")
    @RequiresPermission("billing:retry")
    @AuditLog(action = "billing_manual_resolve", resourceType = "billing_charge",
              module = "his", category = "admin", risk = "high")
    public Result<Map<String, Object>> manualResolve(@PathVariable String id,
                                                     @RequestBody(required = false) Map<String, Object> body) {
        String reason = body == null ? null : String.valueOf(body.get("reason"));
        var bc = service.markManualResolved(parseBcId(id), reason);
        return Result.ok(service.detail(bc.getId()));
    }

    @GetMapping("/{id}/_evidence-bundle")
    @Operation(summary = "证据包")
    @RequiresPermission("evidence:export")
    public Result<Map<String, Object>> evidenceBundle(@PathVariable String id) {
        return Result.ok(service.getEvidenceBundle(parseBcId(id)));
    }

    @GetMapping("/_stats")
    @Operation(summary = "月度统计")
    @RequiresPermission("billing:view")
    public Result<Map<String, Object>> stats(@RequestParam(required = false) String month) {
        return Result.ok(service.stats(month));
    }

    @PostMapping("/_export-csv")
    @Operation(summary = "导出 CSV (POST · 复杂筛选体)")
    @RequiresPermission("billing:view")
    public Result<List<Map<String, Object>>> exportCsvPost(@RequestBody(required = false) Map<String, Object> body) {
        String month = body == null ? null : (String) body.get("month");
        return Result.ok(service.exportCsv(month));
    }

    /**
     * 前端 his.ts billingChargeApi.exportCsv 通过 GET + query params 调用，
     * 这里同时支持，避免 405 / 500。返回 blob 由前端写盘。
     */
    @GetMapping("/_export-csv")
    @Operation(summary = "导出 CSV (GET · query 形式)")
    @RequiresPermission("billing:view")
    public Result<List<Map<String, Object>>> exportCsvGet(@RequestParam(required = false) String month) {
        return Result.ok(service.exportCsv(month));
    }
}
