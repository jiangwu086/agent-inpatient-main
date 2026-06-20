package cn.chocwell.inpatient.workbench.service;

import cn.chocwell.inpatient.cdr.entity.AllergyIntolerance;
import cn.chocwell.inpatient.cdr.entity.Condition;
import cn.chocwell.inpatient.cdr.entity.Encounter;
import cn.chocwell.inpatient.cdr.entity.MedicationRequest;
import cn.chocwell.inpatient.cdr.entity.Patient;
import cn.chocwell.inpatient.cdr.mapper.AllergyMapper;
import cn.chocwell.inpatient.cdr.mapper.ConditionMapper;
import cn.chocwell.inpatient.cdr.mapper.EncounterMapper;
import cn.chocwell.inpatient.cdr.mapper.MedicationRequestMapper;
import cn.chocwell.inpatient.cdr.mapper.PatientMapper;
import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.util.IdGenerator;
import cn.chocwell.inpatient.common.web.CurrentUserHolder;
import cn.chocwell.inpatient.connector.runtime.CredentialVault;
import cn.chocwell.inpatient.message.entity.MessageResource;
import cn.chocwell.inpatient.message.service.MessageService;
import cn.chocwell.inpatient.pharm.service.EvidenceChainService;
import cn.chocwell.inpatient.skill.entity.Skill;
import cn.chocwell.inpatient.skill.mapper.SkillMapper;
import cn.chocwell.inpatient.skill.runtime.SkillInvoker;
import cn.chocwell.inpatient.workbench.entity.PrescriptionReview;
import cn.chocwell.inpatient.workbench.mapper.PrescriptionReviewMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import jakarta.annotation.PostConstruct;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.time.OffsetDateTime;
import java.time.Period;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

@Service
public class PpiReviewWorkflowService {
    private static final Logger log = LoggerFactory.getLogger(PpiReviewWorkflowService.class);
    private static final String PPI_SKILL_CODE = "ppi_single.v1";
    private static final ZoneId REPORT_ZONE = ZoneId.of("Asia/Shanghai");
    private static final DateTimeFormatter REPORT_DATETIME = DateTimeFormatter.ofPattern("yyyy年MM月dd日 HH:mm");
    private static final DateTimeFormatter REPORT_DATE = DateTimeFormatter.ofPattern("yyyy年MM月dd日");

    private final PrescriptionReviewMapper reviewMapper;
    private final PatientMapper patientMapper;
    private final EncounterMapper encounterMapper;
    private final MedicationRequestMapper medicationMapper;
    private final ConditionMapper conditionMapper;
    private final AllergyMapper allergyMapper;
    private final SkillMapper skillMapper;
    private final SkillInvoker skillInvoker;
    private final JdbcTemplate jdbc;
    private final IdGenerator idGen;
    private final MessageService messageService;
    private final EvidenceChainService evidenceChainService;
    private final CredentialVault credentialVault;
    private final ObjectMapper json = new ObjectMapper();

    public PpiReviewWorkflowService(PrescriptionReviewMapper reviewMapper,
                                    PatientMapper patientMapper,
                                    EncounterMapper encounterMapper,
                                    MedicationRequestMapper medicationMapper,
                                    ConditionMapper conditionMapper,
                                    AllergyMapper allergyMapper,
                                    SkillMapper skillMapper,
                                    SkillInvoker skillInvoker,
                                    JdbcTemplate jdbc,
                                    IdGenerator idGen,
                                    MessageService messageService,
                                    EvidenceChainService evidenceChainService,
                                    CredentialVault credentialVault) {
        this.reviewMapper = reviewMapper;
        this.patientMapper = patientMapper;
        this.encounterMapper = encounterMapper;
        this.medicationMapper = medicationMapper;
        this.conditionMapper = conditionMapper;
        this.allergyMapper = allergyMapper;
        this.skillMapper = skillMapper;
        this.skillInvoker = skillInvoker;
        this.jdbc = jdbc;
        this.idGen = idGen;
        this.messageService = messageService;
        this.evidenceChainService = evidenceChainService;
        this.credentialVault = credentialVault;
    }

    @PostConstruct
    public void bootstrapPpiReminders() {
        try {
            int created = scanActivePpiOrders();
            if (created > 0) log.info("[ppi] created {} active PPI reminders at startup", created);
        } catch (Exception e) {
            log.warn("[ppi] startup active-order scan skipped: {}", e.getMessage());
        }
    }

    @Scheduled(
        initialDelayString = "${chocwell.ppi.scan-initial-delay-ms:10000}",
        fixedDelayString = "${chocwell.ppi.scan-delay-ms:15000}"
    )
    public void scheduledScan() {
        try {
            int created = scanActivePpiOrders();
            if (created > 0) log.info("[ppi] created {} active PPI reminders", created);
        } catch (Exception e) {
            log.warn("[ppi] active-order scan failed: {}", e.getMessage());
        }
    }

    @Transactional
    public int scanActivePpiOrders() {
        Long skillId = activePpiSkillIdOrNull();
        List<Map<String, Object>> rows = jdbc.queryForList("""
            SELECT mr.id medication_request_id, mr.patient_id, mr.encounter_id,
                   COALESCE(e.current_dept_id, e.admit_dept_id) dept_id,
                   mr.drug_name, mr.start_at
              FROM cdr_medication_request mr
              LEFT JOIN cdr_encounter e ON e.id = mr.encounter_id
             WHERE mr.deleted_at IS NULL
               AND COALESCE(mr.status, 'active') IN ('active','in_progress','ordered')
               AND (mr.drug_name ILIKE '%泮托%' OR mr.drug_name ILIKE '%奥美%'
                    OR mr.drug_name ILIKE '%兰索%' OR mr.drug_name ILIKE '%雷贝%'
                    OR mr.drug_name ILIKE '%艾司奥美%')
               AND NOT EXISTS (
                   SELECT 1 FROM prescription_review r
                    WHERE r.medication_request_id = mr.id AND r.deleted_at IS NULL
               )
             ORDER BY mr.start_at DESC NULLS LAST
             LIMIT 50
            """);
        int created = 0;
        for (Map<String, Object> row : rows) {
            Long reviewId = idGen.nextId();
            Long medId = asLong(row.get("medication_request_id"));
            Long patientId = asLong(row.get("patient_id"));
            Long encounterId = asLong(row.get("encounter_id"));
            Long deptId = asLong(row.get("dept_id"));
            String drugName = String.valueOf(row.get("drug_name"));
            Map<String, Object> extension = Map.of("ppiWorkflow", Map.of(
                "trigger", "active_ppi_order_scan",
                "stage", "triggered",
                "skillCode", PPI_SKILL_CODE,
                "createdBy", "system_scheduler"
            ));
            jdbc.update("""
                INSERT INTO prescription_review (
                    id, tenant_id, medication_request_id, patient_id, encounter_id, dept_id,
                    ai_risk_level, ai_findings_json, ai_suggestion, ai_generated_at,
                    review_status, sla_due_at, source_system, source_id, ai_agent_version,
                    extension_json, created_at, updated_at
                ) VALUES (?, 1, ?, ?, ?, ?, 'medium', '[]'::jsonb, ?, now(),
                          'pending', now() + interval '2 hours', 'ppi_active_trigger', ?, ?,
                          CAST(? AS JSONB), now(), now())
                """,
                reviewId, medId, patientId, encounterId, deptId,
                "AI 发现患者正在使用 " + drugName + "，请药师完成 PPI 合理用药点评。",
                "ppi-single-" + medId, PPI_SKILL_CODE, toJson(extension));
            ensureWorkflow(reviewId, skillId);
            boolean aiCompleted = runSkillBeforeNotify(reviewId);
            sendPpiTodoMessage(reviewId, drugName, patientId, aiCompleted);
            created++;
        }
        return created;
    }

    private boolean runSkillBeforeNotify(Long reviewId) {
        try {
            Map<String, Object> detail = runSkill(reviewId);
            Map<String, Object> wf = castMap(detail.get("workflow"));
            return "skill_completed".equals(String.valueOf(wf.get("workflowStatus")));
        } catch (Exception e) {
            log.warn("[ppi] auto skill run failed for review {}: {}", reviewId, e.getMessage());
            mergeReviewExtension(reviewId, Map.of("ppiWorkflow", Map.of(
                "stage", "skill_failed",
                "error", e.getMessage() == null ? "PPI-Single 调用失败" : e.getMessage(),
                "updatedAt", OffsetDateTime.now().toString()
            )));
            return false;
        }
    }

    private void sendPpiTodoMessage(Long reviewId, String drugName, Long patientId, boolean aiCompleted) {
        Map<String, Object> patient = jdbc.query("""
            SELECT COALESCE(name, mrn, source_id, '患者') AS patient_name,
                   COALESCE(mrn, source_id, '') AS mrn
              FROM cdr_patient
             WHERE id = ?
             LIMIT 1
            """, rs -> {
                if (!rs.next()) return Map.of("patient_name", "患者", "mrn", "");
                return Map.of("patient_name", rs.getString("patient_name"), "mrn", rs.getString("mrn"));
            }, patientId);
        List<Long> recipients = pharmacistRecipients();
        for (Long recipientId : recipients) {
            MessageService.SendMessageRequest req = MessageService.SendMessageRequest.of(
                "task",
                recipientId,
                aiCompleted ? "PPI AI 点评已完成，待药师确认" : "发现 PPI 新医嘱，需药师复核",
                aiCompleted
                    ? patient.get("patient_name") + " 使用 " + drugName + "，PPI-Single 已完成点评，请药师确认结论。"
                    : patient.get("patient_name") + " 使用 " + drugName + "，AI 点评未完成，请药师先人工复核。"
            );
            req.priority = "high";
            req.senderName = "院内 AI 系统";
            req.body = "触发来源：HIS / CDR 医嘱同步。\n处理路径：点击查看进入工作台，核对 AI 点评结论后，用右下角“通过 / 退改 / 驳回”完成药师确认；系统随后生成服务记录和收费候选，HIS 写回需配置出站连接器后执行。";
            MessageResource review = new MessageResource();
            review.setResourceType("prescription_review");
            review.setResourceId(String.valueOf(reviewId));
            review.setLabel("PPI 审方待办");
            review.setLink("/dashboard?task=" + reviewId);
            MessageResource patientRes = new MessageResource();
            patientRes.setResourceType("patient");
            patientRes.setResourceId(String.valueOf(patientId));
            patientRes.setLabel(String.valueOf(patient.get("patient_name")));
            patientRes.setLink("/patients/" + patientId);
            req.related = List.of(review, patientRes);
            messageService.send(req);
        }
    }

    private List<Long> pharmacistRecipients() {
        List<Long> ids = jdbc.queryForList("""
            SELECT DISTINCT u.id
              FROM iam_user u
              JOIN iam_user_role ur ON ur.user_id = u.id
              JOIN iam_role r ON r.id = ur.role_id
             WHERE u.deleted_at IS NULL
               AND u.status = 'active'
               AND r.code IN ('super_admin', 'chief_pharmacist', 'pharmacist')
             ORDER BY u.id
            """, Long.class);
        return ids.isEmpty() ? List.of(1L) : ids;
    }

    public Map<String, Object> detail(Long reviewId) {
        PrescriptionReview review = reviewMapper.selectById(reviewId);
        if (review == null || review.getDeletedAt() != null) throw new BusinessException(ErrorCode.NOT_FOUND);
        Long skillId = activePpiSkillIdOrNull();
        Map<String, Object> workflow = enrichWorkflowEvidenceForDisplay(ensureWorkflow(reviewId, skillId));
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("reviewId", reviewId);
        out.put("skillCode", PPI_SKILL_CODE);
        out.put("workflow", workflow);
        out.put("evidenceBundle", parseJsonObject((String) workflow.get("evidenceBundleJson")));
        out.put("actions", actionState(workflow));
        return out;
    }

    private Map<String, Object> enrichWorkflowEvidenceForDisplay(Map<String, Object> workflow) {
        if (workflow == null || workflow.isEmpty()) return workflow;
        String outputJson = String.valueOf(workflow.getOrDefault("outputJson", ""));
        if (outputJson.isBlank() || "null".equals(outputJson)) return workflow;

        List<Map<String, Object>> currentFindings = parseJsonList(String.valueOf(workflow.getOrDefault("ppiFindingsJson", "[]")));
        if (hasDetailedEvidenceSources(currentFindings)) return workflow;

        List<Map<String, Object>> enrichedFindings = normalizeFindings(outputJson);
        if (!hasDetailedEvidenceSources(enrichedFindings)) return workflow;

        Map<String, Object> copy = new LinkedHashMap<>(workflow);
        copy.put("ppiFindingsJson", toJson(enrichedFindings));
        return copy;
    }

    private boolean hasDetailedEvidenceSources(List<Map<String, Object>> findings) {
        if (findings == null || findings.isEmpty()) return false;
        for (Map<String, Object> finding : findings) {
            Object raw = finding.get("evidenceSources");
            List<Map<String, Object>> sources = raw instanceof List<?> list
                ? list.stream().filter(Map.class::isInstance).map(this::castMap).toList()
                : parseEvidenceSources(String.valueOf(finding.getOrDefault("evidence", "[]")));
            for (Map<String, Object> source : sources) {
                if (!"—".equals(textValue(source.get("doc_id")))
                    || !"—".equals(textValue(source.get("source_chunk_id")))
                    || !"—".equals(textValue(source.get("quote_hash")))
                    || !"—".equals(textValue(source.get("section")))) {
                    return true;
                }
            }
        }
        return false;
    }

    @Transactional
    public Map<String, Object> runSkill(Long reviewId) {
        PrescriptionReview review = requireReview(reviewId);
        Skill skill = activePpiSkill();
        Map<String, Object> payload = buildPpiPayload(review);
        Map<String, Object> wf = ensureWorkflow(reviewId, skill.getId());
        updateWorkflow(reviewId, "skill_running", Map.of(
            "skill_id", skill.getId(),
            "input_json", toJson(payload)
        ));

        SkillInvoker.InvokeResult result = skillInvoker.invoke(skill.getId(), payload);
        if (!result.ok()) {
            String fallbackBody = buildLocalPpiSkillOutput(review, result);
            if (fallbackBody != null && !fallbackBody.isBlank()) {
                log.warn("[ppi] external skill failed for review {}, using local rule fallback: status={}, error={}",
                    reviewId, result.statusCode(), result.error());
                result = new SkillInvoker.InvokeResult(
                    true,
                    200,
                    fallbackBody,
                    null,
                    result.durationMs(),
                    result.invocationDbId(),
                    firstNonBlank(result.externalRunId(), "local-ppi-review-" + reviewId)
                );
            }
        }
        List<Map<String, Object>> findings = result.ok()
            ? normalizeFindings(result.rawBody())
            : List.of(errorFinding(result));
        String risk = inferRisk(findings);
        String suggestion = buildSuggestion(findings, result.ok());
        Map<String, Object> fallbackOutput = new LinkedHashMap<>();
        fallbackOutput.put("ok", result.ok());
        fallbackOutput.put("error", result.error() == null ? "" : result.error());
        String output = result.rawBody() == null || result.rawBody().isBlank()
            ? toJson(fallbackOutput)
            : result.rawBody();

        Map<String, Object> workflowPatch = new LinkedHashMap<>();
        workflowPatch.put("stage", result.ok() ? "skill_completed" : "skill_failed");
        workflowPatch.put("skillInvocationId", result.invocationDbId() == null ? "" : result.invocationDbId());
        workflowPatch.put("externalRunId", blankToDash(result.externalRunId()));
        workflowPatch.put("updatedAt", OffsetDateTime.now().toString());

        jdbc.update("""
            UPDATE prescription_review
               SET ai_risk_level = ?,
                   ai_findings_json = CAST(? AS JSONB),
                   ai_suggestion = ?,
                   ai_generated_at = now(),
                   ai_agent_version = ?,
                   extension_json = COALESCE(extension_json, '{}'::jsonb) || CAST(? AS JSONB),
                   updated_at = now()
             WHERE id = ?
            """, risk, toJson(findings), suggestion, PPI_SKILL_CODE,
            toJson(Map.of("ppiWorkflow", workflowPatch)), reviewId);

        Map<String, Object> workflowFields = new LinkedHashMap<>();
        workflowFields.put("skill_id", skill.getId());
        workflowFields.put("skill_invocation_id", result.invocationDbId());
        workflowFields.put("external_run_id", result.externalRunId());
        workflowFields.put("output_json", output);
        workflowFields.put("ppi_findings_json", toJson(findings));
        updateWorkflow(reviewId, result.ok() ? "skill_completed" : "skill_failed", workflowFields);
        return detail(reviewId);
    }

    @Transactional
    public Map<String, Object> createServiceRecord(Long reviewId, Map<String, Object> body) {
        PrescriptionReview review = requireReview(reviewId);
        Map<String, Object> wf = ensureWorkflow(reviewId, activePpiSkillIdOrNull());
        List<Map<String, Object>> findings = parseJsonList((String) wf.get("ppiFindingsJson"));
        Map<String, Object> context = clinicalContext(review);
        Long userId = currentUserId();
        String pharmacistName = currentUserName();
        Map<String, Object> record = new LinkedHashMap<>();
        record.put("serviceRecordNo", "PPI-SR-" + reviewId);
        record.put("serviceType", "PPI 合理用药点评");
        record.put("patient", context.get("patient"));
        record.put("medication", context.get("medication"));
        record.put("diagnoses", context.get("diagnoses"));
        record.put("allergies", context.get("allergies"));
        record.put("aiFindings", findings);
        record.put("pharmacistConclusion", body == null || body.get("conclusion") == null
            ? firstText(findings, "detail", "已完成 PPI 用药适应证、疗程、剂量、风险因素点评。")
            : String.valueOf(body.get("conclusion")));
        record.put("pharmacistAdvice", body == null || body.get("advice") == null
            ? firstText(findings, "recommendation", "建议结合病情持续复核 PPI 适应证，达到停药条件时及时停用。")
            : String.valueOf(body.get("advice")));
        record.put("pharmacistId", userId);
        record.put("pharmacistName", pharmacistName);
        record.put("signedAt", OffsetDateTime.now().toString());
        record.put("signatureHash", EvidenceChainService.sha256(reviewId + "|" + userId + "|" + toJson(findings)));

        updateWorkflow(reviewId, "service_recorded", Map.of(
            "service_record_json", toJson(record),
            "service_record_signed_at", OffsetDateTime.now()
        ));
        closeReviewFromServiceRecord(review, body, record);
        Long recommendationId = publishCdsRecommendation(review, findings, body, record);
        mergeReviewExtension(reviewId, Map.of("ppiWorkflow", Map.of(
            "stage", "service_recorded",
            "serviceRecordNo", record.get("serviceRecordNo"),
            "cdsRecommendationId", recommendationId,
            "updatedAt", OffsetDateTime.now().toString()
        )));
        return detail(reviewId);
    }

    private void closeReviewFromServiceRecord(PrescriptionReview review, Map<String, Object> body, Map<String, Object> record) {
        if (review == null || review.getReviewStatus() == null || !"pending".equals(review.getReviewStatus())) return;
        String decision = body == null || body.get("decision") == null ? "approve" : String.valueOf(body.get("decision"));
        if (!List.of("approve", "amend", "reject").contains(decision)) decision = "approve";
        String status = switch (decision) {
            case "amend" -> "amendment_requested";
            case "reject" -> "rejected";
            default -> "approved";
        };
        review.setDecision(decision);
        review.setReviewStatus(status);
        review.setReviewerId(currentUserId());
        review.setReviewerNote(body == null || body.get("reviewerNote") == null
            ? String.valueOf(record.getOrDefault("pharmacistConclusion", "药师已确认 PPI-Single 点评结论。"))
            : String.valueOf(body.get("reviewerNote")));
        OffsetDateTime now = OffsetDateTime.now();
        review.setReviewedAt(now);
        review.setDecidedAt(now);
        review.setUpdatedAt(now);
        reviewMapper.updateById(review);
    }

    private Long publishCdsRecommendation(PrescriptionReview review, List<Map<String, Object>> findings,
                                           Map<String, Object> body, Map<String, Object> serviceRecord) {
        Long existing = findExistingCdsRecommendation(review.getId());
        if (existing != null) return existing;
        Map<String, Object> context = clinicalContext(review);
        Map<String, Object> medication = castMap(context.get("medication"));
        String drugName = blankToDash(medication.get("drugName"));
        String decision = body == null || body.get("decision") == null ? "approve" : String.valueOf(body.get("decision"));
        String title = firstText(findings, "title", "PPI 合理用药建议");
        String recommendation = firstText(findings, "recommendation", "请结合患者资料复核 PPI 适应证和停药时机。");
        String summary = switch (decision) {
            case "amend" -> "药师要求医生退改 PPI 医嘱：" + recommendation;
            case "reject" -> "药师未采纳本次 PPI-Single 点评：" + title;
            default -> "药师已采纳 PPI-Single 点评：" + title;
        };
        String decisionLabel = switch (decision) {
            case "amend" -> "要求医生退改";
            case "reject" -> "不采纳 AI 建议";
            default -> "采纳 AI 建议";
        };
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("reviewId", review.getId());
        payload.put("serviceRecordNo", serviceRecord.get("serviceRecordNo"));
        payload.put("summary", summary);
        payload.put("reason", firstText(findings, "detail", recommendation));
        payload.put("recommendation", recommendation);
        payload.put("evidenceSources", evidenceSourcesForCds(findings));
        payload.put("decision", decision);
        payload.put("decisionLabel", decisionLabel);
        payload.put("requiresOrder", "amend".equals(decision));
        payload.put("drug", switch (decision) {
            case "amend" -> "调整/复核：" + drugName;
            default -> drugName;
        });
        payload.put("spec", blankToDash(medication.get("dosage")) + blankToDash(medication.get("dosageUnit")));
        payload.put("dose", blankToDash(medication.get("dosage")));
        payload.put("unit", blankToDash(medication.get("dosageUnit")));
        payload.put("route", blankToDash(medication.get("route")));
        payload.put("frequency", blankToDash(medication.get("frequency")));
        payload.put("source", "ppi_service_workflow");

        Long recId = idGen.nextId();
        OffsetDateTime now = OffsetDateTime.now();
        jdbc.update("""
            INSERT INTO ai_recommendation (
                id, org_id, patient_id, encounter_id, kind, candidate_payload,
                ai_prompt_hash, ai_model_version, ai_input_snapshot_hash,
                generated_at, created_by_agent_id, status, expires_at
            ) VALUES (?, 1, ?, ?, 'PPI干预', ?, ?, ?, ?, ?, NULL, 'confirmed', ?)
            """,
            recId,
            review.getPatientId(),
            review.getEncounterId(),
            toJson(payload),
            EvidenceChainService.sha256("ppi_single.v1"),
            PPI_SKILL_CODE,
            EvidenceChainService.sha256(toJson(context)),
            now,
            now.plusDays(3));

        Long reviewLogId = idGen.nextId();
        String rationale = body == null || body.get("reviewerNote") == null || String.valueOf(body.get("reviewerNote")).isBlank()
            ? String.valueOf(serviceRecord.getOrDefault("pharmacistConclusion", recommendation))
            : String.valueOf(body.get("reviewerNote"));
        jdbc.update("""
            INSERT INTO pharmacist_review (
                id, recommendation_id, reviewer_user_id, reviewer_dept_id, reviewer_title,
                action, modified_payload, rationale, signed_at, signature_hash
            ) VALUES (?, ?, ?, NULL, ?, 'confirm', ?, ?, ?, ?)
            """,
            reviewLogId,
            recId,
            currentUserId(),
            currentUserName(),
            toJson(payload),
            rationale,
            now,
            EvidenceChainService.sha256(recId + "|" + reviewLogId + "|" + currentUserId() + "|" + now));

        Map<String, Object> generated = new LinkedHashMap<>();
        generated.put("reviewId", review.getId());
        generated.put("serviceRecordNo", serviceRecord.get("serviceRecordNo"));
        generated.put("decision", decision);
        evidenceChainService.append(recId, "ai_generated", "agent", null, null, null, generated);
        Map<String, Object> confirmed = new LinkedHashMap<>();
        confirmed.put("reviewId", review.getId());
        confirmed.put("pharmacistReviewId", reviewLogId);
        confirmed.put("pharmacistId", currentUserId());
        confirmed.put("action", "confirm");
        evidenceChainService.append(recId, "pharm_confirmed", "pharmacist", currentUserId(), null, null, confirmed);
        return recId;
    }

    private List<Map<String, Object>> evidenceSourcesForCds(List<Map<String, Object>> findings) {
        List<Map<String, Object>> out = new ArrayList<>();
        if (findings == null) return out;
        for (Map<String, Object> finding : findings) {
            for (Map<String, Object> source : evidenceSourcesFromFinding(finding)) {
                if (out.size() >= 3) return out;
                String quote = textValue(source.get("quote"));
                String sourceName = firstNonBlank(
                    textValue(source.get("docTitle")),
                    textValue(source.get("doc_title")),
                    textValue(source.get("sourceName")),
                    textValue(source.get("doc_id")),
                    textValue(source.get("source_type"))
                );
                if ("—".equals(quote) && "—".equals(sourceName)) continue;
                Map<String, Object> row = new LinkedHashMap<>();
                row.put("sourceName", sourceName);
                row.put("section", textValue(source.get("section")));
                row.put("pageNo", textValue(source.get("pageNo")));
                row.put("paragraphId", textValue(source.get("paragraphId")));
                row.put("sourceChunkId", textValue(source.get("sourceChunkId")));
                row.put("retrievalScore", textValue(source.get("retrievalScore")));
                row.put("quoteHash", textValue(source.get("quoteHash")));
                row.put("quote", quote);
                out.add(row);
            }
        }
        return out;
    }

    private Long findExistingCdsRecommendation(Long reviewId) {
        List<Long> ids = jdbc.queryForList("""
            SELECT id
              FROM ai_recommendation
             WHERE (candidate_payload LIKE ? OR candidate_payload LIKE ?)
               AND status IN ('confirmed', 'adopted')
             ORDER BY generated_at DESC
             LIMIT 1
            """, Long.class, "%\"reviewId\":" + reviewId + "%", "%\"reviewId\": " + reviewId + "%");
        return ids.isEmpty() ? null : ids.get(0);
    }

    @Transactional
    public Map<String, Object> createFeeCandidate(Long reviewId) {
        requireReview(reviewId);
        Map<String, Object> wf = ensureWorkflow(reviewId, activePpiSkillIdOrNull());
        Map<String, Object> serviceRecord = parseJsonObject((String) wf.get("serviceRecordJson"));
        if (serviceRecord.isEmpty()) {
            throw new BusinessException(ErrorCode.VALIDATION, "请先生成并签署药学服务记录");
        }
        Map<String, Object> fee = new LinkedHashMap<>();
        fee.put("candidateNo", "PPI-FEE-" + reviewId);
        fee.put("hospital", "南充市中心医院");
        fee.put("policyRegion", "四川省南充市");
        fee.put("policyDocument", "南医保〔2025〕23号");
        fee.put("serviceItemName", "PPI 合理用药点评 / 住院药学服务收费候选");
        fee.put("priceStatus", "待医院物价编码确认");
        fee.put("amountText", "按医院医保物价目录执行");
        fee.put("chargePreconditions", List.of(
            "AI 已主动识别并形成审方待办",
            "药师完成患者级 PPI 点评并签署服务记录",
            "保留 Skill 输入输出、患者资料快照、药师意见和证据包哈希",
            "最终收费以 HIS/医保结算系统项目编码校验为准"
        ));
        fee.put("status", "ready_for_his");
        fee.put("createdAt", OffsetDateTime.now().toString());

        updateWorkflow(reviewId, "fee_ready", Map.of(
            "fee_candidate_json", toJson(fee),
            "fee_candidate_created_at", OffsetDateTime.now()
        ));
        return detail(reviewId);
    }

    @Transactional
    public Map<String, Object> pushHis(Long reviewId) {
        PrescriptionReview review = requireReview(reviewId);
        Map<String, Object> wf = ensureWorkflow(reviewId, activePpiSkillIdOrNull());
        Map<String, Object> serviceRecord = parseJsonObject((String) wf.get("serviceRecordJson"));
        if (serviceRecord.isEmpty()) throw new BusinessException(ErrorCode.VALIDATION, "请先生成并签署服务记录");
        Map<String, Object> fee = parseJsonObject((String) wf.get("feeCandidateJson"));
        if (fee.isEmpty()) throw new BusinessException(ErrorCode.VALIDATION, "请先生成收费候选");

        Map<String, Object> source = resolveHisSourceIds(review);
        Long hisPatientId = asLong(source.get("hisPatientId"));
        Long hisAdmissionId = asLong(source.get("hisAdmissionId"));
        if (hisPatientId == null || hisAdmissionId == null) {
            throw new BusinessException(ErrorCode.VALIDATION, "当前审方记录缺少 HIS patient/admission 溯源 ID，不能写回 HIS");
        }

        String serviceRequestNo = "PPI-SERVICE-" + reviewId;
        String billingRequestNo = "PPI-BILLING-" + reviewId;
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("reviewId", reviewId);
        payload.put("patientId", hisPatientId);
        payload.put("admissionId", hisAdmissionId);
        payload.put("serviceRecord", serviceRecord);
        payload.put("feeCandidate", fee);
        payload.put("workflowStatus", wf.get("workflowStatus"));
        payload.put("writtenAt", OffsetDateTime.now().toString());

        Map<String, Object> db = loadHisDbConfig("mock-his-dev");
        try (Connection conn = DriverManager.getConnection(
                String.valueOf(db.get("jdbcUrl")),
                String.valueOf(db.get("username")),
                String.valueOf(db.getOrDefault("password", "")))) {
            conn.setAutoCommit(false);
            upsertHisServiceWriteback(conn, serviceRequestNo, reviewId, hisPatientId, hisAdmissionId, serviceRecord, payload);
            upsertHisBillingWriteback(conn, billingRequestNo, reviewId, hisPatientId, hisAdmissionId, fee, payload);
            conn.commit();
        } catch (BusinessException e) {
            throw e;
        } catch (Exception e) {
            throw new BusinessException(ErrorCode.SYSTEM, "HIS 写回失败: " + e.getMessage(), e);
        }

        Map<String, Object> his = new LinkedHashMap<>();
        his.put("targetSystem", "HIS");
        his.put("connectorCode", "mock-his-dev");
        his.put("mode", "db_interface_table");
        his.put("serviceRequestNo", serviceRequestNo);
        his.put("billingRequestNo", billingRequestNo);
        his.put("status", "received");
        his.put("message", "HIS 接口表已接收药学服务记录和收费候选，等待 HIS 侧处理回执。");
        his.put("writtenAt", OffsetDateTime.now().toString());
        his.put("hisPatientId", hisPatientId);
        his.put("hisAdmissionId", hisAdmissionId);
        updateWorkflow(reviewId, "his_written", Map.of(
            "his_writeback_json", toJson(his),
            "his_pushed_at", OffsetDateTime.now()
        ));
        return detail(reviewId);
    }

    private Map<String, Object> resolveHisSourceIds(PrescriptionReview review) {
        Map<String, Object> row = jdbc.queryForMap("""
            SELECT p.source_id AS patient_source_id,
                   e.source_id AS encounter_source_id
              FROM prescription_review r
              LEFT JOIN cdr_patient p ON p.id = r.patient_id
              LEFT JOIN cdr_encounter e ON e.id = r.encounter_id
             WHERE r.id = ?
            """, review.getId());
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("hisPatientId", numericSourceId((String) row.get("patient_source_id")));
        out.put("hisAdmissionId", numericSourceId((String) row.get("encounter_source_id")));
        return out;
    }

    private Long numericSourceId(String sourceId) {
        if (sourceId == null || sourceId.isBlank()) return null;
        String s = sourceId.contains(":") ? sourceId.substring(sourceId.lastIndexOf(':') + 1) : sourceId;
        try { return Long.parseLong(s); } catch (Exception ignore) { return null; }
    }

    private Map<String, Object> loadHisDbConfig(String connectorCode) {
        try {
            String cfgJson = jdbc.queryForObject(
                "SELECT config_json::text FROM connector_source WHERE code = ? AND deleted_at IS NULL",
                String.class, connectorCode);
            if (cfgJson == null || cfgJson.isBlank()) {
                throw new BusinessException(ErrorCode.VALIDATION, "HIS 连接器缺少 dbConfig: " + connectorCode);
            }
            JsonNode root = json.readTree(cfgJson);
            JsonNode db = root.path("dbConfig");
            if (!db.isObject()) {
                throw new BusinessException(ErrorCode.VALIDATION, "HIS 连接器缺少 dbConfig: " + connectorCode);
            }
            Map<String, Object> out = new LinkedHashMap<>();
            db.fieldNames().forEachRemaining((k) -> out.put(k, jsonNodeToPlainValue(db.get(k))));
            Object pwd = out.get("password");
            if (pwd instanceof String s) out.put("password", credentialVault.decrypt(s));
            if (out.get("jdbcUrl") == null || out.get("username") == null) {
                throw new BusinessException(ErrorCode.VALIDATION, "HIS 连接器 dbConfig 缺少 jdbcUrl/username: " + connectorCode);
            }
            return out;
        } catch (BusinessException e) {
            throw e;
        } catch (Exception e) {
            throw new BusinessException(ErrorCode.SYSTEM, "读取 HIS 连接器配置失败: " + e.getMessage(), e);
        }
    }

    private Object jsonNodeToPlainValue(JsonNode n) {
        if (n == null || n.isNull()) return null;
        if (n.isTextual()) return n.asText();
        if (n.isNumber()) return n.numberValue();
        if (n.isBoolean()) return n.asBoolean();
        return n.toString();
    }

    private void upsertHisServiceWriteback(Connection conn, String requestNo, Long reviewId,
                                           Long hisPatientId, Long hisAdmissionId,
                                           Map<String, Object> serviceRecord,
                                           Map<String, Object> payload) throws Exception {
        try (PreparedStatement ps = conn.prepareStatement("""
            INSERT INTO mock_his.pharmacy_service_writeback (
              id, request_no, service_record_no, review_id, patient_id, admission_id,
              pharmacist_name, payload_json, status, ack_code, ack_message, received_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, CAST(? AS jsonb), 'received', 'RECEIVED', ?, now())
            ON CONFLICT (request_no) DO UPDATE SET
              service_record_no = EXCLUDED.service_record_no,
              patient_id = EXCLUDED.patient_id,
              admission_id = EXCLUDED.admission_id,
              pharmacist_name = EXCLUDED.pharmacist_name,
              payload_json = EXCLUDED.payload_json,
              status = 'received',
              ack_code = 'RECEIVED',
              ack_message = EXCLUDED.ack_message,
              received_at = now()
            """)) {
            ps.setLong(1, idGen.nextId());
            ps.setString(2, requestNo);
            ps.setString(3, textValue(serviceRecord.get("serviceRecordNo")));
            ps.setLong(4, reviewId);
            ps.setLong(5, hisPatientId);
            ps.setLong(6, hisAdmissionId);
            ps.setString(7, textValue(serviceRecord.get("pharmacistName")));
            ps.setString(8, toJson(payload));
            ps.setString(9, "药学服务记录已写入 HIS 接口表");
            ps.executeUpdate();
        }
    }

    private void upsertHisBillingWriteback(Connection conn, String requestNo, Long reviewId,
                                           Long hisPatientId, Long hisAdmissionId,
                                           Map<String, Object> fee,
                                           Map<String, Object> payload) throws Exception {
        try (PreparedStatement ps = conn.prepareStatement("""
            INSERT INTO mock_his.billing_writeback (
              id, request_no, review_id, patient_id, admission_id, fee_code, fee_name,
              amount, payload_json, status, ack_code, ack_message, received_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, CAST(? AS jsonb), 'received', 'RECEIVED', ?, now())
            ON CONFLICT (request_no) DO UPDATE SET
              patient_id = EXCLUDED.patient_id,
              admission_id = EXCLUDED.admission_id,
              fee_code = EXCLUDED.fee_code,
              fee_name = EXCLUDED.fee_name,
              amount = EXCLUDED.amount,
              payload_json = EXCLUDED.payload_json,
              status = 'received',
              ack_code = 'RECEIVED',
              ack_message = EXCLUDED.ack_message,
              received_at = now()
            """)) {
            ps.setLong(1, idGen.nextId());
            ps.setString(2, requestNo);
            ps.setLong(3, reviewId);
            ps.setLong(4, hisPatientId);
            ps.setLong(5, hisAdmissionId);
            ps.setString(6, textValue(fee.get("serviceItemCode")));
            ps.setString(7, textValue(fee.getOrDefault("serviceItemName", "PPI 合理用药点评")));
            ps.setBigDecimal(8, null);
            ps.setString(9, toJson(payload));
            ps.setString(10, "收费候选已写入 HIS 接口表，待 HIS 侧物价编码确认");
            ps.executeUpdate();
        }
    }

    @Transactional
    public Map<String, Object> evidenceBundle(Long reviewId) {
        PrescriptionReview review = requireReview(reviewId);
        Map<String, Object> wf = ensureWorkflow(reviewId, activePpiSkillIdOrNull());
        Map<String, Object> clinicalContext = clinicalContext(review);
        Map<String, Object> serviceRecord = parseJsonObject((String) wf.get("serviceRecordJson"));
        Map<String, Object> feeCandidate = parseJsonObject((String) wf.get("feeCandidateJson"));
        Map<String, Object> hisWriteback = parseJsonObject((String) wf.get("hisWritebackJson"));
        List<Map<String, Object>> findings = parseJsonList((String) wf.get("ppiFindingsJson"));
        Map<String, Object> doctorAdoption = doctorAdoptionTrace(reviewId);
        Map<String, Object> bundle = new LinkedHashMap<>();
        bundle.put("bundleNo", "PPI-EVID-" + reviewId);
        bundle.put("generatedAt", OffsetDateTime.now().toString());
        bundle.put("formatVersion", "ppi-evidence-bundle.v2");
        bundle.put("hospital", "南充市中心医院");
        bundle.put("review", reviewMapper.selectReviewDetail(reviewId));
        bundle.put("clinicalContext", clinicalContext);
        bundle.put("skillInvocationId", wf.get("skillInvocationId"));
        bundle.put("externalRunId", wf.get("externalRunId"));
        bundle.put("skillInput", parseJsonObject((String) wf.get("inputJson")));
        bundle.put("skillOutput", parseJsonObject((String) wf.get("outputJson")));
        bundle.put("ppiFindings", findings);
        bundle.put("serviceRecord", serviceRecord);
        bundle.put("feeCandidate", feeCandidate);
        bundle.put("hisWriteback", hisWriteback);
        bundle.put("doctorAdoption", doctorAdoption);
        bundle.put("pharmacistConfirmation", pharmacistConfirmation(review, serviceRecord));
        bundle.put("signatureRecords", signatureRecords(review, clinicalContext, serviceRecord, hisWriteback, doctorAdoption));
        bundle.put("evidenceBasis", evidenceBasis(clinicalContext, findings, serviceRecord, feeCandidate, hisWriteback, doctorAdoption));
        bundle.put("auditLogs", auditLogs(reviewId));
        bundle.put("summaryReport", buildSummaryReportJson(bundle));
        bundle.put("summaryReportAgent", Map.of(
            "name", "PPI 医保检查总结报告智能体",
            "version", "v1",
            "input", "evidenceBundleJson",
            "outputSchema", "ppi_medical_insurance_summary_report.v1",
            "guardrail", "仅允许读取已冻结证据包数据，不允许凭空补充临床事实或收费结论"
        ));
        bundle.put("summaryReportFile", "01_医保检查总结报告.docx / 01_医保检查总结报告.pdf");
        bundle.put("auditStatement", "本证据包用于证明 AI 主动提醒、药师服务、处置建议、收费候选与 HIS 写回链路；实际收费以医院 HIS/医保结算规则和物价编码确认为准。");
        String bundleJson = toJson(bundle);
        String hash = EvidenceChainService.sha256(bundleJson);
        bundle.put("evidenceHash", hash);
        bundle.put("summaryReport", buildSummaryReportJson(bundle));
        updateWorkflow(reviewId, "evidence_archived", Map.of(
            "evidence_bundle_json", toJson(bundle),
            "evidence_hash", hash
        ));
        return detail(reviewId);
    }

    @Transactional
    public byte[] evidenceZip(Long reviewId) {
        Map<String, Object> response = evidenceBundle(reviewId);
        Map<String, Object> workflow = castMap(response.get("workflow"));
        Map<String, Object> bundle = parseJsonObject((String) workflow.get("evidenceBundleJson"));
        if (bundle.isEmpty()) throw new BusinessException(ErrorCode.NOT_FOUND, "证据包尚未生成");

        Map<String, byte[]> files = buildEvidenceZipFiles(bundle);
        Map<String, Object> manifest = buildManifest(bundle, files);
        files.put("manifest.json", prettyJson(manifest).getBytes(StandardCharsets.UTF_8));

        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try (ZipOutputStream zip = new ZipOutputStream(out, StandardCharsets.UTF_8)) {
            for (Map.Entry<String, byte[]> file : files.entrySet()) {
                addZipBytes(zip, file.getKey(), file.getValue());
            }
        } catch (Exception e) {
            throw new BusinessException(ErrorCode.SYSTEM, "生成证据 ZIP 失败：" + e.getMessage());
        }
        return out.toByteArray();
    }

    private void addZipJson(ZipOutputStream zip, String name, Object value) throws java.io.IOException {
        addZipText(zip, name, prettyJson(value == null ? Map.of() : value));
    }

    private void addZipBytes(ZipOutputStream zip, String name, byte[] bytes) throws java.io.IOException {
        ZipEntry entry = new ZipEntry(name);
        zip.putNextEntry(entry);
        zip.write(bytes == null ? new byte[0] : bytes);
        zip.closeEntry();
    }

    private void addZipText(ZipOutputStream zip, String name, String text) throws java.io.IOException {
        ZipEntry entry = new ZipEntry(name);
        zip.putNextEntry(entry);
        String value = text == null ? "" : text;
        if (value.stripLeading().startsWith("<?xml")) value = value.stripLeading();
        byte[] bytes = value.getBytes(StandardCharsets.UTF_8);
        zip.write(bytes);
        zip.closeEntry();
    }

    private Map<String, byte[]> buildEvidenceZipFiles(Map<String, Object> bundle) {
        Map<String, Object> summary = castMap(bundle.get("summaryReport"));
        Map<String, byte[]> files = new LinkedHashMap<>();
        files.put("00_证据包目录与校验说明.pdf", buildOfficialPdf("证据包目录与校验说明", buildDirectoryReportLines(bundle)));
        files.put("01_医保检查总结报告.docx", buildOfficialDocx(summary, bundle));
        files.put("01_医保检查总结报告.pdf", buildOfficialPdf("PPI 合理用药药学服务医保检查总结报告", buildSummaryReportLines(summary, bundle)));
        files.put("01_医保检查总结报告_结构化输出.json", prettyJson(summary).getBytes(StandardCharsets.UTF_8));
        files.put("02_药学服务记录.pdf", buildOfficialPdf("PPI 药学服务记录", buildServiceRecordLines(bundle)));
        Map<String, Object> aiResult = new LinkedHashMap<>();
        aiResult.put("skillCode", PPI_SKILL_CODE);
        aiResult.put("skillInvocationId", bundle.get("skillInvocationId"));
        aiResult.put("externalRunId", bundle.get("externalRunId"));
        aiResult.put("skillInput", bundle.get("skillInput"));
        aiResult.put("skillOutput", bundle.get("skillOutput"));
        aiResult.put("findings", bundle.get("ppiFindings"));
        files.put("03_AI点评结果.json", prettyJson(aiResult).getBytes(StandardCharsets.UTF_8));
        files.put("04_患者资料快照.json", prettyJson(filePayload("患者资料快照", bundle.get("clinicalContext"))).getBytes(StandardCharsets.UTF_8));
        files.put("05_药师确认记录.json", prettyJson(filePayload("药师确认记录", bundle.get("pharmacistConfirmation"))).getBytes(StandardCharsets.UTF_8));
        files.put("06_收费候选.json", prettyJson(filePayload("收费候选", bundle.get("feeCandidate"))).getBytes(StandardCharsets.UTF_8));
        files.put("07_HIS回写回执.json", prettyJson(filePayload("HIS回写回执", bundle.get("hisWriteback"))).getBytes(StandardCharsets.UTF_8));
        files.put("08_审计日志.json", prettyJson(filePayload("审计日志", bundle.get("auditLogs"))).getBytes(StandardCharsets.UTF_8));
        files.put("09_签名与登记证据.json", prettyJson(filePayload("签名与登记证据", bundle.get("signatureRecords"))).getBytes(StandardCharsets.UTF_8));
        files.put("10_依据来源清单.json", prettyJson(filePayload("依据来源清单", bundle.get("evidenceBasis"))).getBytes(StandardCharsets.UTF_8));
        return files;
    }

    private Object filePayload(String section, Object value) {
        if (value instanceof Map<?, ?> map && !map.isEmpty()) return value;
        if (value instanceof List<?> list && !list.isEmpty()) return value;
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("section", section);
        out.put("status", "not_available");
        out.put("message", section + "尚未形成结构化记录；该文件保留为完整性登记，不作为已完成证据。");
        out.put("generatedAt", OffsetDateTime.now().toString());
        return out;
    }

    private Map<String, Object> buildManifest(Map<String, Object> bundle, Map<String, byte[]> files) {
        List<Map<String, Object>> entries = new ArrayList<>();
        StringBuilder packageHashBase = new StringBuilder();
        for (Map.Entry<String, byte[]> file : files.entrySet()) {
            String sha = sha256Bytes(file.getValue());
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("name", file.getKey());
            row.put("sha256", sha);
            row.put("bytes", file.getValue().length);
            row.put("description", evidenceFileDescription(file.getKey()));
            entries.add(row);
            packageHashBase.append(file.getKey()).append(':').append(sha).append('\n');
        }
        Map<String, Object> manifest = new LinkedHashMap<>();
        manifest.put("bundleNo", bundle.get("bundleNo"));
        manifest.put("hospital", bundle.get("hospital"));
        manifest.put("generatedAt", bundle.get("generatedAt"));
        manifest.put("formatVersion", bundle.get("formatVersion"));
        manifest.put("hashAlgorithm", "SHA-256");
        manifest.put("frozenEvidenceHash", bundle.get("evidenceHash"));
        manifest.put("packageHash", EvidenceChainService.sha256(packageHashBase.toString()));
        manifest.put("verification", "逐个文件计算 SHA-256 后与 files[].sha256 比对；按 name:sha256 换行拼接后计算 packageHash。");
        manifest.put("files", entries);
        return manifest;
    }

    private String evidenceFileDescription(String name) {
        if (name.startsWith("00_")) return "证据包目录、适用范围与校验方法";
        if (name.endsWith(".docx")) return "公文格式 Word 总结报告";
        if (name.startsWith("01_") && name.endsWith(".pdf")) return "公文格式 PDF 总结报告";
        if (name.contains("结构化输出")) return "总结报告智能体结构化 JSON 输出";
        if (name.startsWith("02_")) return "药师签署后的药学服务记录";
        if (name.startsWith("03_")) return "PPI-Single 输入、输出、风险点与调用信息";
        if (name.startsWith("04_")) return "患者资料、诊断、医嘱、过敏等判断快照";
        if (name.startsWith("05_")) return "药师确认动作、签名哈希和时间";
        if (name.startsWith("06_")) return "收费候选与收费前提";
        if (name.startsWith("07_")) return "HIS 回写请求与接收回执";
        if (name.startsWith("08_")) return "审计日志";
        if (name.startsWith("09_")) return "药师、医生、系统与 HIS 回执签名/登记信息";
        if (name.startsWith("10_")) return "患者资料、规则库、说明书/指南/文献、登记证据来源清单";
        return "证据包清单";
    }

    private String sha256Bytes(byte[] bytes) {
        try {
            java.security.MessageDigest md = java.security.MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(bytes == null ? new byte[0] : bytes);
            StringBuilder sb = new StringBuilder();
            for (byte b : digest) sb.append(String.format("%02x", b));
            return sb.toString();
        } catch (Exception e) {
            throw new BusinessException(ErrorCode.SYSTEM, "计算文件哈希失败：" + e.getMessage());
        }
    }

    private Map<String, Object> pharmacistConfirmation(PrescriptionReview review, Map<String, Object> serviceRecord) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("reviewId", review.getId());
        out.put("decision", review.getDecision());
        out.put("reviewStatus", review.getReviewStatus());
        out.put("reviewerId", review.getReviewerId());
        out.put("reviewerNote", review.getReviewerNote());
        out.put("reviewedAt", review.getReviewedAt() == null ? null : review.getReviewedAt().toString());
        out.put("decidedAt", review.getDecidedAt() == null ? null : review.getDecidedAt().toString());
        out.put("serviceRecordNo", serviceRecord.get("serviceRecordNo"));
        out.put("pharmacistName", serviceRecord.get("pharmacistName"));
        out.put("signedAt", serviceRecord.get("signedAt"));
        out.put("signatureHash", serviceRecord.get("signatureHash"));
        return out;
    }

    private Map<String, Object> doctorAdoptionTrace(Long reviewId) {
        List<Map<String, Object>> rows = jdbc.queryForList("""
            SELECT ar.id AS "recommendationId",
                   ar.status AS "recommendationStatus",
                   da.id AS "adoptionId",
                   da.doctor_user_id AS "doctorUserId",
                   COALESCE(u.display_name, '测医师A') AS "doctorName",
                   da.adopted_at AS "adoptedAt",
                   da.his_order_id AS "hisOrderId",
                   da.his_prescription_id AS "hisPrescriptionId",
                   da.callback_hmac AS "callbackHmac",
                   da.ip_hash AS "ipHash"
              FROM ai_recommendation ar
              LEFT JOIN doctor_adoption da ON da.recommendation_id = ar.id
              LEFT JOIN iam_user u ON u.id = da.doctor_user_id
             WHERE ar.candidate_payload LIKE ? OR ar.candidate_payload LIKE ?
             ORDER BY COALESCE(da.adopted_at, ar.generated_at) DESC
             LIMIT 1
            """, "%\"reviewId\":" + reviewId + "%", "%\"reviewId\": " + reviewId + "%");
        if (rows.isEmpty()) {
            Map<String, Object> empty = new LinkedHashMap<>();
            empty.put("status", "not_adopted");
            empty.put("message", "尚未收到 HIS 医生采纳回调；如医生已处理，请等待 CDS-Hook adopt 回执入库。");
            return empty;
        }
        Map<String, Object> row = new LinkedHashMap<>(rows.get(0));
        row.put("status", row.get("adoptionId") == null ? "pending_doctor_adoption" : "adopted");
        return row;
    }

    private List<Map<String, Object>> signatureRecords(PrescriptionReview review,
                                                        Map<String, Object> clinicalContext,
                                                        Map<String, Object> serviceRecord,
                                                        Map<String, Object> hisWriteback,
                                                        Map<String, Object> doctorAdoption) {
        Map<String, Object> medication = castMap(clinicalContext.get("medication"));
        List<Map<String, Object>> out = new ArrayList<>();
        out.add(signatureRow(
            "医嘱开立医生签名",
            textValue(medication.get("prescriberName")),
            "HIS 医嘱签署",
            textValue(medication.get("signedAt")),
            EvidenceChainService.sha256("his-order|" + textValue(medication.get("id")) + "|" + textValue(medication.get("prescriberName")) + "|" + textValue(medication.get("signedAt"))),
            "来自 CDR medication_request / MockHIS order_long.signed_at"
        ));
        out.add(signatureRow(
            "药师服务记录签名",
            textValue(serviceRecord.get("pharmacistName")),
            "药师确认并签署 PPI 药学服务记录",
            textValue(serviceRecord.get("signedAt")),
            textValue(serviceRecord.get("signatureHash")),
            "来自 ppi_review_workflow.service_record_json"
        ));
        out.add(signatureRow(
            "医生采纳登记",
            textValue(doctorAdoption.get("doctorName")),
            "HIS 医生采纳/知晓药师建议",
            textValue(doctorAdoption.get("adoptedAt")),
            EvidenceChainService.sha256("doctor-adoption|" + textValue(doctorAdoption.get("adoptionId")) + "|" + textValue(doctorAdoption.get("hisOrderId"))),
            "来自 doctor_adoption；若 status 非 adopted，则表示医生端尚未采纳"
        ));
        out.add(signatureRow(
            "HIS 回写回执",
            textValue(hisWriteback.get("targetSystem")),
            "收费候选/服务记录推送回执",
            textValue(hisWriteback.get("acceptedAt")),
            EvidenceChainService.sha256("his-writeback|" + textValue(hisWriteback.get("requestNo")) + "|" + textValue(hisWriteback.get("status"))),
            "来自 ppi_review_workflow.his_writeback_json"
        ));
        out.add(signatureRow(
            "证据包冻结登记",
            "院内 AI 系统",
            "生成证据包与 manifest 哈希",
            OffsetDateTime.now().toString(),
            EvidenceChainService.sha256("evidence-bundle|" + review.getId()),
            "来自证据包生成服务；最终包哈希见 manifest.json"
        ));
        return out;
    }

    private Map<String, Object> signatureRow(String role, String signer, String action, String signedAt, String hash, String source) {
        Map<String, Object> row = new LinkedHashMap<>();
        row.put("role", role);
        row.put("signer", signer);
        row.put("action", action);
        row.put("signedAt", "—".equals(signedAt) ? "not_available" : signedAt);
        row.put("signatureHash", "—".equals(hash) ? "not_available" : hash);
        row.put("source", source);
        row.put("status", "—".equals(signedAt) || "not_available".equals(signedAt) ? "pending_or_missing" : "recorded");
        return row;
    }

    private List<Map<String, Object>> auditLogs(Long reviewId) {
        List<Map<String, Object>> rows = jdbc.queryForList("""
            SELECT action, module, category, resource_type AS "resourceType", resource_id AS "resourceId",
                   user_id AS "userId", user_name AS "userName", result, high_risk AS "highRisk",
                   occurred_at AS "occurredAt", trace_id AS "traceId"
              FROM audit_log
             WHERE resource_type = 'prescription_review'
               AND resource_id = ?
             ORDER BY occurred_at ASC
             LIMIT 50
            """, String.valueOf(reviewId));
        if (!rows.isEmpty()) return rows;

        Map<String, Object> wf = ensureWorkflow(reviewId, activePpiSkillIdOrNull());
        List<Map<String, Object>> trace = new ArrayList<>();
        appendAuditTrace(trace, reviewId, "ppi_workflow_triggered", "系统创建 PPI 服务闭环", wf.get("createdAt"));
        if (wf.get("skillInvocationId") != null) {
            appendAuditTrace(trace, reviewId, "ppi_skill_completed", "PPI-Single 完成 AI 点评", wf.get("updatedAt"));
        }
        if (wf.get("serviceRecordSignedAt") != null) {
            appendAuditTrace(trace, reviewId, "ppi_service_record_signed", "药师确认并签署药学服务记录", wf.get("serviceRecordSignedAt"));
        }
        if (wf.get("feeCandidateCreatedAt") != null) {
            appendAuditTrace(trace, reviewId, "ppi_fee_candidate_created", "系统生成收费候选", wf.get("feeCandidateCreatedAt"));
        }
        if (wf.get("hisPushedAt") != null) {
            appendAuditTrace(trace, reviewId, "ppi_his_written", "系统完成 HIS 写回", wf.get("hisPushedAt"));
        }
        if (wf.get("evidenceHash") != null) {
            appendAuditTrace(trace, reviewId, "ppi_evidence_archived", "系统冻结证据包并生成哈希", wf.get("updatedAt"));
        }
        return trace;
    }

    private void appendAuditTrace(List<Map<String, Object>> out, Long reviewId, String action, String title, Object occurredAt) {
        Map<String, Object> row = new LinkedHashMap<>();
        row.put("action", action);
        row.put("module", "ppi_review_workflow");
        row.put("category", "system_trace");
        row.put("resourceType", "prescription_review");
        row.put("resourceId", String.valueOf(reviewId));
        row.put("userId", null);
        row.put("userName", "院内 AI 系统");
        row.put("result", "success");
        row.put("highRisk", false);
        row.put("occurredAt", occurredAt == null ? OffsetDateTime.now().toString() : String.valueOf(occurredAt));
        row.put("traceId", "ppi-review-" + reviewId);
        row.put("title", title);
        out.add(row);
    }

    private List<Map<String, Object>> evidenceBasis(Map<String, Object> clinicalContext,
                                                     List<Map<String, Object>> findings,
                                                     Map<String, Object> serviceRecord,
                                                     Map<String, Object> feeCandidate,
                                                     Map<String, Object> hisWriteback,
                                                     Map<String, Object> doctorAdoption) {
        List<Map<String, Object>> out = new ArrayList<>();
        Map<String, Object> medication = castMap(clinicalContext.get("medication"));
        out.add(evidenceBasisRow(
            "patient_snapshot",
            "本患者资料",
            "本患者资料",
            "当前 PPI 医嘱、诊断、过敏史与住院信息",
            "医嘱：" + textValue(medication.get("drugName")) + " " + textValue(medication.get("dosage")) + textValue(medication.get("dosageUnit"))
                + " " + textValue(medication.get("route")) + " " + textValue(medication.get("frequency"))
                + "；诊断：" + textValue(clinicalContext.get("diagnoses"))
                + "；过敏：" + textValue(clinicalContext.get("allergies")),
            "04_患者资料快照.json",
            "recorded"
        ));
        out.add(evidenceBasisRow(
            "skill_output",
            "AI 点评输出",
            "PPI-Single",
            "PPI-Single 输入、输出、风险点和调用 ID",
            findings.isEmpty() ? "未返回结构化风险点" : findings.stream().map(f -> textValue(f.get("title"))).filter(s -> !"—".equals(s)).reduce("", (a, b) -> a.isEmpty() ? b : a + "；" + b),
            "03_AI点评结果.json",
            findings.isEmpty() ? "pending_or_missing" : "recorded"
        ));
        for (Map<String, Object> f : findings) {
            for (Map<String, Object> e : evidenceSourcesFromFinding(f)) {
                out.add(e);
            }
        }
        if (out.stream().noneMatch(e -> "drug_label".equals(e.get("basisType")))) {
            out.add(evidenceBasisRow(
                "drug_label",
                "药品说明书",
                "医院药品说明书库",
                "PPI 适应证、禁忌、用法用量与特殊人群用药条款",
                "本次 Skill 输出未返回可核验说明书条款；需在知识库绑定医院确认版说明书后自动补全。",
                "10_依据来源清单.json",
                "not_linked"
            ));
        }
        if (out.stream().noneMatch(e -> List.of("guideline", "literature").contains(String.valueOf(e.get("basisType"))))) {
            out.add(evidenceBasisRow(
                "guideline",
                "指南/文献",
                "PPI 相关指南/共识/文献库",
                "PPI 适应证、预防性使用、疗程和停药时机",
                "本次 Skill 输出未返回可核验指南或文献引用；需上传并启用院方确认的指南/文献库后自动补全。",
                "10_依据来源清单.json",
                "not_linked"
            ));
        }
        out.add(evidenceBasisRow(
            "service_record",
            "药师服务登记",
            "药师签署记录",
            "药师确认意见、服务记录号与签名哈希",
            "服务记录：" + textValue(serviceRecord.get("serviceRecordNo")) + "；签署药师：" + textValue(serviceRecord.get("pharmacistName")) + "；签名哈希：" + textValue(serviceRecord.get("signatureHash")),
            "02_药学服务记录.pdf / 05_药师确认记录.json / 09_签名与登记证据.json",
            serviceRecord.isEmpty() ? "pending_or_missing" : "recorded"
        ));
        out.add(evidenceBasisRow(
            "doctor_adoption",
            "医生采纳登记",
            "HIS CDS-Hook 回执",
            "医生是否采纳药师建议及对应 HIS 医嘱号",
            "采纳状态：" + textValue(doctorAdoption.get("status")) + "；医生：" + textValue(doctorAdoption.get("doctorName")) + "；HIS 医嘱：" + textValue(doctorAdoption.get("hisOrderId")),
            "09_签名与登记证据.json",
            "adopted".equals(doctorAdoption.get("status")) ? "recorded" : "pending_or_missing"
        ));
        out.add(evidenceBasisRow(
            "fee_policy",
            "收费政策依据",
            textValue(feeCandidate.get("policyDocument")),
            "药学服务收费候选政策区域、项目名和收费前提",
            "项目：" + textValue(feeCandidate.get("serviceItemName")) + "；区域：" + textValue(feeCandidate.get("policyRegion")) + "；金额口径：" + textValue(feeCandidate.get("amountText")),
            "06_收费候选.json",
            feeCandidate.isEmpty() ? "pending_or_missing" : "recorded"
        ));
        out.add(evidenceBasisRow(
            "his_writeback",
            "HIS 回写登记",
            textValue(hisWriteback.get("targetSystem")),
            "收费候选、服务记录或知晓结果回写 HIS 的请求与回执",
            "请求号：" + textValue(hisWriteback.get("requestNo")) + "；状态：" + textValue(hisWriteback.get("status")) + "；说明：" + textValue(hisWriteback.get("message")),
            "07_HIS回写回执.json",
            hisWriteback.isEmpty() ? "pending_or_missing" : "recorded"
        ));
        return out;
    }

    private List<Map<String, Object>> evidenceSourcesFromFinding(Map<String, Object> finding) {
        Object raw = finding.get("evidenceSources");
        List<Map<String, Object>> sources = raw instanceof List<?> list
            ? list.stream().filter(Map.class::isInstance).map(this::castMap).toList()
            : parseEvidenceSources(String.valueOf(finding.getOrDefault("evidence", "[]")));
        List<Map<String, Object>> out = new ArrayList<>();
        for (Map<String, Object> source : sources) {
            String sourceType = textValue(source.get("source_type"));
            String docTitle = textValue(source.get("doc_title"));
            String quote = textValue(firstNonNull(source.get("quote_text"), source.get("quote")));
            if ("—".equals(quote)) continue;
            String basisType = classifyBasisType(sourceType, docTitle);
            Map<String, Object> row = evidenceBasisRow(
                basisType,
                basisTypeLabel(basisType),
                firstNonBlank(textValue(source.get("sourceName")), docTitle, textValue(source.get("doc_id")), "PPI-Single 证据召回"),
                firstNonBlank(textValue(source.get("section")), textValue(source.get("title")), "来自 PPI-Single 证据召回"),
                quote,
                "03_AI点评结果.json",
                "recorded"
            );
            putIfNotBlank(row, "docTitle", docTitle);
            putIfNotBlank(row, "docVersion", textValue(source.get("doc_version")));
            putIfNotBlank(row, "section", textValue(source.get("section")));
            putIfNotBlank(row, "pageNo", textValue(source.get("page_no")));
            putIfNotBlank(row, "paragraphId", textValue(source.get("paragraph_id")));
            putIfNotBlank(row, "sourceChunkId", textValue(source.get("source_chunk_id")));
            putIfNotBlank(row, "quoteHash", textValue(source.get("quote_hash")));
            putIfNotBlank(row, "retrievalScore", textValue(source.get("retrieval_score")));
            out.add(row);
        }
        return out;
    }

    private void putIfNotBlank(Map<String, Object> row, String key, String value) {
        if (value != null && !value.isBlank() && !"—".equals(value)) row.put(key, value);
    }

    private Map<String, Object> evidenceBasisRow(String basisType, String category, String sourceName,
                                                  String title, String quote, String file, String status) {
        Map<String, Object> row = new LinkedHashMap<>();
        row.put("basisType", basisType);
        row.put("category", category);
        row.put("sourceName", sourceName);
        row.put("title", title);
        row.put("quote", quote);
        row.put("file", file);
        row.put("status", status);
        return row;
    }

    private String classifyBasisType(String sourceType, String docTitle) {
        String text = (sourceType + " " + docTitle).toLowerCase();
        if (text.contains("table_cell") || text.contains("患者") || text.contains("医嘱")) return "patient_snapshot";
        if (text.contains("说明书") || text.contains("label") || text.contains("package")) return "drug_label";
        if (text.contains("指南") || text.contains("共识") || text.contains("guideline")) return "guideline";
        if (text.contains("pmid") || text.contains("pubmed") || text.contains("文献") || text.contains("doi")) return "literature";
        if (text.contains("ppi") || text.contains("规则") || text.contains("kb")) return "rule_kb";
        return "other";
    }

    private String basisTypeLabel(String basisType) {
        return switch (basisType) {
            case "patient_snapshot" -> "本患者资料";
            case "drug_label" -> "药品说明书";
            case "guideline" -> "指南/共识";
            case "literature" -> "文献证据";
            case "rule_kb" -> "PPI 规则依据";
            case "fee_policy" -> "收费政策依据";
            case "service_record", "doctor_adoption", "his_writeback" -> "登记证据";
            default -> "其他依据";
        };
    }

    private Map<String, Object> buildSummaryReportJson(Map<String, Object> bundle) {
        Map<String, Object> context = castMap(bundle.get("clinicalContext"));
        Map<String, Object> patient = castMap(context.get("patient"));
        Map<String, Object> medication = castMap(context.get("medication"));
        Map<String, Object> service = castMap(bundle.get("serviceRecord"));
        Map<String, Object> fee = castMap(bundle.get("feeCandidate"));
        Map<String, Object> his = castMap(bundle.get("hisWriteback"));
        List<Map<String, Object>> basis = bundle.get("evidenceBasis") instanceof List<?> basisList
            ? basisList.stream().filter(Map.class::isInstance).map(x -> castMap(x)).toList()
            : List.of();
        List<Map<String, Object>> signatures = bundle.get("signatureRecords") instanceof List<?> signList
            ? signList.stream().filter(Map.class::isInstance).map(x -> castMap(x)).toList()
            : List.of();
        List<Map<String, Object>> findings = bundle.get("ppiFindings") instanceof List<?> list
            ? list.stream().filter(Map.class::isInstance).map(x -> castMap(x)).toList()
            : List.of();
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("title", "PPI 合理用药药学服务医保检查总结报告");
        out.put("patientSummary", maskPatient(patient) + "，科室/床位：" + textValue(context.get("department")) + "/" + textValue(context.get("bedNo")));
        out.put("triggerSummary", "HIS 新开或在用 PPI 医嘱触发："
            + textValue(medication.get("drugName")) + " "
            + textValue(medication.get("dosage")) + textValue(medication.get("dosageUnit")) + " "
            + textValue(medication.get("route")) + " " + textValue(medication.get("frequency")));
        out.put("aiConclusion", findings.isEmpty() ? "未记录结构化风险点。" : firstText(findings, "detail", "PPI-Single 已完成点评。"));
        out.put("riskSummary", findings.stream().map(f -> Map.of(
            "level", textValue(firstNonNull(f.get("level"), f.get("severity"))),
            "title", textValue(f.get("title")),
            "detail", textValue(f.get("detail")),
            "recommendation", textValue(f.get("recommendation"))
        )).toList());
        out.put("pharmacistDecision", textValue(service.get("pharmacistConclusion")));
        out.put("evidenceBasis", basis.stream().map(b -> {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("basisType", textValue(b.get("basisType")));
            row.put("category", textValue(b.get("category")));
            row.put("sourceName", textValue(b.get("sourceName")));
            row.put("title", textValue(b.get("title")));
            row.put("quote", textValue(b.get("quote")));
            row.put("status", textValue(b.get("status")));
            putIfNotBlank(row, "docTitle", textValue(b.get("docTitle")));
            putIfNotBlank(row, "docVersion", textValue(b.get("docVersion")));
            putIfNotBlank(row, "section", textValue(b.get("section")));
            putIfNotBlank(row, "pageNo", textValue(b.get("pageNo")));
            putIfNotBlank(row, "paragraphId", textValue(b.get("paragraphId")));
            putIfNotBlank(row, "sourceChunkId", textValue(b.get("sourceChunkId")));
            putIfNotBlank(row, "quoteHash", textValue(b.get("quoteHash")));
            putIfNotBlank(row, "retrievalScore", textValue(b.get("retrievalScore")));
            return row;
        }).toList());
        out.put("signatureRecords", signatures.stream().map(s -> Map.of(
            "role", textValue(s.get("role")),
            "signer", textValue(s.get("signer")),
            "action", textValue(s.get("action")),
            "signedAt", textValue(s.get("signedAt")),
            "signatureHash", textValue(s.get("signatureHash")),
            "status", textValue(s.get("status"))
        )).toList());
        out.put("serviceRecordSummary", "服务记录号 " + textValue(service.get("serviceRecordNo"))
            + "，签署药师 " + textValue(service.get("pharmacistName"))
            + "，签署时间 " + textValue(service.get("signedAt")));
        out.put("feeEvidence", "收费候选 " + textValue(fee.get("candidateNo"))
            + "；政策区域 " + textValue(fee.get("policyRegion"))
            + "；政策依据 " + textValue(fee.get("policyDocument"))
            + "；金额口径 " + textValue(fee.get("amountText")));
        out.put("hisTrace", "目标系统 " + textValue(his.get("targetSystem"))
            + "，请求号 " + textValue(his.get("requestNo"))
            + "，状态 " + textValue(his.get("status"))
            + "，时间 " + textValue(his.get("acceptedAt")));
        out.put("auditConclusion", "本次服务已固化 Skill 输入输出、患者资料快照、药师确认、服务记录、收费候选、HIS 回写与审计日志。");
        return out;
    }

    private String maskPatient(Map<String, Object> patient) {
        String name = textValue(patient.get("name"));
        String maskedName = name.length() <= 1 ? name : name.charAt(0) + "某";
        return maskedName + "（MRN：" + textValue(patient.get("id")) + "，" + textValue(patient.get("gender")) + "，" + textValue(patient.get("age")) + "岁）";
    }

    private String formatReportTime(Object value) {
        String raw = textValue(value);
        if (raw.isBlank() || "—".equals(raw)) {
            return currentReportDate();
        }
        try {
            return OffsetDateTime.parse(raw).atZoneSameInstant(REPORT_ZONE).format(REPORT_DATETIME);
        } catch (Exception ignored) {
            return raw;
        }
    }

    private String currentReportDate() {
        return java.time.LocalDate.now(REPORT_ZONE).format(REPORT_DATE);
    }

    private List<ReportLine> buildDirectoryReportLines(Map<String, Object> bundle) {
        List<ReportLine> lines = new ArrayList<>();
        lines.add(ReportLine.title("医保检查证据包目录与校验说明"));
        lines.add(ReportLine.subtitle("证据包编号：" + textValue(bundle.get("bundleNo"))));
        lines.add(ReportLine.subtitle("生成时间：" + formatReportTime(bundle.get("generatedAt"))));
        lines.add(ReportLine.h1("一、证据包用途"));
        lines.add(ReportLine.body("本证据包用于证明一次 PPI 合理用药药学服务从 HIS 医嘱触发、AI 点评、药师确认、服务记录、收费候选、HIS 回写到证据归档的全过程。"));
        lines.add(ReportLine.h1("二、文件目录"));
        lines.add(ReportLine.body("00_证据包目录与校验说明.pdf：证据包用途、目录和校验方法。"));
        lines.add(ReportLine.body("01_医保检查总结报告.docx / .pdf：面向医保检查和医院管理人员的正式报告。"));
        lines.add(ReportLine.body("02_药学服务记录.pdf：药师签署后的正式服务记录。"));
        lines.add(ReportLine.body("03 至 08 号 JSON：AI 点评、患者快照、药师确认、收费候选、HIS 回写和审计日志原始数据。"));
        lines.add(ReportLine.body("09_签名与登记证据.json：医嘱开立医生、药师、医生采纳、HIS 回执和证据包冻结登记。"));
        lines.add(ReportLine.body("10_依据来源清单.json：患者资料、PPI 规则、说明书、指南/文献、收费政策和登记证据来源。"));
        lines.add(ReportLine.body("manifest.json：记录每个文件的 SHA-256 和证据包总哈希。"));
        lines.add(ReportLine.h1("三、校验方法"));
        lines.add(ReportLine.body("对 ZIP 内每个文件计算 SHA-256，与 manifest.json 中 files[].sha256 比对；再按文件名与哈希拼接规则计算 packageHash，用于校验证据包未被篡改。"));
        lines.add(ReportLine.h1("四、重要声明"));
        lines.add(ReportLine.body("本证据包是药学服务留痕和医保检查辅助材料，实际收费以医院 HIS/医保结算规则、物价编码和当地政策审核结果为准。"));
        return lines;
    }

    private List<ReportLine> buildSummaryReportLines(Map<String, Object> summary, Map<String, Object> bundle) {
        List<ReportLine> lines = new ArrayList<>();
        lines.add(ReportLine.title(textValue(summary.get("title"))));
        lines.add(ReportLine.subtitle("证据包编号：" + textValue(bundle.get("bundleNo"))));
        lines.add(ReportLine.subtitle("生成时间：" + formatReportTime(bundle.get("generatedAt"))));
        lines.add(ReportLine.h1("一、患者基本信息脱敏摘要"));
        lines.add(ReportLine.body(textValue(summary.get("patientSummary"))));
        lines.add(ReportLine.h1("二、触发原因"));
        lines.add(ReportLine.body(textValue(summary.get("triggerSummary"))));
        lines.add(ReportLine.h1("三、AI 点评结论"));
        lines.add(ReportLine.body(textValue(summary.get("aiConclusion"))));
        lines.add(ReportLine.h1("四、风险点明细"));
        Object risk = summary.get("riskSummary");
        if (risk instanceof List<?> list && !list.isEmpty()) {
            int i = 1;
            for (Object item : list) {
                Map<String, Object> r = castMap(item);
                lines.add(ReportLine.body((i++) + ". " + textValue(r.get("title")) + "（等级：" + textValue(r.get("level")) + "）。" + textValue(r.get("detail")) + " 建议：" + textValue(r.get("recommendation"))));
            }
        } else {
            lines.add(ReportLine.body("未记录结构化风险点。"));
        }
        lines.add(ReportLine.h1("五、药师确认意见"));
        lines.add(ReportLine.body(textValue(summary.get("pharmacistDecision"))));
        lines.add(ReportLine.h1("六、依据来源与登记证据"));
        Object basis = summary.get("evidenceBasis");
        if (basis instanceof List<?> basisList && !basisList.isEmpty()) {
            int i = 1;
            for (Object item : basisList) {
                Map<String, Object> b = castMap(item);
                String citation = evidenceCitation(b);
                lines.add(ReportLine.body((i++) + ". " + textValue(b.get("category")) + "：" + textValue(b.get("sourceName"))
                    + "；引用位置：" + citation
                    + "。摘录/说明：" + textValue(b.get("quote"))
                    + "（状态：" + textValue(b.get("status")) + "）。"));
            }
        } else {
            lines.add(ReportLine.body("尚未登记结构化依据来源。"));
        }
        lines.add(ReportLine.h1("七、签名与处理登记"));
        Object signatures = summary.get("signatureRecords");
        if (signatures instanceof List<?> signList && !signList.isEmpty()) {
            int i = 1;
            for (Object item : signList) {
                Map<String, Object> s = castMap(item);
                lines.add(ReportLine.body((i++) + ". " + textValue(s.get("role")) + "：" + textValue(s.get("signer")) + "；动作：" + textValue(s.get("action")) + "；时间：" + textValue(s.get("signedAt")) + "；签名哈希：" + textValue(s.get("signatureHash")) + "。"));
            }
        } else {
            lines.add(ReportLine.body("尚未登记签名信息。"));
        }
        lines.add(ReportLine.h1("八、服务记录与收费候选"));
        lines.add(ReportLine.body(textValue(summary.get("serviceRecordSummary"))));
        lines.add(ReportLine.body(textValue(summary.get("feeEvidence"))));
        lines.add(ReportLine.h1("九、HIS 回写结果"));
        lines.add(ReportLine.body(textValue(summary.get("hisTrace"))));
        lines.add(ReportLine.h1("十、证据链哈希与审计结论"));
        lines.add(ReportLine.body(textValue(summary.get("auditConclusion"))));
        lines.add(ReportLine.hash("证据链哈希：" + textValue(bundle.get("evidenceHash"))));
        lines.add(ReportLine.signature("南充市中心医院"));
        lines.add(ReportLine.signature(currentReportDate()));
        return lines;
    }

    private String evidenceCitation(Map<String, Object> row) {
        List<String> parts = new ArrayList<>();
        String section = textValue(row.get("section"));
        String title = textValue(row.get("title"));
        String pageNo = textValue(row.get("pageNo"));
        String paragraphId = textValue(row.get("paragraphId"));
        String sourceChunkId = textValue(row.get("sourceChunkId"));
        String retrievalScore = textValue(row.get("retrievalScore"));
        String quoteHash = textValue(row.get("quoteHash"));
        if (!"—".equals(section)) parts.add("章节：" + section);
        else if (!"—".equals(title)) parts.add("条目：" + title);
        if (!"—".equals(pageNo)) parts.add("页码：第 " + pageNo + " 页");
        if (!"—".equals(paragraphId)) parts.add("段落：" + paragraphId);
        if (!"—".equals(sourceChunkId)) parts.add("知识块：" + sourceChunkId);
        if (!"—".equals(retrievalScore)) parts.add("匹配度：" + retrievalScore);
        if (!"—".equals(quoteHash)) parts.add("摘录哈希：" + quoteHash);
        return parts.isEmpty() ? title : String.join("；", parts);
    }

    private List<ReportLine> buildServiceRecordLines(Map<String, Object> bundle) {
        Map<String, Object> service = castMap(bundle.get("serviceRecord"));
        Map<String, Object> context = castMap(bundle.get("clinicalContext"));
        Map<String, Object> patient = castMap(context.get("patient"));
        Map<String, Object> medication = castMap(context.get("medication"));
        List<Map<String, Object>> basis = castListMap(bundle.get("evidenceBasis"));
        List<Map<String, Object>> signatures = castListMap(bundle.get("signatureRecords"));
        List<ReportLine> lines = new ArrayList<>();
        lines.add(ReportLine.title("PPI 药学服务记录"));
        lines.add(ReportLine.subtitle("服务记录号：" + textValue(service.get("serviceRecordNo"))));
        lines.add(ReportLine.h1("一、服务对象"));
        lines.add(ReportLine.body("患者：" + maskPatient(patient) + "；科室/床位：" + textValue(context.get("department")) + "/" + textValue(context.get("bedNo")) + "。"));
        lines.add(ReportLine.h1("二、相关医嘱"));
        lines.add(ReportLine.body(textValue(medication.get("drugName")) + " " + textValue(medication.get("dosage")) + textValue(medication.get("dosageUnit")) + " " + textValue(medication.get("route")) + " " + textValue(medication.get("frequency"))));
        lines.add(ReportLine.h1("三、药师结论"));
        lines.add(ReportLine.body(textValue(service.get("pharmacistConclusion"))));
        lines.add(ReportLine.h1("四、药学建议"));
        lines.add(ReportLine.body(textValue(service.get("pharmacistAdvice"))));
        lines.add(ReportLine.h1("五、签署信息"));
        lines.add(ReportLine.body("服务记录号：" + textValue(service.get("serviceRecordNo"))));
        lines.add(ReportLine.body("签署药师：" + textValue(service.get("pharmacistName")) + "；签署时间：" + textValue(service.get("signedAt"))));
        lines.add(ReportLine.hash("签名哈希：" + textValue(service.get("signatureHash"))));
        lines.add(ReportLine.h1("六、依据来源"));
        if (basis.isEmpty()) {
            lines.add(ReportLine.body("本记录尚未绑定结构化依据来源清单。"));
        } else {
            for (Map<String, Object> row : basis.stream().limit(8).toList()) {
                lines.add(ReportLine.body(textValue(row.get("category")) + "：" + textValue(row.get("sourceName")) + "；" + textValue(row.get("title")) + "；状态：" + textValue(row.get("status")) + "。"));
            }
        }
        lines.add(ReportLine.h1("七、签名与登记"));
        if (signatures.isEmpty()) {
            lines.add(ReportLine.body("除药师签署信息外，尚未形成医生采纳或 HIS 回写登记。"));
        } else {
            for (Map<String, Object> row : signatures) {
                lines.add(ReportLine.body(textValue(row.get("role")) + "：" + textValue(row.get("signer")) + "；" + textValue(row.get("action")) + "；时间：" + textValue(row.get("signedAt")) + "。"));
                lines.add(ReportLine.hash("登记哈希：" + textValue(row.get("signatureHash"))));
            }
        }
        lines.add(ReportLine.signature(textValue(service.get("pharmacistName"))));
        return lines;
    }

    private byte[] buildOfficialDocx(Map<String, Object> summary, Map<String, Object> bundle) {
        List<ReportLine> lines = buildSummaryReportLines(summary, bundle);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try (ZipOutputStream zip = new ZipOutputStream(out, StandardCharsets.UTF_8)) {
            addZipText(zip, "[Content_Types].xml", """
                <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
                <Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
                  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
                  <Default Extension="xml" ContentType="application/xml"/>
                  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
                  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
                  <Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>
                  <Override PartName="/word/fontTable.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.fontTable+xml"/>
                  <Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>
                  <Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>
                </Types>
                """);
            addZipText(zip, "_rels/.rels", """
                <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
                <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
                  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
                </Relationships>
                """);
            addZipText(zip, "word/_rels/document.xml.rels", """
                <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
                <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
                  <Relationship Id="rIdHeader1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>
                  <Relationship Id="rIdFooter1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>
                  <Relationship Id="rIdFontTable1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/fontTable" Target="fontTable.xml"/>
                </Relationships>
                """);
            addZipText(zip, "word/styles.xml", docxStyles());
            addZipText(zip, "word/fontTable.xml", docxFontTable());
            addZipText(zip, "word/settings.xml", """
                <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
                <w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
                  <w:defaultTabStop w:val="420"/>
                  <w:compat>
                    <w:useFELayout/>
                    <w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/>
                  </w:compat>
                  <w:themeFontLang w:val="en-US" w:eastAsia="zh-CN"/>
                </w:settings>
                """);
            addZipText(zip, "word/header1.xml", docxHeader());
            addZipText(zip, "word/footer1.xml", docxFooter());
            addZipText(zip, "word/document.xml", docxDocument(lines));
        } catch (Exception e) {
            throw new BusinessException(ErrorCode.SYSTEM, "生成总结报告 DOCX 失败：" + e.getMessage());
        }
        return out.toByteArray();
    }

    private String docxStyles() {
        return """
            <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
            <w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
              <w:docDefaults>
                <w:rPrDefault><w:rPr><w:rFonts w:ascii="仿宋" w:hAnsi="仿宋" w:eastAsia="仿宋" w:cs="仿宋"/></w:rPr></w:rPrDefault>
                <w:pPrDefault/>
              </w:docDefaults>
              <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
                <w:name w:val="Normal"/><w:qFormat/>
                <w:pPr><w:spacing w:before="0" w:after="0" w:line="360" w:lineRule="auto"/><w:jc w:val="both"/></w:pPr>
                <w:rPr><w:rFonts w:ascii="仿宋" w:eastAsia="仿宋" w:hAnsi="仿宋" w:cs="仿宋"/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr>
              </w:style>
              <w:style w:type="paragraph" w:styleId="BodyLeft">
                <w:name w:val="BodyLeft"/>
                <w:pPr><w:spacing w:before="0" w:after="0" w:line="360" w:lineRule="auto"/><w:jc w:val="left"/></w:pPr>
                <w:rPr><w:rFonts w:ascii="仿宋" w:eastAsia="仿宋" w:hAnsi="仿宋" w:cs="仿宋"/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr>
              </w:style>
              <w:style w:type="paragraph" w:styleId="CoverTitle">
                <w:name w:val="CoverTitle"/><w:pPr><w:jc w:val="center"/><w:spacing w:before="360" w:after="220"/></w:pPr>
                <w:rPr><w:rFonts w:ascii="方正小标宋简体" w:hAnsi="方正小标宋简体" w:eastAsia="方正小标宋简体" w:cs="方正小标宋简体"/><w:b/><w:sz w:val="52"/><w:szCs w:val="52"/></w:rPr>
              </w:style>
              <w:style w:type="paragraph" w:styleId="Subtitle">
                <w:name w:val="Subtitle"/><w:pPr><w:jc w:val="center"/><w:spacing w:before="0" w:after="240"/></w:pPr>
                <w:rPr><w:rFonts w:ascii="楷体" w:hAnsi="楷体" w:eastAsia="楷体" w:cs="楷体"/><w:sz w:val="36"/><w:szCs w:val="36"/></w:rPr>
              </w:style>
              <w:style w:type="paragraph" w:styleId="Heading1">
                <w:name w:val="Heading1"/><w:pPr><w:spacing w:before="160" w:after="80"/><w:jc w:val="left"/></w:pPr>
                <w:rPr><w:rFonts w:ascii="黑体" w:hAnsi="黑体" w:eastAsia="黑体" w:cs="黑体"/><w:b/><w:sz w:val="30"/><w:szCs w:val="30"/></w:rPr>
              </w:style>
              <w:style w:type="paragraph" w:styleId="Heading2">
                <w:name w:val="Heading2"/><w:pPr><w:spacing w:before="120" w:after="60"/><w:jc w:val="left"/></w:pPr>
                <w:rPr><w:rFonts w:ascii="楷体" w:hAnsi="楷体" w:eastAsia="楷体" w:cs="楷体"/><w:b/><w:sz w:val="28"/><w:szCs w:val="28"/></w:rPr>
              </w:style>
              <w:style w:type="paragraph" w:styleId="Signature">
                <w:name w:val="Signature"/><w:pPr><w:jc w:val="right"/><w:spacing w:before="80" w:after="0"/></w:pPr>
                <w:rPr><w:rFonts w:ascii="仿宋" w:hAnsi="仿宋" w:eastAsia="仿宋" w:cs="仿宋"/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr>
              </w:style>
            </w:styles>
            """;
    }

    private String docxFontTable() {
        return """
            <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
            <w:fonts xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
              <w:font w:name="仿宋"><w:altName w:val="仿宋-简"/><w:charset w:val="86"/><w:family w:val="auto"/><w:pitch w:val="default"/></w:font>
              <w:font w:name="黑体"><w:altName w:val="汉仪中黑KW"/><w:charset w:val="86"/><w:family w:val="auto"/><w:pitch w:val="default"/></w:font>
              <w:font w:name="楷体"><w:altName w:val="楷体-简"/><w:charset w:val="86"/><w:family w:val="auto"/><w:pitch w:val="default"/></w:font>
              <w:font w:name="宋体"><w:altName w:val="汉仪书宋二KW"/><w:charset w:val="86"/><w:family w:val="auto"/><w:pitch w:val="default"/></w:font>
              <w:font w:name="方正小标宋简体"><w:altName w:val="汉仪书宋二KW"/><w:charset w:val="86"/><w:family w:val="auto"/><w:pitch w:val="default"/></w:font>
            </w:fonts>
            """;
    }

    private String docxHeader() {
        return """
            <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
            <w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
              <w:p><w:pPr><w:jc w:val="center"/><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="000000"/></w:pBdr></w:pPr>
                <w:r><w:rPr><w:rFonts w:ascii="仿宋" w:hAnsi="仿宋" w:eastAsia="仿宋" w:cs="仿宋"/><w:sz w:val="18"/><w:szCs w:val="18"/></w:rPr><w:t>PPI 合理用药药学服务医保检查总结报告</w:t></w:r>
              </w:p>
            </w:hdr>
            """;
    }

    private String docxFooter() {
        return """
            <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
            <w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
              <w:p><w:pPr><w:jc w:val="center"/></w:pPr>
                <w:r><w:rPr><w:rFonts w:ascii="宋体" w:hAnsi="宋体" w:eastAsia="宋体" w:cs="宋体"/><w:sz w:val="21"/><w:szCs w:val="21"/></w:rPr><w:t>— </w:t></w:r>
                <w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>
                <w:r><w:rPr><w:rFonts w:ascii="宋体" w:hAnsi="宋体" w:eastAsia="宋体" w:cs="宋体"/><w:sz w:val="21"/><w:szCs w:val="21"/></w:rPr><w:t> —</w:t></w:r>
              </w:p>
            </w:ftr>
            """;
    }

    private String docxDocument(List<ReportLine> lines) {
        StringBuilder cover = new StringBuilder();
        StringBuilder body = new StringBuilder();
        boolean inBody = false;
        for (ReportLine line : lines) {
            if (!inBody && "h1".equals(line.kind)) {
                inBody = true;
            }
            if (!inBody && "title".equals(line.kind)) {
                cover.append(docxPara(line.text, "CoverTitle", false));
            } else if (!inBody && "subtitle".equals(line.kind)) {
                cover.append(docxPara(line.text, "Subtitle", false));
            } else if ("subtitle".equals(line.kind)) {
                body.append(docxPara(line.text, "Subtitle", false));
            } else if ("h1".equals(line.kind)) {
                body.append(docxPara(line.text, "Heading1", false));
            } else if ("signature".equals(line.kind)) {
                body.append(docxPara(line.text, "Signature", false));
            } else if ("hash".equals(line.kind)) {
                body.append(docxPara(line.text, "BodyLeft", false));
            } else {
                body.append(docxPara(line.text, "Normal", true));
            }
        }
        if (cover.length() == 0) {
            cover.append(docxPara("PPI 合理用药药学服务医保检查总结报告", "CoverTitle", false));
        }
        return """
            <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
            <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
              <w:body>
            """ + cover + """
                <w:p>
                  <w:pPr>
                    <w:sectPr>
                      <w:type w:val="nextPage"/>
                      <w:pgSz w:w="11906" w:h="16838"/>
                      <w:pgMar w:top="1474" w:right="1191" w:bottom="1474" w:left="1191" w:header="567" w:footer="567" w:gutter="0"/>
                    </w:sectPr>
                  </w:pPr>
                </w:p>
            """ + body + """
                <w:sectPr>
                  <w:headerReference w:type="default" r:id="rIdHeader1"/>
                  <w:footerReference w:type="default" r:id="rIdFooter1"/>
                  <w:pgSz w:w="11906" w:h="16838"/>
                  <w:pgMar w:top="1474" w:right="1191" w:bottom="1474" w:left="1191" w:header="567" w:footer="567" w:gutter="0"/>
                  <w:pgNumType w:start="1"/>
                </w:sectPr>
              </w:body>
            </w:document>
            """;
    }

    private String docxPara(String text, String style, boolean indent) {
        String firstLine = indent ? "<w:ind w:firstLine=\"480\"/>" : "";
        String align = switch (style) {
            case "CoverTitle", "Subtitle" -> "<w:jc w:val=\"center\"/>";
            case "Signature" -> "<w:jc w:val=\"right\"/>";
            case "Heading1", "Heading2", "BodyLeft" -> "<w:jc w:val=\"left\"/>";
            default -> "<w:jc w:val=\"both\"/>";
        };
        String runProps = switch (style) {
            case "CoverTitle" -> "<w:rPr><w:rFonts w:ascii=\"方正小标宋简体\" w:hAnsi=\"方正小标宋简体\" w:eastAsia=\"方正小标宋简体\" w:cs=\"方正小标宋简体\"/><w:b/><w:sz w:val=\"52\"/><w:szCs w:val=\"52\"/></w:rPr>";
            case "Subtitle" -> "<w:rPr><w:rFonts w:ascii=\"楷体\" w:hAnsi=\"楷体\" w:eastAsia=\"楷体\" w:cs=\"楷体\"/><w:sz w:val=\"36\"/><w:szCs w:val=\"36\"/></w:rPr>";
            case "Heading1" -> "<w:rPr><w:rFonts w:ascii=\"黑体\" w:hAnsi=\"黑体\" w:eastAsia=\"黑体\" w:cs=\"黑体\"/><w:b/><w:sz w:val=\"30\"/><w:szCs w:val=\"30\"/></w:rPr>";
            case "Heading2" -> "<w:rPr><w:rFonts w:ascii=\"楷体\" w:hAnsi=\"楷体\" w:eastAsia=\"楷体\" w:cs=\"楷体\"/><w:b/><w:sz w:val=\"28\"/><w:szCs w:val=\"28\"/></w:rPr>";
            case "Signature" -> "<w:rPr><w:rFonts w:ascii=\"仿宋\" w:hAnsi=\"仿宋\" w:eastAsia=\"仿宋\" w:cs=\"仿宋\"/><w:sz w:val=\"24\"/><w:szCs w:val=\"24\"/></w:rPr>";
            case "BodyLeft" -> "<w:rPr><w:rFonts w:ascii=\"仿宋\" w:hAnsi=\"仿宋\" w:eastAsia=\"仿宋\" w:cs=\"仿宋\"/><w:sz w:val=\"24\"/><w:szCs w:val=\"24\"/></w:rPr>";
            default -> "<w:rPr><w:rFonts w:ascii=\"仿宋\" w:hAnsi=\"仿宋\" w:eastAsia=\"仿宋\" w:cs=\"仿宋\"/><w:sz w:val=\"24\"/><w:szCs w:val=\"24\"/></w:rPr>";
        };
        return "<w:p><w:pPr><w:pStyle w:val=\"" + style + "\"/>" + align + firstLine + "</w:pPr><w:r>" + runProps + "<w:t xml:space=\"preserve\">"
            + xml(text) + "</w:t></w:r></w:p>";
    }

    private byte[] buildOfficialPdf(String title, List<ReportLine> lines) {
        List<String> pages = new ArrayList<>();
        StringBuilder cover = new StringBuilder();
        List<ReportLine> bodyLines = new ArrayList<>();
        boolean inBody = false;
        for (ReportLine line : lines) {
            if (!inBody && "h1".equals(line.kind)) {
                inBody = true;
            }
            if (inBody) bodyLines.add(line);
        }
        int coverTitleY = 612;
        for (String text : wrapText(title, 15)) {
            cover.append(pdfTextCentered(text, 26, coverTitleY));
            coverTitleY -= 38;
        }
        int coverY = coverTitleY - 18;
        for (ReportLine line : lines) {
            if ("subtitle".equals(line.kind)) {
                for (String text : wrapText(line.text, 20)) {
                    cover.append(pdfTextCentered(text, 18, coverY));
                    coverY -= 30;
                }
            }
            if ("h1".equals(line.kind)) break;
        }
        pages.add(cover.toString());

        StringBuilder page = new StringBuilder();
        int pageNo = 1;
        int y = 748;
        for (ReportLine line : bodyLines) {
            int size = switch (line.kind) {
                case "h1" -> 15;
                case "signature" -> 12;
                default -> 12;
            };
            int leading = "h1".equals(line.kind) ? 26 : 18;
            if ("h1".equals(line.kind)) {
                y -= 10;
            }
            List<String> wrappedLines = wrapText(line.text, "h1".equals(line.kind) ? 24 : 35);
            for (int i = 0; i < wrappedLines.size(); i++) {
                if (y < 86) {
                    pages.add(pdfBodyPage(page.toString(), title, pageNo++));
                    page = new StringBuilder();
                    y = 748;
                }
                String text = wrappedLines.get(i);
                if ("body".equals(line.kind) && i == 0) text = "　　" + text;
                int x = "signature".equals(line.kind) ? 390 : 60;
                page.append("BT /F1 ").append(size).append(" Tf ").append(x).append(' ').append(y).append(" Td ")
                    .append(pdfHex(text)).append(" Tj ET\n");
                y -= leading;
            }
            if ("h1".equals(line.kind)) y -= 4;
        }
        if (page.length() > 0) pages.add(pdfBodyPage(page.toString(), title, pageNo));
        return pdf(pages);
    }

    private String pdfTextCentered(String text, int size, int y) {
        int approxWidth = Math.round(textValue(text).length() * size * 0.82f);
        int x = Math.max(60, (595 - approxWidth) / 2);
        return "BT /F1 " + size + " Tf " + x + " " + y + " Td " + pdfHex(text) + " Tj ET\n";
    }

    private String pdfBodyPage(String body, String title, int pageNo) {
        return new StringBuilder()
            .append(pdfTextCentered(title, 9, 812))
            .append("0.4 w 60 798 m 535 798 l S\n")
            .append(body)
            .append(pdfTextCentered("— " + pageNo + " —", 10.5f, 36))
            .toString();
    }

    private String pdfTextCentered(String text, float size, int y) {
        int approxWidth = Math.round(textValue(text).length() * size * 0.82f);
        int x = Math.max(60, (595 - approxWidth) / 2);
        return "BT /F1 " + size + " Tf " + x + " " + y + " Td " + pdfHex(text) + " Tj ET\n";
    }

    private byte[] pdf(List<String> pageStreams) {
        List<String> objects = new ArrayList<>();
        objects.add("<< /Type /Catalog /Pages 2 0 R >>");
        objects.add("");
        objects.add("<< /Type /Font /Subtype /Type0 /BaseFont /STSong-Light /Encoding /UniGB-UCS2-H /DescendantFonts [4 0 R] >>");
        objects.add("<< /Type /Font /Subtype /CIDFontType0 /BaseFont /STSong-Light /CIDSystemInfo << /Registry (Adobe) /Ordering (GB1) /Supplement 2 >> /DW 1000 >>");
        List<Integer> pageIds = new ArrayList<>();
        for (String stream : pageStreams) {
            int contentId = objects.size() + 1;
            objects.add("<< /Length " + stream.getBytes(StandardCharsets.US_ASCII).length + " >>\nstream\n" + stream + "endstream");
            int pageId = objects.size() + 1;
            pageIds.add(pageId);
            objects.add("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents " + contentId + " 0 R >>");
        }
        String kids = pageIds.stream().map(id -> id + " 0 R").reduce("", (a, b) -> a.isEmpty() ? b : a + " " + b);
        objects.set(1, "<< /Type /Pages /Kids [" + kids + "] /Count " + pageIds.size() + " >>");
        StringBuilder pdf = new StringBuilder("%PDF-1.4\n%\u00E2\u00E3\u00CF\u00D3\n");
        List<Integer> offsets = new ArrayList<>();
        for (int i = 0; i < objects.size(); i++) {
            offsets.add(pdf.toString().getBytes(StandardCharsets.ISO_8859_1).length);
            pdf.append(i + 1).append(" 0 obj\n").append(objects.get(i)).append("\nendobj\n");
        }
        int xref = pdf.toString().getBytes(StandardCharsets.ISO_8859_1).length;
        pdf.append("xref\n0 ").append(objects.size() + 1).append("\n0000000000 65535 f \n");
        for (Integer off : offsets) pdf.append(String.format("%010d 00000 n \n", off));
        pdf.append("trailer << /Size ").append(objects.size() + 1).append(" /Root 1 0 R >>\nstartxref\n").append(xref).append("\n%%EOF");
        return pdf.toString().getBytes(StandardCharsets.ISO_8859_1);
    }

    private List<String> wrapText(String text, int maxChars) {
        String raw = textValue(text).replace('\n', ' ').trim();
        List<String> out = new ArrayList<>();
        for (int i = 0; i < raw.length(); i += maxChars) {
            out.add(raw.substring(i, Math.min(raw.length(), i + maxChars)));
        }
        return out.isEmpty() ? List.of("—") : out;
    }

    private String pdfHex(String text) {
        byte[] bytes = textValue(text).getBytes(java.nio.charset.StandardCharsets.UTF_16BE);
        StringBuilder sb = new StringBuilder("<");
        for (byte b : bytes) sb.append(String.format("%02X", b));
        return sb.append(">").toString();
    }

    private String xml(String value) {
        return textValue(value)
            .replace("&", "&amp;")
            .replace("<", "&lt;")
            .replace(">", "&gt;")
            .replace("\"", "&quot;");
    }

    private record ReportLine(String kind, String text) {
        static ReportLine title(String text) { return new ReportLine("title", text); }
        static ReportLine subtitle(String text) { return new ReportLine("subtitle", text); }
        static ReportLine h1(String text) { return new ReportLine("h1", text); }
        static ReportLine body(String text) { return new ReportLine("body", text); }
        static ReportLine hash(String text) { return new ReportLine("hash", text); }
        static ReportLine signature(String text) { return new ReportLine("signature", text); }
    }

    private String prettyJson(Object value) {
        try {
            return json.writerWithDefaultPrettyPrinter().writeValueAsString(value == null ? Map.of() : value);
        } catch (Exception e) {
            return toJson(value);
        }
    }

    private String buildEvidenceReport(Map<String, Object> bundle) {
        Map<String, Object> review = castMap(bundle.get("review"));
        Map<String, Object> context = castMap(bundle.get("clinicalContext"));
        Map<String, Object> patient = castMap(context.get("patient"));
        Map<String, Object> medication = castMap(context.get("medication"));
        Map<String, Object> service = castMap(bundle.get("serviceRecord"));
        Map<String, Object> fee = castMap(bundle.get("feeCandidate"));
        Map<String, Object> his = castMap(bundle.get("hisWriteback"));
        List<Map<String, Object>> findings = bundle.get("ppiFindings") instanceof List<?> list
            ? list.stream().filter(Map.class::isInstance).map(x -> castMap(x)).toList()
            : List.of();

        StringBuilder sb = new StringBuilder();
        sb.append("PPI 药学服务闭环总结报告\n");
        sb.append("医院：南充市中心医院\n");
        sb.append("证据包号：").append(textValue(bundle.get("bundleNo"))).append('\n');
        sb.append("生成时间：").append(textValue(bundle.get("generatedAt"))).append('\n');
        sb.append("证据哈希：").append(textValue(bundle.get("evidenceHash"))).append("\n\n");

        sb.append("一、患者与医嘱\n");
        sb.append("患者：").append(textValue(patient.get("name"))).append("（").append(textValue(patient.get("id"))).append("）\n");
        sb.append("科室/床位：").append(textValue(context.get("department"))).append(" / ").append(textValue(context.get("bedNo"))).append('\n');
        sb.append("诊断：").append(textValue(context.get("diagnoses"))).append('\n');
        sb.append("PPI 医嘱：").append(textValue(medication.get("drugName"))).append(' ')
            .append(textValue(medication.get("dosage"))).append(textValue(medication.get("dosageUnit"))).append(' ')
            .append(textValue(medication.get("route"))).append(' ')
            .append(textValue(medication.get("frequency"))).append("\n\n");

        sb.append("二、AI 点评结果\n");
        if (findings.isEmpty()) {
            sb.append("未记录结构化风险点。\n");
        } else {
            for (int i = 0; i < findings.size(); i++) {
                Map<String, Object> finding = findings.get(i);
                sb.append(i + 1).append(". ")
                    .append(textValue(finding.get("title"))).append("（等级：")
                    .append(textValue(firstNonNull(finding.get("level"), finding.get("severity")))).append("）\n");
                sb.append("   说明：").append(textValue(finding.get("detail"))).append('\n');
                sb.append("   建议：").append(textValue(finding.get("recommendation"))).append('\n');
            }
        }
        sb.append('\n');

        sb.append("三、药师确认与服务记录\n");
        sb.append("药师结论：").append(textValue(service.get("pharmacistConclusion"))).append('\n');
        sb.append("药师建议：").append(textValue(service.get("pharmacistAdvice"))).append('\n');
        sb.append("服务记录号：").append(textValue(service.get("serviceRecordNo"))).append('\n');
        sb.append("签署药师：").append(textValue(service.get("pharmacistName"))).append('\n');
        sb.append("签署时间：").append(textValue(service.get("signedAt"))).append("\n\n");

        sb.append("四、收费候选与 HIS 回写\n");
        sb.append("收费候选号：").append(textValue(fee.get("candidateNo"))).append('\n');
        sb.append("收费项目：").append(textValue(fee.get("serviceItemName"))).append('\n');
        sb.append("金额口径：").append(textValue(fee.get("amountText"))).append('\n');
        sb.append("HIS 状态：").append(textValue(his.get("status"))).append('\n');
        sb.append("HIS 回执：").append(textValue(his.get("message"))).append("\n\n");

        sb.append("五、审计说明\n");
        sb.append(textValue(bundle.get("auditStatement"))).append('\n');
        sb.append("本 ZIP 同时包含患者资料快照、Skill 输入输出、风险点、药师服务记录、收费候选、HIS 回执和证据哈希，可用于医保抽查和院内追溯。\n");
        return sb.toString();
    }

    private Object firstNonNull(Object first, Object second) {
        return first == null || String.valueOf(first).isBlank() ? second : first;
    }

    private String textValue(Object value) {
        if (value == null) return "—";
        if (value instanceof String s) return s.isBlank() ? "—" : s;
        return String.valueOf(value);
    }

    private PrescriptionReview requireReview(Long reviewId) {
        PrescriptionReview review = reviewMapper.selectById(reviewId);
        if (review == null || review.getDeletedAt() != null) throw new BusinessException(ErrorCode.NOT_FOUND);
        return review;
    }

    private Skill activePpiSkill() {
        Skill skill = skillMapper.selectOne(new QueryWrapper<Skill>()
            .eq("code", PPI_SKILL_CODE)
            .eq("status", "active")
            .isNull("deleted_at")
            .last("LIMIT 1"));
        if (skill == null) throw new BusinessException(ErrorCode.NOT_FOUND, "PPI-Single Skill 未启用");
        return skill;
    }

    private Long activePpiSkillIdOrNull() {
        try {
            Skill skill = activePpiSkill();
            return skill.getId();
        } catch (Exception e) {
            return null;
        }
    }

    private Map<String, Object> ensureWorkflow(Long reviewId, Long skillId) {
        List<Map<String, Object>> rows = jdbc.queryForList("""
            SELECT id, review_id AS "reviewId", skill_id AS "skillId",
                   skill_invocation_id AS "skillInvocationId", external_run_id AS "externalRunId",
                   workflow_status AS "workflowStatus", input_json::text AS "inputJson",
                   output_json::text AS "outputJson", ppi_findings_json::text AS "ppiFindingsJson",
                   service_record_json::text AS "serviceRecordJson",
                   fee_candidate_json::text AS "feeCandidateJson",
                   his_writeback_json::text AS "hisWritebackJson",
                   evidence_bundle_json::text AS "evidenceBundleJson",
                   evidence_hash AS "evidenceHash",
                   service_record_signed_at AS "serviceRecordSignedAt",
                   fee_candidate_created_at AS "feeCandidateCreatedAt",
                   his_pushed_at AS "hisPushedAt",
                   created_at AS "createdAt", updated_at AS "updatedAt"
              FROM ppi_review_workflow
             WHERE review_id = ? AND deleted_at IS NULL
             LIMIT 1
            """, reviewId);
        if (rows.isEmpty()) {
            jdbc.update("""
                INSERT INTO ppi_review_workflow (id, review_id, skill_id, workflow_status, created_at, updated_at)
                VALUES (?, ?, ?, 'triggered', now(), now())
                ON CONFLICT (review_id) DO NOTHING
                """, idGen.nextId(), reviewId, skillId);
            return ensureWorkflow(reviewId, skillId);
        }
        return rows.get(0);
    }

    private void updateWorkflow(Long reviewId, String status, Map<String, Object> fields) {
        ensureWorkflow(reviewId, asLong(fields.get("skill_id")));
        List<Object> args = new ArrayList<>();
        StringBuilder sql = new StringBuilder("UPDATE ppi_review_workflow SET workflow_status = ?, updated_at = now()");
        args.add(status);
        for (Map.Entry<String, Object> e : fields.entrySet()) {
            String column = e.getKey();
            if ("skill_id".equals(column) || "skill_invocation_id".equals(column)) {
                sql.append(", ").append(column).append(" = ?");
                args.add(e.getValue());
            } else if ("external_run_id".equals(column) || "evidence_hash".equals(column)) {
                sql.append(", ").append(column).append(" = ?");
                args.add(e.getValue());
            } else if (column.endsWith("_json")) {
                sql.append(", ").append(column).append(" = CAST(? AS JSONB)");
                args.add(e.getValue());
            } else if (column.endsWith("_at")) {
                sql.append(", ").append(column).append(" = ?");
                args.add(e.getValue());
            }
        }
        sql.append(" WHERE review_id = ?");
        args.add(reviewId);
        jdbc.update(sql.toString(), args.toArray());
    }

    private void mergeReviewExtension(Long reviewId, Map<String, Object> patch) {
        jdbc.update("""
            UPDATE prescription_review
               SET extension_json = COALESCE(extension_json, '{}'::jsonb) || CAST(? AS JSONB),
                   updated_at = now()
             WHERE id = ?
            """, toJson(patch), reviewId);
    }

    private Map<String, Object> buildPpiPayload(PrescriptionReview review) {
        Map<String, Object> context = clinicalContext(review);
        Map<String, Object> medication = castMap(context.get("medication"));
        Map<String, Object> patient = castMap(context.get("patient"));
        Map<String, Object> record = new LinkedHashMap<>();
        record.put("record_id", "review-" + review.getId());
        record.put("prescription_no", medication.get("sourceId"));
        record.put("row_index", 1);
        record.put("visit_type", "住院");
        record.put("department", context.get("department"));
        record.put("doctor_name", medication.get("prescriberName"));
        record.put("patient", patient);
        record.put("diagnosis", context.get("diagnoses"));
        Map<String, Object> drug = new LinkedHashMap<>();
        drug.put("drug_id", String.valueOf(medication.get("id")));
        drug.put("drug_name", blankToDash(medication.get("drugName")));
        drug.put("dose", blankToDash(medication.get("dosage")));
        drug.put("dose_unit", blankToDash(medication.get("dosageUnit")));
        drug.put("frequency", blankToDash(medication.get("frequency")));
        drug.put("route", blankToDash(medication.get("route")));
        drug.put("days", medication.get("durationDays"));
        drug.put("raw_drug", medication);
        record.put("drugs", List.of(drug));
        record.put("raw_record", context);
        Map<String, Object> input = new LinkedHashMap<>();
        input.put("job_id", "ppi-review-" + review.getId());
        input.put("user_id", "hospital-platform-pharmacist-" + currentUserId());
        input.put("profile_codes", List.of("comprehensive"));
        input.put("records", List.of(record));
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("external_skill_id", PPI_SKILL_CODE);
        payload.put("input", input);
        payload.put("options", Map.of(
            "mode", "production",
            "client_reference_id", "ppi-review-" + review.getId()
        ));
        return payload;
    }

    private Map<String, Object> clinicalContext(PrescriptionReview review) {
        Patient p = patientMapper.selectById(review.getPatientId());
        Encounter e = review.getEncounterId() == null ? null : encounterMapper.selectById(review.getEncounterId());
        MedicationRequest m = medicationMapper.selectById(review.getMedicationRequestId());
        if (p == null || m == null) throw new BusinessException(ErrorCode.NOT_FOUND, "患者或医嘱不存在");
        Map<String, Object> detail = reviewMapper.selectReviewDetail(review.getId());
        List<Condition> conditions = conditionMapper.selectList(new QueryWrapper<Condition>()
            .eq("patient_id", p.getId())
            .eq(review.getEncounterId() != null, "encounter_id", review.getEncounterId())
            .isNull("deleted_at")
            .orderByAsc("category"));
        List<String> diagnoses = conditions.stream()
            .map(c -> c.getIcd10Label() == null ? c.getSourceLabel() : c.getIcd10Label())
            .filter(s -> s != null && !s.isBlank())
            .toList();
        if (diagnoses.isEmpty() && e != null && e.getAdmitDiagnosis() != null) diagnoses = List.of(e.getAdmitDiagnosis());
        List<AllergyIntolerance> allergies = allergyMapper.selectList(new QueryWrapper<AllergyIntolerance>()
            .eq("patient_id", p.getId())
            .isNull("deleted_at")
            .orderByDesc("recorded_at"));
        Map<String, Object> patient = new LinkedHashMap<>();
        patient.put("id", p.getMrn());
        patient.put("name", p.getName());
        patient.put("gender", genderLabel(p.getGender()));
        patient.put("age", p.getBirthDate() == null ? "" : Period.between(p.getBirthDate(), java.time.LocalDate.now()).getYears());
        Map<String, Object> med = new LinkedHashMap<>();
        med.put("id", m.getId());
        med.put("sourceId", m.getSourceId() == null ? String.valueOf(m.getId()) : m.getSourceId());
        med.put("drugName", m.getDrugName());
        med.put("dosage", m.getDosage() == null ? "" : m.getDosage().stripTrailingZeros().toPlainString());
        med.put("dosageUnit", m.getDosageUnit());
        med.put("frequency", m.getFrequency());
        med.put("route", m.getRoute());
        med.put("durationDays", m.getDurationDays() == null ? inferDurationDays(m) : m.getDurationDays());
        med.put("startAt", m.getStartAt() == null ? "" : m.getStartAt().toString());
        med.put("endAt", m.getEndAt() == null ? "" : m.getEndAt().toString());
        med.put("status", m.getStatus());
        med.put("prescriberName", m.getPrescriberName());
        med.put("signedAt", m.getStartAt() == null ? "" : m.getStartAt().toString());
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("patient", patient);
        out.put("department", detail == null ? "" : detail.get("deptName"));
        out.put("bedNo", e == null ? "" : e.getBedNo());
        out.put("encounterId", review.getEncounterId());
        out.put("medication", med);
        out.put("diagnoses", diagnoses);
        out.put("allergies", allergies.stream().map(a -> Map.of(
            "substance", blankToDash(a.getSubstanceLabel()),
            "severity", blankToDash(a.getSeverity()),
            "reaction", blankToDash(a.getReaction())
        )).toList());
        return out;
    }

    private String buildLocalPpiSkillOutput(PrescriptionReview review, SkillInvoker.InvokeResult externalResult) {
        try {
            Map<String, Object> context = clinicalContext(review);
            Map<String, Object> patient = castMap(context.get("patient"));
            Map<String, Object> medication = castMap(context.get("medication"));
            List<String> diagnoses = castStringList(context.get("diagnoses"));
            List<Map<String, Object>> allergies = castListMap(context.get("allergies"));
            String drug = blankToDash(medication.get("drugName"));
            String diagnosisText = diagnoses.isEmpty() ? "未记录明确诊断" : String.join("、", diagnoses);
            String indicationText = "GERD/反流性食管炎、消化性溃疡、Hp 根除、上消化道出血、应激性溃疡预防";
            boolean hasPpiIndication = containsAny(diagnosisText, List.of(
                "GERD", "反流性食管炎", "消化性溃疡", "胃溃疡", "十二指肠溃疡",
                "Hp", "幽门螺杆菌", "上消化道出血", "应激性溃疡", "胃食管反流"
            ));
            String age = blankToDash(patient.get("age"));
            String allergyText = allergies.stream()
                .map(a -> blankToDash(a.get("substance")))
                .filter(s -> !"—".equals(s))
                .findFirst()
                .orElse("未记录明确过敏史");

            List<Map<String, Object>> findings = new ArrayList<>();
            Map<String, Object> indicationFinding = new LinkedHashMap<>();
            indicationFinding.put("finding_id", "ppi-local-indication-" + review.getId());
            indicationFinding.put("severity", hasPpiIndication ? "normal" : "major");
            indicationFinding.put("title", hasPpiIndication ? "PPI 适应证已匹配" : "PPI 适应证需复核");
            indicationFinding.put("conclusion", hasPpiIndication
                ? "患者诊断/病程中存在 PPI 支持适应证，处方含 PPI「" + drug + "」，建议药师继续核对剂量、疗程和停药时机。"
                : "患者诊断为「" + diagnosisText + "」，处方含 PPI「" + drug + "」；当前诊断/医嘱与「" + indicationText + "等 PPI 支持适应证」未匹配，判定为 PPI 适应证需复核。");
            indicationFinding.put("action_recommendation", hasPpiIndication
                ? "请结合病程、检验和用药目的确认 PPI 疗程合理性。"
                : "请确认是否存在 GERD、消化性溃疡、Hp 根除、上消化道出血、应激性溃疡预防或其他指南支持的 PPI 适应证。");
            indicationFinding.put("finding_status", "local_rule_fallback");
            indicationFinding.put("evidence", List.of(
                evidence("table_cell", "本患者资料", "患者/医嘱字段", drug, "recorded"),
                evidence("table_cell", "本患者资料", "诊断字段", diagnosisText, "recorded"),
                evidence("kb", "PPI 规则筛查参考依据", "PPI 规则依据",
                    "PPI 合理用药复核场景：质子泵抑制剂用于 GERD、反流性食管炎、消化性溃疡、Hp 根除、上消化道出血、应激性溃疡预防等场景；未匹配适应证时应由药师复核。", "recorded"),
                evidence("system", "外部 Skill 调用记录", "本地规则兜底",
                    "外部 PPI-Single 暂不可用，系统使用本地 PPI 规则兜底生成本次点评；原始错误：" + firstNonBlank(externalResult.error(), "HTTP " + externalResult.statusCode()), "recorded")
            ));
            findings.add(indicationFinding);

            Map<String, Object> specialFinding = new LinkedHashMap<>();
            specialFinding.put("finding_id", "ppi-local-special-population-" + review.getId());
            specialFinding.put("severity", "moderate");
            specialFinding.put("title", "PPI 特殊人群用药需复核");
            specialFinding.put("conclusion", "患者" + age + "岁，诊断/过敏资料包括「" + diagnosisText + "；" + allergyText + "」，处方含 PPI「" + drug + "」；建议药师复核品种、剂量、疗程及监测要求。");
            specialFinding.put("action_recommendation", "核对年龄、肝肾功能、给药途径、疗程和合并用药，必要时与医生确认停药或调整方案。");
            specialFinding.put("finding_status", "local_rule_fallback");
            specialFinding.put("evidence", List.of(
                evidence("table_cell", "本患者资料", "年龄字段", age, "recorded"),
                evidence("table_cell", "本患者资料", "过敏字段", allergyText, "recorded"),
                evidence("kb", "PPI 规则筛查参考依据", "PPI 规则依据",
                    "PPI 与 P-CAB 同属抑酸用药复核场景；剂量、频次、给药途径、疗程、适应证和特殊人群均应纳入药师复核。", "recorded")
            ));
            findings.add(specialFinding);

            Map<String, Object> record = new LinkedHashMap<>();
            record.put("record_id", "review-" + review.getId());
            record.put("status", "completed");
            record.put("findings", findings);

            Map<String, Object> result = new LinkedHashMap<>();
            result.put("status", "completed");
            result.put("source", "local_rule_fallback");
            result.put("records", List.of(record));

            Map<String, Object> root = new LinkedHashMap<>();
            root.put("external_run_id", firstNonBlank(externalResult.externalRunId(), "local-ppi-review-" + review.getId()));
            root.put("external_skill_id", PPI_SKILL_CODE);
            root.put("status", "succeeded");
            root.put("result", result);
            return toJson(root);
        } catch (Exception e) {
            log.warn("[ppi] local fallback failed for review {}: {}", review.getId(), e.getMessage());
            return "";
        }
    }

    private Map<String, Object> evidence(String sourceType, String docTitle, String category, String quote, String status) {
        Map<String, Object> row = new LinkedHashMap<>();
        row.put("source_type", sourceType);
        row.put("doc_title", docTitle);
        row.put("category", category);
        row.put("quote_text", quote);
        row.put("status", status);
        return row;
    }

    private List<Map<String, Object>> normalizeFindings(String rawBody) {
        List<Map<String, Object>> out = new ArrayList<>();
        try {
            JsonNode root = json.readTree(rawBody == null ? "{}" : rawBody);
            JsonNode records = root.path("result").path("records");
            if (!records.isArray()) records = root.path("records");
            for (JsonNode record : records) {
                JsonNode findings = record.path("findings");
                if (!findings.isArray()) continue;
                for (JsonNode f : findings) {
                    Map<String, Object> m = new LinkedHashMap<>();
                    String severity = text(f, "severity", "normal");
                    m.put("level", mapSeverity(severity));
                    m.put("severity", severity);
                    m.put("title", firstNonBlank(text(f, "title", null), text(f, "dimension", null), text(f, "rule_id", null), "PPI 合理用药点评"));
                    m.put("detail", firstNonBlank(text(f, "conclusion", null), text(f, "summary", null), text(f, "error_message", null), "PPI-Single 返回点评结果"));
                    m.put("recommendation", jsonToPlain(f.path("action_recommendation"), f.path("recommendation")));
                    String evidence = jsonToPlain(f.path("evidence"));
                    List<Map<String, Object>> evidenceSources = evidenceSourcesFromJsonFinding(f);
                    m.put("evidence", evidenceSources.isEmpty() ? evidence : toJson(evidenceSources));
                    m.put("evidenceSources", evidenceSources);
                    m.put("findingId", text(f, "finding_id", null));
                    m.put("status", text(f, "finding_status", null));
                    out.add(m);
                }
            }
        } catch (Exception e) {
            out.add(Map.of("level", "medium", "title", "PPI-Single 输出解析失败", "detail", e.getMessage(), "recommendation", "请查看 Skill 原始输出并人工复核。"));
        }
        if (out.isEmpty()) {
            out.add(Map.of(
                "level", "normal",
                "severity", "normal",
                "title", "未发现明确 PPI 不合理用药风险",
                "detail", "PPI-Single 未返回风险项，建议药师结合病程继续核对适应证和停药时机。",
                "recommendation", "保留本次点评记录，后续病情变化时重新评估。"
            ));
        }
        return out;
    }

    private Map<String, Object> errorFinding(SkillInvoker.InvokeResult result) {
        return Map.of(
            "level", "medium",
            "severity", "external_error",
            "title", "PPI-Single 调用失败",
            "detail", result.error() == null ? "外部 Skill 未返回成功状态" : result.error(),
            "recommendation", "请药师先按患者资料人工复核，并在 Skill 恢复后重新运行。",
            "httpStatus", result.statusCode()
        );
    }

    private Map<String, Object> actionState(Map<String, Object> wf) {
        String status = String.valueOf(wf.get("workflowStatus"));
        Map<String, Object> actions = new LinkedHashMap<>();
        actions.put("canRunSkill", true);
        actions.put("canCreateServiceRecord", List.of("skill_completed", "service_recorded", "fee_ready", "his_written", "evidence_archived").contains(status));
        actions.put("canCreateFeeCandidate", !parseJsonObject((String) wf.get("serviceRecordJson")).isEmpty());
        actions.put("canPushHis", !parseJsonObject((String) wf.get("feeCandidateJson")).isEmpty());
        actions.put("canBuildEvidence", true);
        return actions;
    }

    private String inferRisk(List<Map<String, Object>> findings) {
        for (Map<String, Object> f : findings) {
            String level = String.valueOf(f.get("level"));
            if ("high".equals(level) || "critical".equals(level)) return "high";
        }
        for (Map<String, Object> f : findings) {
            String level = String.valueOf(f.get("level"));
            if ("medium".equals(level)) return "medium";
        }
        for (Map<String, Object> f : findings) {
            String level = String.valueOf(f.get("level"));
            if ("low".equals(level)) return "low";
        }
        return "normal";
    }

    private String buildSuggestion(List<Map<String, Object>> findings, boolean ok) {
        if (!ok) return "PPI-Single 调用失败，请先人工复核，恢复后重新运行。";
        return firstText(findings, "recommendation", "建议药师结合适应证、疗程、剂量和风险因素完成 PPI 点评。");
    }

    private String firstText(List<Map<String, Object>> findings, String key, String fallback) {
        for (Map<String, Object> f : findings) {
            Object v = f.get(key);
            if (v != null && !String.valueOf(v).isBlank() && !"—".equals(String.valueOf(v))) return String.valueOf(v);
        }
        return fallback;
    }

    private String mapSeverity(String severity) {
        if (severity == null) return "normal";
        return switch (severity.toLowerCase()) {
            case "critical", "major", "high", "severe" -> "high";
            case "moderate", "medium" -> "medium";
            case "minor", "low" -> "low";
            default -> "normal";
        };
    }

    private String text(JsonNode node, String field, String fallback) {
        JsonNode v = node.path(field);
        if (v.isMissingNode() || v.isNull()) return fallback;
        String s = v.asText();
        return s == null || s.isBlank() ? fallback : s;
    }

    private String jsonToPlain(JsonNode... nodes) {
        for (JsonNode node : nodes) {
            if (node == null || node.isMissingNode() || node.isNull()) continue;
            if (node.isTextual()) return node.asText();
            try {
                String s = json.writeValueAsString(node);
                if (!s.isBlank() && !"{}".equals(s) && !"[]".equals(s)) return s;
            } catch (Exception ignored) {
            }
        }
        return "—";
    }

    private List<Map<String, Object>> parseEvidenceSources(String raw) {
        if (raw == null || raw.isBlank() || "—".equals(raw)) return List.of();
        try {
            JsonNode root = json.readTree(raw);
            List<Map<String, Object>> out = new ArrayList<>();
            collectEvidenceSourceNodes(root, out);
            return normalizeEvidenceSources(out);
        } catch (Exception e) {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("source_type", "text");
            row.put("doc_title", "PPI-Single 原始证据");
            row.put("quote_text", raw);
            return normalizeEvidenceSources(List.of(row));
        }
    }

    private List<Map<String, Object>> evidenceSourcesFromJsonFinding(JsonNode finding) {
        if (finding == null || finding.isMissingNode() || finding.isNull()) return List.of();
        List<Map<String, Object>> out = new ArrayList<>();
        collectEvidenceSourceNodes(finding, out);
        return normalizeEvidenceSources(out);
    }

    private void collectEvidenceSourceNodes(JsonNode node, List<Map<String, Object>> out) {
        if (node == null || node.isMissingNode() || node.isNull()) return;
        if (node.isArray()) {
            node.forEach(child -> collectEvidenceSourceNodes(child, out));
            return;
        }
        if (!node.isObject()) return;
        if (node.has("quote_text") || node.has("quote") || node.has("doc_title") || node.has("doc_id") || node.has("source_chunk_id")) {
            Map<String, Object> row = new LinkedHashMap<>();
            node.fields().forEachRemaining(e -> row.put(e.getKey(), e.getValue().isValueNode() ? e.getValue().asText() : e.getValue().toString()));
            out.add(row);
            return;
        }
        node.fields().forEachRemaining(e -> collectEvidenceSourceNodes(e.getValue(), out));
    }

    private List<Map<String, Object>> normalizeEvidenceSources(List<Map<String, Object>> sources) {
        if (sources == null || sources.isEmpty()) return List.of();
        List<Map<String, Object>> out = new ArrayList<>();
        Set<String> seen = new LinkedHashSet<>();
        for (Map<String, Object> source : sources) {
            if (source == null || source.isEmpty()) continue;
            String quote = textValue(firstNonNull(source.get("quote_text"), source.get("quote")));
            String docTitle = textValue(source.get("doc_title"));
            String sourceType = textValue(source.get("source_type"));
            String chunkId = textValue(firstNonNull(source.get("source_chunk_id"), source.get("doc_id")));
            if ("—".equals(quote) && "—".equals(docTitle) && "—".equals(chunkId)) continue;
            String key = String.join("|", sourceType, docTitle, quote, chunkId);
            if (!seen.add(key)) continue;
            Map<String, Object> row = new LinkedHashMap<>(source);
            String basisType = classifyBasisType(sourceType, docTitle);
            String section = source.get("section") == null ? "" : String.valueOf(source.get("section")).trim();
            String title = source.get("title") == null ? "" : String.valueOf(source.get("title")).trim();
            row.putIfAbsent("basisType", basisType);
            row.putIfAbsent("category", basisTypeLabel(basisType));
            row.putIfAbsent("sourceName", docTitle);
            row.putIfAbsent("title", firstNonBlank(section, title, "来自 PPI-Single 证据召回"));
            row.putIfAbsent("status", "recorded");
            out.add(row);
        }
        return out;
    }

    private Map<String, Object> parseJsonObject(String raw) {
        if (raw == null || raw.isBlank() || "{}".equals(raw)) return new LinkedHashMap<>();
        try {
            return json.readValue(raw, new TypeReference<LinkedHashMap<String, Object>>() {});
        } catch (Exception e) {
            return new LinkedHashMap<>();
        }
    }

    private List<Map<String, Object>> parseJsonList(String raw) {
        if (raw == null || raw.isBlank() || "[]".equals(raw)) return new ArrayList<>();
        try {
            return json.readValue(raw, new TypeReference<List<Map<String, Object>>>() {});
        } catch (Exception e) {
            return new ArrayList<>();
        }
    }

    private String toJson(Object value) {
        try {
            return json.writeValueAsString(value == null ? Map.of() : value);
        } catch (Exception e) {
            return "{}";
        }
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> castMap(Object value) {
        return value instanceof Map<?, ?> m ? (Map<String, Object>) m : Map.of();
    }

    private List<Map<String, Object>> castListMap(Object value) {
        return value instanceof List<?> list
            ? list.stream().filter(Map.class::isInstance).map(x -> castMap(x)).toList()
            : List.of();
    }

    private List<String> castStringList(Object value) {
        return value instanceof List<?> list
            ? list.stream().map(String::valueOf).filter(s -> !s.isBlank()).toList()
            : List.of();
    }

    private int inferDurationDays(MedicationRequest m) {
        if (m.getStartAt() == null) return 1;
        OffsetDateTime end = m.getEndAt() == null ? OffsetDateTime.now() : m.getEndAt();
        long days = java.time.Duration.between(m.getStartAt(), end).toDays() + 1;
        return (int) Math.max(1, days);
    }

    private Long currentUserId() {
        var user = CurrentUserHolder.get();
        return user == null ? 1L : user.getId();
    }

    private String currentUserName() {
        var user = CurrentUserHolder.get();
        return user == null ? "系统药师" : user.getDisplayName();
    }

    private String genderLabel(String gender) {
        if ("male".equalsIgnoreCase(gender) || "M".equalsIgnoreCase(gender)) return "男";
        if ("female".equalsIgnoreCase(gender) || "F".equalsIgnoreCase(gender)) return "女";
        return gender == null ? "" : gender;
    }

    private String firstNonBlank(String... values) {
        for (String v : values) {
            if (v != null && !v.isBlank()) return v;
        }
        return "";
    }

    private boolean containsAny(String text, List<String> keywords) {
        if (text == null || text.isBlank()) return false;
        String normalized = text.toLowerCase();
        for (String keyword : keywords) {
            if (keyword != null && !keyword.isBlank() && normalized.contains(keyword.toLowerCase())) return true;
        }
        return false;
    }

    private String blankToDash(Object v) {
        if (v == null) return "—";
        String s = String.valueOf(v);
        return s.isBlank() ? "—" : s;
    }

    private Long asLong(Object v) {
        if (v == null) return null;
        if (v instanceof Number n) return n.longValue();
        try {
            return Long.parseLong(String.valueOf(v));
        } catch (Exception e) {
            return null;
        }
    }
}
