package cn.chocwell.inpatient.connector.runtime;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import cn.chocwell.inpatient.workbench.service.PpiReviewWorkflowService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * 按 resource_type 分发到对应 CdrWriter.upsertXxx 方法。
 *
 * 之前 5 个地方（EndpointExecutor / FileWatchScanner / Hl7MllpServer /
 * WebhookReceiver / RawEventService）各自维护一份完全相同的 switch — 加新资源
 * 类型时要改 5 处，极易漏。此类把分发集中到一处。
 *
 * resourceType 大小写不敏感，多种别名都接受（patient/encounter/condition/
 * diagnosis/observation/lab/vital_sign/medication_request/lab_report/
 * diagnostic_report/exam/progress_note）。mapped 节点既支持 flat 也支持
 * 套了一层资源键（如 {"patient": {...}}）。
 */
@Component
public class CdrDispatcher {
    private static final Logger log = LoggerFactory.getLogger(CdrDispatcher.class);
    private final CdrWriter cdr;
    private final PpiReviewWorkflowService ppiReviewWorkflowService;

    public CdrDispatcher(CdrWriter cdr, PpiReviewWorkflowService ppiReviewWorkflowService) {
        this.cdr = cdr;
        this.ppiReviewWorkflowService = ppiReviewWorkflowService;
    }

    public int dispatch(String resourceType, String sourceSystem, String sourceId, ObjectNode mapped) {
        if (resourceType == null || sourceId == null || mapped == null) return 0;
        String t = resourceType.toLowerCase().replace("-", "_");
        try {
            return switch (t) {
                case "patient" -> cdr.upsertPatient(sourceSystem, sourceId, sub(mapped, "patient"));
                case "encounter" -> cdr.upsertEncounter(sourceSystem, sourceId, sub(mapped, "encounter"));
                case "condition", "diagnosis"
                    -> cdr.upsertCondition(sourceSystem, sourceId, sub(mapped, "condition"));
                case "observation", "lab", "lab_result", "labresult",
                     "lab_item", "labitem", "vital_sign", "vitalsign"
                    -> cdr.upsertObservation(sourceSystem, sourceId, sub(mapped, "observation"));
                case "medication_request", "medicationrequest", "prescription", "order" -> {
                    int changed = cdr.upsertMedicationRequest(sourceSystem, sourceId, sub(mapped, "medicationRequest"));
                    if (changed > 0) ppiReviewWorkflowService.scanActivePpiOrders();
                    yield changed;
                }
                case "lab_report", "labreport"
                    -> cdr.upsertLabReport(sourceSystem, sourceId, sub(mapped, "labReport"));
                case "diagnostic_report", "diagnosticreport", "exam", "exam_report", "examreport"
                    -> cdr.upsertDiagnosticReport(sourceSystem, sourceId, sub(mapped, "diagnosticReport"));
                case "progress_note", "progressnote", "note"
                    -> cdr.upsertProgressNote(sourceSystem, sourceId, sub(mapped, "progressNote"));
                default -> 0;
            };
        } catch (Exception e) {
            // 单条写失败不打断批次 — 但要日志可见，否则上游 endpoint 只看到 rows=0 无线索
            log.warn("[cdr-dispatch] type={} src={}:{} 失败: {}", resourceType, sourceSystem, sourceId, e.getMessage());
            return 0;
        }
    }

    private JsonNode sub(ObjectNode mapped, String key) {
        JsonNode n = mapped.get(key);
        return n != null && n.isObject() ? n : mapped;
    }
}
