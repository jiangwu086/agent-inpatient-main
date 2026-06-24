package cn.chocwell.inpatient.pharm.controller;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.connector.runtime.CdrDispatcher;
import cn.chocwell.inpatient.pharm.service.CdsHooksService;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.Map;

/**
 * CDS-Hooks 端点 — HIS 那侧调用，所以无 token 鉴权但有 HMAC（生产环境）。
 * 路径写进 whitelist：/api/v1/cds-hooks/**
 */
@RestController
@RequestMapping("/api/v1/cds-hooks")
@Tag(name = "CDS-Hooks · 临床决策支持")
public class CdsHooksController {

    private final CdsHooksService svc;
    private final CdrDispatcher cdrDispatcher;
    private final ObjectMapper objectMapper;

    public CdsHooksController(CdsHooksService svc,
                              CdrDispatcher cdrDispatcher,
                              ObjectMapper objectMapper) {
        this.svc = svc;
        this.cdrDispatcher = cdrDispatcher;
        this.objectMapper = objectMapper;
    }

    @PostMapping("/order-sign")
    @Operation(summary = "HIS 医嘱录入打开时调；返回该患者已被药师审核确认的待采纳建议列表")
    @AuditLog(action = "cds_order_sign", module = "pharm", category = "cds", risk = "low")
    public Result<Map<String, Object>> orderSign(@RequestBody Map<String, Object> body) {
        Long patientId    = asLong(body.get("patientId"));
        Long encounterId  = asLong(body.get("encounterId"));
        Long doctorUserId = asLong(body.get("doctorUserId"));
        boolean includeHistory = Boolean.parseBoolean(String.valueOf(body.getOrDefault("includeHistory", false)));
        if (patientId == null) throw new BusinessException(ErrorCode.BUSINESS, "patientId 必填");
        return Result.ok(svc.orderSign(patientId, encounterId, doctorUserId, includeHistory));
    }

    @PostMapping("/adopt")
    @Operation(summary = "医生采纳建议时 HIS 必须回调；本端记录 doctor_adoption + evidence_chain")
    @AuditLog(action = "cds_adopt", module = "pharm", category = "cds", risk = "high")
    public Result<Map<String, Object>> adopt(@RequestBody Map<String, Object> body,
                                              HttpServletRequest http) {
        // 住院诊查建议卡：recommendationId 形如 "ir-<reportId>"，走单独的「确认知晓」路径
        Object recRaw = body.get("recommendationId");
        String recStr = recRaw == null ? null : recRaw.toString();
        if (recStr != null && recStr.startsWith("ir-")) {
            try {
                return Result.ok(svc.adoptInpatientReview(Long.valueOf(recStr.substring(3))));
            } catch (NumberFormatException e) {
                throw new BusinessException(ErrorCode.BUSINESS, "非法的住院诊查建议 id: " + recStr);
            }
        }
        Long recommendationId = asLong(body.get("recommendationId"));
        if (recommendationId == null) throw new BusinessException(ErrorCode.BUSINESS, "recommendationId 必填");
        Long doctorUserId     = asLong(body.get("doctorUserId"));
        Long hisOrderId       = asLong(body.get("hisOrderId"));
        Long hisPrescriptionId= asLong(body.get("hisPrescriptionId"));
        String adoptedAtStr   = (String) body.get("adoptedAt");
        String hmac           = (String) body.get("hmac");
        OffsetDateTime adoptedAt = adoptedAtStr == null ? null : OffsetDateTime.parse(adoptedAtStr);
        String ipHash = http == null ? null
                : cn.chocwell.inpatient.pharm.service.EvidenceChainService.sha256(
                    http.getRemoteAddr() == null ? "" : http.getRemoteAddr());
        return Result.ok(svc.adopt(recommendationId, doctorUserId, adoptedAt,
                hisOrderId, hisPrescriptionId,
                body.toString(), hmac, ipHash));
    }

    @PostMapping("/order-created")
    @Operation(summary = "HIS 新开医嘱后通知药学平台；写入 CDR 并触发 PPI 待办")
    @AuditLog(action = "his_order_created", module = "cdr", category = "connector", risk = "medium")
    public Result<Map<String, Object>> orderCreated(@RequestBody Map<String, Object> body) {
        String orderId = asText(body.get("orderId"));
        if (orderId == null || orderId.isBlank()) throw new BusinessException(ErrorCode.BUSINESS, "orderId 必填");

        ObjectNode medication = objectMapper.createObjectNode();
        put(medication, "patientSourceId", body.get("patientSourceId"));
        put(medication, "encounterSourceId", body.get("encounterSourceId"));
        put(medication, "drugCode", body.get("drugCode"));
        put(medication, "drugName", body.get("drugName"));
        put(medication, "atcCode", body.get("atcCode"));
        put(medication, "dosage", body.get("dosage"));
        put(medication, "dosageUnit", body.get("dosageUnit"));
        put(medication, "frequency", body.get("frequency"));
        put(medication, "route", body.get("route"));
        put(medication, "startAt", body.get("startAt"));
        put(medication, "endAt", body.get("endAt"));
        put(medication, "status", body.get("status"));
        put(medication, "prescriberName", body.get("prescriberName"));
        Object note = firstPresent(body, "note", "remark", "purpose", "indication");
        put(medication, "note", note);

        int rows = cdrDispatcher.dispatch("medication_request", "mock-his-dev", orderId, medication);
        return Result.ok(Map.of(
            "ok", rows > 0,
            "rowsWritten", rows,
            "sourceId", "mock-his-dev:" + orderId
        ));
    }

    private static Long asLong(Object o) {
        if (o == null) return null;
        if (o instanceof Number n) return n.longValue();
        return Long.valueOf(o.toString());
    }

    private static Object firstPresent(Map<String, Object> body, String... keys) {
        for (String key : keys) {
            Object value = body.get(key);
            if (value != null && !value.toString().isBlank()) return value;
        }
        return null;
    }

    private static String asText(Object o) {
        return o == null ? null : o.toString();
    }

    private static void put(ObjectNode node, String field, Object value) {
        if (value != null) node.put(field, value.toString());
    }
}
