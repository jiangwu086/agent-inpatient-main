package cn.chocwell.inpatient.his.controller;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import cn.chocwell.inpatient.his.dto.PharmacistDecideRequest;
import cn.chocwell.inpatient.his.dto.PhysicianReplyRequest;
import cn.chocwell.inpatient.his.service.SignoffService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/his/signoffs")
@Tag(name = "HIS · 三方签字")
public class SignoffController {

    private final SignoffService service;

    public SignoffController(SignoffService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(summary = "签字列表")
    @RequiresPermission("signoff:pharmacist")
    public Result<PageResult<Map<String, Object>>> list(@RequestParam(defaultValue = "1") long page,
                                                        @RequestParam(defaultValue = "20") long size,
                                                        @RequestParam(required = false) String status,
                                                        @RequestParam(name = "dept", required = false) Long dept) {
        return Result.ok(service.page(page, size, status, dept));
    }

    @GetMapping("/{id}")
    @Operation(summary = "签字详情")
    @RequiresPermission("signoff:pharmacist")
    public Result<Map<String, Object>> detail(@PathVariable Long id) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("prescriptionId", id);
        body.put("signoff", service.detailOrNull(id));
        return Result.ok(body);
    }

    @PostMapping("/_pharmacist-decide")
    @Operation(summary = "药师签字（accept/amend/reject）")
    @RequiresPermission("signoff:pharmacist")
    @AuditLog(action = "signoff_pharmacist_decide", resourceType = "prescription_signoff",
              module = "his", category = "data", risk = "high")
    public Result<Map<String, Object>> pharmacistDecide(@RequestBody PharmacistDecideRequest req) {
        var so = service.pharmacistDecide(req.getReviewId(), req.getSsoTicket(),
                req.getDecision(), req.getComment());
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("prescriptionId", so.getPrescriptionReviewId());
        body.put("signoff", service.detail(so.getId()));
        return Result.ok(body);
    }

    @GetMapping("/_pending-pharmacist")
    @Operation(summary = "药师待签字列表")
    @RequiresPermission("signoff:pharmacist")
    public Result<PageResult<Map<String, Object>>> pendingPharmacist(@RequestParam(defaultValue = "1") long page,
                                                                     @RequestParam(defaultValue = "20") long size) {
        return Result.ok(service.pendingPharmacist(page, size));
    }

    @GetMapping("/_pending-physician")
    @Operation(summary = "已推 HIS 等医生回复")
    @RequiresPermission("signoff:pharmacist")
    public Result<PageResult<Map<String, Object>>> pendingPhysician(@RequestParam(defaultValue = "1") long page,
                                                                    @RequestParam(defaultValue = "20") long size) {
        return Result.ok(service.pendingPhysician(page, size));
    }
}
