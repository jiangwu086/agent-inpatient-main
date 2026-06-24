package cn.chocwell.inpatient.agent.controller;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.CurrentUser;
import cn.chocwell.inpatient.common.web.CurrentUserHolder;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * 住院诊查报告：读取 + 药师复核。
 * 报告由 AgentGroupRunner 生成；复核是合规闭环（药师终审才算「已反馈医生」）。
 */
@RestController
@RequestMapping("/api/v1/inpatient-review")
@Tag(name = "住院诊查 · 报告")
public class InpatientReviewController {

    private final JdbcTemplate jdbc;
    private final cn.chocwell.inpatient.common.util.IdGenerator idGen;
    private final cn.chocwell.inpatient.agent.service.AgentGroupRunner groupRunner;
    private final cn.chocwell.inpatient.his.service.ConnectorPushService pushService;
    private final cn.chocwell.inpatient.his.adapter.IHisConnector hisConnector;
    private final ObjectMapper om = new ObjectMapper();

    public InpatientReviewController(JdbcTemplate jdbc, cn.chocwell.inpatient.common.util.IdGenerator idGen,
                                     cn.chocwell.inpatient.agent.service.AgentGroupRunner groupRunner,
                                     cn.chocwell.inpatient.his.service.ConnectorPushService pushService,
                                     cn.chocwell.inpatient.his.adapter.IHisConnector hisConnector) {
        this.jdbc = jdbc;
        this.idGen = idGen;
        this.groupRunner = groupRunner;
        this.pushService = pushService;
        this.hisConnector = hisConnector;
    }

    /** jsonb 列经 JdbcTemplate 取回是 PGobject/String，解析成真 JSON 再返回，避免前端拿到 {type,value} 一坨。 */
    private void parseJsonbColumns(Map<String, Object> row) {
        for (Map.Entry<String, Object> e : row.entrySet()) {
            if (!e.getKey().endsWith("_json") || e.getValue() == null) continue;
            // jsonb 列回来是 PGobject（其 toString() 即 json 文本）或 String，统一 toString
            String raw = e.getValue().toString();
            try {
                e.setValue(raw == null ? null : om.readTree(raw));
            } catch (Exception ignore) { /* 保留原值 */ }
        }
    }

    @GetMapping("/candidates")
    @Operation(summary = "发起诊查·候选患者多维筛选（科室/医生/出入院日期/疾病/药品/项目，分页）")
    @RequiresPermission("agent:manage")
    public Result<cn.chocwell.inpatient.common.api.PageResult<Map<String, Object>>> candidates(
            @RequestParam(required = false) String dept,
            @RequestParam(required = false) String doctor,
            @RequestParam(required = false) String admittedFrom,
            @RequestParam(required = false) String admittedTo,
            @RequestParam(required = false) String dischargedFrom,
            @RequestParam(required = false) String dischargedTo,
            @RequestParam(required = false) String diagnosis,
            @RequestParam(required = false) String drug,
            @RequestParam(required = false) String procedure,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "1") long page,
            @RequestParam(defaultValue = "10") long size) {
        // 公共 FROM + WHERE（count 与 data 复用）
        StringBuilder where = new StringBuilder(
            "FROM cdr_patient p " +
            "LEFT JOIN LATERAL (SELECT * FROM cdr_encounter ec WHERE ec.patient_id = p.id AND ec.deleted_at IS NULL " +
            "  ORDER BY (ec.discharged_at IS NULL) DESC, ec.admitted_at DESC NULLS LAST LIMIT 1) e ON TRUE " +
            "LEFT JOIN iam_dept d ON d.id = e.current_dept_id " +
            "WHERE p.deleted_at IS NULL");
        List<Object> args = new java.util.ArrayList<>();
        if (q != null && !q.isBlank()) {
            where.append(" AND (p.name LIKE CONCAT('%', ?, '%') OR p.mrn LIKE CONCAT('%', ?, '%') OR e.bed_no LIKE CONCAT('%', ?, '%'))");
            args.add(q); args.add(q); args.add(q);
        }
        if (dept != null && !dept.isBlank()) {
            where.append(" AND COALESCE(e.dept_name, d.name) LIKE CONCAT('%', ?, '%')"); args.add(dept);
        }
        if (doctor != null && !doctor.isBlank()) {
            where.append(" AND e.attending_physician_name LIKE CONCAT('%', ?, '%')"); args.add(doctor);
        }
        if (admittedFrom != null && !admittedFrom.isBlank()) {
            where.append(" AND e.admitted_at >= CAST(? AS date)"); args.add(admittedFrom);
        }
        if (admittedTo != null && !admittedTo.isBlank()) {
            where.append(" AND e.admitted_at < CAST(? AS date) + 1"); args.add(admittedTo);
        }
        if (dischargedFrom != null && !dischargedFrom.isBlank()) {
            where.append(" AND e.discharged_at >= CAST(? AS date)"); args.add(dischargedFrom);
        }
        if (dischargedTo != null && !dischargedTo.isBlank()) {
            where.append(" AND e.discharged_at < CAST(? AS date) + 1"); args.add(dischargedTo);
        }
        if (diagnosis != null && !diagnosis.isBlank()) {
            where.append(" AND EXISTS (SELECT 1 FROM cdr_condition c WHERE c.patient_id = p.id " +
                "AND (c.icd10_label LIKE CONCAT('%', ?, '%') OR c.source_label LIKE CONCAT('%', ?, '%') OR c.icd10_code LIKE CONCAT('%', ?, '%')))");
            args.add(diagnosis); args.add(diagnosis); args.add(diagnosis);
        }
        if (drug != null && !drug.isBlank()) {
            where.append(" AND EXISTS (SELECT 1 FROM cdr_medication_request m WHERE m.patient_id = p.id " +
                "AND m.deleted_at IS NULL AND m.drug_name LIKE CONCAT('%', ?, '%'))");
            args.add(drug);
        }
        if (procedure != null && !procedure.isBlank()) {
            where.append(" AND EXISTS (SELECT 1 FROM cdr_surgery s WHERE s.patient_id = p.id " +
                "AND s.deleted_at IS NULL AND s.name LIKE CONCAT('%', ?, '%'))");
            args.add(procedure);
        }
        long total = Long.parseLong(String.valueOf(jdbc.queryForObject(
            "SELECT COUNT(*) " + where, Long.class, args.toArray())));
        long safeSize = Math.min(100, Math.max(1, size));
        long offset = Math.max(0, (page - 1) * safeSize);
        String full =
            "SELECT p.id, p.name, p.gender, p.birth_date AS \"birthDate\", " +
            "  e.bed_no AS \"bedNo\", COALESCE(e.dept_name, d.name) AS \"deptName\", " +
            "  e.attending_physician_name AS attending, e.admitted_at AS \"admittedAt\", " +
            "  e.discharged_at AS \"dischargedAt\", e.admit_diagnosis AS \"admitDiagnosis\", " +
            "  (SELECT string_agg(COALESCE(c.icd10_label, c.source_label), ' / ') " +
            "     FROM cdr_condition c WHERE c.patient_id = p.id AND c.status = 'active') AS \"diagnosesText\", " +
            "  (SELECT status FROM inpatient_review_report rr WHERE rr.patient_id = p.id AND rr.deleted_at IS NULL " +
            "     ORDER BY rr.created_at DESC LIMIT 1) AS \"lastReviewStatus\", " +
            "  (SELECT id FROM inpatient_review_report rr WHERE rr.patient_id = p.id AND rr.deleted_at IS NULL " +
            "     ORDER BY rr.created_at DESC LIMIT 1) AS \"lastReviewId\" " +
            where + " ORDER BY e.admitted_at DESC NULLS LAST, p.id DESC LIMIT ? OFFSET ?";
        List<Object> dataArgs = new java.util.ArrayList<>(args);
        dataArgs.add(safeSize); dataArgs.add(offset);
        List<Map<String, Object>> items = jdbc.queryForList(full, dataArgs.toArray());
        return Result.ok(cn.chocwell.inpatient.common.api.PageResult.of(items, total, page, safeSize));
    }

    @PostMapping("/start")
    @Operation(summary = "对患者异步发起六步诊查（立即返回 running 报告 id）")
    @RequiresPermission("agent:manage")
    @AuditLog(action = "inpatient_review_start", resourceType = "inpatient_review_report", module = "agent", category = "operation", risk = "medium")
    public Result<Map<String, Object>> start(@RequestBody StartRequest req) {
        if (req == null || req.patientId() == null)
            throw new BusinessException(ErrorCode.BUSINESS, "patientId 必填");
        long reportId = groupRunner.startAsync(req.patientId());
        return Result.ok(Map.of("reportId", reportId, "status", "running"));
    }

    public record StartRequest(Long patientId) {}

    @GetMapping("/reports")
    @Operation(summary = "报告列表")
    @RequiresPermission("agent:manage")
    public Result<List<Map<String, Object>>> list(@RequestParam(required = false) Long patientId,
                                                  @RequestParam(required = false) String status) {
        StringBuilder sql = new StringBuilder(
            "SELECT r.id, r.patient_id, p.name AS patient_name, e.bed_no AS bed_no, " +
            "  COALESCE(e.dept_name, d.name) AS dept_name, e.attending_physician_name AS attending, " +
            "  r.encounter_id, r.status, r.current_step, " +
            "  r.execution_id, r.reviewer_name, r.reviewed_at, r.created_at, r.updated_at, " +
            "  COALESCE(jsonb_array_length(r.drug_findings_json->'findings'), 0) AS finding_count, " +
            "  COALESCE(jsonb_array_length(r.interactions_json->'interactions'), 0) AS interaction_count, " +
            "  COALESCE(jsonb_array_length(r.adverse_signals_json->'signals'), 0) AS adverse_count, " +
            "  COALESCE(jsonb_array_length(r.advice_doctor_json), 0) AS advice_count " +
            "FROM inpatient_review_report r " +
            "LEFT JOIN cdr_patient p ON p.id = r.patient_id " +
            "LEFT JOIN cdr_encounter e ON e.id = r.encounter_id " +
            "LEFT JOIN iam_dept d ON d.id = e.current_dept_id " +
            "WHERE r.deleted_at IS NULL");
        List<Object> args = new java.util.ArrayList<>();
        if (patientId != null) { sql.append(" AND r.patient_id = ?"); args.add(patientId); }
        if (status != null && !status.isBlank()) { sql.append(" AND r.status = ?"); args.add(status); }
        sql.append(" ORDER BY r.created_at DESC LIMIT 200");
        return Result.ok(jdbc.queryForList(sql.toString(), args.toArray()));
    }

    @GetMapping("/reports/{id}")
    @Operation(summary = "报告详情（六步产物 + 步骤审计）")
    @RequiresPermission("agent:manage")
    public Result<Map<String, Object>> detail(@PathVariable Long id) {
        List<Map<String, Object>> rows = jdbc.queryForList(
            "SELECT r.*, p.name AS patient_name, p.gender AS patient_gender, " +
            "  date_part('year', age(p.birth_date))::int AS patient_age, " +
            "  e.bed_no, COALESCE(e.dept_name, d.name) AS dept_name, " +
            "  e.attending_physician_name AS attending, e.admitted_at, e.discharged_at, " +
            "  (SELECT mt.status FROM monitoring_task mt WHERE mt.review_report_id = r.id " +
            "     AND mt.task_type='consultation' ORDER BY mt.created_at DESC LIMIT 1) AS doctor_task_status " +
            "FROM inpatient_review_report r " +
            "LEFT JOIN cdr_patient p ON p.id = r.patient_id " +
            "LEFT JOIN cdr_encounter e ON e.id = r.encounter_id " +
            "LEFT JOIN iam_dept d ON d.id = e.current_dept_id " +
            "WHERE r.id = ? AND r.deleted_at IS NULL", id);
        if (rows.isEmpty()) throw new BusinessException(ErrorCode.NOT_FOUND);
        Map<String, Object> report = rows.get(0);
        parseJsonbColumns(report);
        Long execId = report.get("execution_id") == null ? null : ((Number) report.get("execution_id")).longValue();
        List<Map<String, Object>> steps = execId == null ? List.of() : jdbc.queryForList(
            "SELECT step_key, step_name, step_index, status, duration_ms, error_message " +
            "FROM agent_execution_step WHERE execution_id = ? ORDER BY step_index", execId);
        report.put("steps", steps);
        return Result.ok(report);
    }

    @PostMapping("/reports/{id}/retry")
    @Operation(summary = "重跑失败的诊查（复用原报告行，从头跑）")
    @RequiresPermission("agent:manage")
    @AuditLog(action = "inpatient_review_retry", resourceType = "inpatient_review_report", module = "agent", category = "operation", risk = "medium")
    public Result<Map<String, Object>> retry(@PathVariable Long id) {
        long reportId = groupRunner.retryAsync(id);
        return Result.ok(Map.of("reportId", reportId, "status", "running"));
    }

    @PostMapping("/reports/{id}/review")
    @Operation(summary = "药师复核（通过/驳回）")
    @RequiresPermission("agent:manage")
    @AuditLog(action = "inpatient_review_review", resourceType = "inpatient_review_report", module = "agent", category = "operation", risk = "high")
    public Result<Map<String, Object>> review(@PathVariable Long id, @RequestBody ReviewRequest req) {
        Map<String, Object> r = jdbc.queryForList(
            "SELECT status, patient_id, advice_doctor_json FROM inpatient_review_report WHERE id = ? AND deleted_at IS NULL", id)
            .stream().findFirst().orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND));
        String cur = String.valueOf(r.get("status"));
        if (!"pending_review".equals(cur))
            throw new BusinessException(ErrorCode.BUSINESS, "报告当前状态 " + cur + " 不可复核");
        String decision = req == null ? null : req.decision();
        if (!"approved".equals(decision) && !"dismissed".equals(decision))
            throw new BusinessException(ErrorCode.BUSINESS, "decision 必须是 approved 或 dismissed");

        CurrentUser u = CurrentUserHolder.get();
        jdbc.update(
            "UPDATE inpatient_review_report SET status=?, reviewer_id=?, reviewer_name=?, reviewer_note=?, " +
            "reviewed_at=now(), updated_at=now() WHERE id=?",
            decision, u == null ? null : u.getId(), u == null ? null : u.getDisplayName(),
            req == null ? null : req.note(), id);

        // 通过 → 提醒医生：建一条 monitoring_task（task_type=consultation）携带给医生的建议
        boolean doctorNotified = false;
        String hisPushStatus = null;
        if ("approved".equals(decision)) {
            Long patientId = r.get("patient_id") == null ? null : ((Number) r.get("patient_id")).longValue();
            String adviceJson = r.get("advice_doctor_json") == null ? "[]" : r.get("advice_doctor_json").toString();
            int adviceCount = 0;
            try { adviceCount = om.readTree(adviceJson).size(); } catch (Exception ignore) {}
            jdbc.update(
                "INSERT INTO monitoring_task (id, patient_id, review_report_id, task_type, status, risk_level, " +
                "title, description, findings_json, created_at) " +
                "VALUES (?, ?, ?, 'consultation', 'pending', 'medium', ?, ?, CAST(? AS JSONB), now())",
                idGen.nextId(), patientId, id,
                "住院诊查·药师建议待医生采纳（" + adviceCount + " 条）",
                "药师已复核通过，请医生查看用药调整建议", adviceJson);
            doctorNotified = true;

            // HIS 回写：把审定建议推 HIS（医生端在 HIS 看到）。未接真实 HIS 时入 outbox，HIS 对接监控页可见、可重试
            try {
                String payload = "{\"reportId\":\"" + id + "\",\"patientId\":\"" + patientId + "\",\"adviceCount\":"
                    + adviceCount + ",\"advice\":" + adviceJson + "}";
                var pushRes = hisConnector.pushInpatientReviewAdvice(id, payload);
                pushService.enqueueAndPush("inpatient_review_advice", id, "/his/inpatient-review/advice", payload, pushRes);
                hisPushStatus = pushRes != null && pushRes.isSuccess() ? "acked" : "queued";
            } catch (Exception e) {
                hisPushStatus = "error";
            }
        }
        Map<String, Object> resp = new java.util.HashMap<>();
        resp.put("id", id);
        resp.put("status", decision);
        resp.put("doctorNotified", doctorNotified);
        resp.put("hisPushStatus", hisPushStatus);
        return Result.ok(resp);
    }

    public record ReviewRequest(String decision, String note) {}
}
