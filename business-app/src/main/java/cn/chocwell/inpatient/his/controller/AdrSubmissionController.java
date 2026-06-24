package cn.chocwell.inpatient.his.controller;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import cn.chocwell.inpatient.his.dto.AdrSubmitRequest;
import cn.chocwell.inpatient.his.service.AdrSubmissionService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/his/adr-submissions")
@Tag(name = "HIS · ADR 外报")
public class AdrSubmissionController {

    private final AdrSubmissionService service;

    public AdrSubmissionController(AdrSubmissionService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(summary = "ADR 外报列表")
    @RequiresPermission("adr:submit_nmpa")
    public Result<PageResult<Map<String, Object>>> list(@RequestParam(defaultValue = "1") long page,
                                                        @RequestParam(defaultValue = "20") long size,
                                                        @RequestParam(required = false) String target,
                                                        @RequestParam(required = false) String status) {
        return Result.ok(service.page(page, size, target, status));
    }

    @GetMapping("/{id}")
    @Operation(summary = "ADR 外报详情")
    @RequiresPermission("adr:submit_nmpa")
    public Result<Map<String, Object>> detail(@PathVariable String id) {
        return Result.ok(service.detail(parseAdrId(id)));
    }

    /** 兼容前端"ADR-9000001"和裸"9000001"两种 id 形式。 */
    private static Long parseAdrId(String raw) {
        if (raw == null) return null;
        String s = raw.startsWith("ADR-") ? raw.substring(4) : raw;
        try { return Long.parseLong(s); }
        catch (Exception e) {
            throw new cn.chocwell.inpatient.common.api.BusinessException(
                cn.chocwell.inpatient.common.api.ErrorCode.NOT_FOUND, "adr id 无效: " + raw);
        }
    }

    @PostMapping("/_submit")
    @Operation(summary = "上报")
    @RequiresPermission("adr:submit_nmpa")
    @AuditLog(action = "adr_submit", resourceType = "adr_external_submission",
              module = "his", category = "data", risk = "high")
    public Result<Map<String, Object>> submit(@RequestBody AdrSubmitRequest req) {
        var s = service.submit(req.getAdrReportId(), req.getTargetSystem());
        return Result.ok(service.detail(s.getId()));
    }

    @PostMapping("/{id}/_query-ack")
    @Operation(summary = "主动查国家系统状态")
    @RequiresPermission("adr:submit_nmpa")
    public Result<Map<String, Object>> queryAck(@PathVariable String id) {
        var s = service.queryAck(parseAdrId(id));
        return Result.ok(service.detail(s.getId()));
    }

    @PostMapping("/{id}/_withdraw")
    @Operation(summary = "撤回")
    @RequiresPermission("adr:submit_nmpa")
    @AuditLog(action = "adr_withdraw", resourceType = "adr_external_submission",
              module = "his", category = "data", risk = "high")
    public Result<Map<String, Object>> withdraw(@PathVariable String id,
                                                @RequestBody(required = false) Map<String, Object> body) {
        String reason = body == null ? null : String.valueOf(body.get("reason"));
        var s = service.withdraw(parseAdrId(id), reason);
        return Result.ok(service.detail(s.getId()));
    }

    @PostMapping("/{id}/_resubmit")
    @Operation(summary = "重新上报")
    @RequiresPermission("adr:submit_nmpa")
    @AuditLog(action = "adr_resubmit", resourceType = "adr_external_submission",
              module = "his", category = "data", risk = "high")
    public Result<Map<String, Object>> resubmit(@PathVariable String id) {
        var s = service.resubmit(parseAdrId(id));
        return Result.ok(service.detail(s.getId()));
    }
}
