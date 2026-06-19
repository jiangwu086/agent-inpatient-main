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
    private final ObjectMapper om = new ObjectMapper();

    public InpatientReviewController(JdbcTemplate jdbc, cn.chocwell.inpatient.common.util.IdGenerator idGen) {
        this.jdbc = jdbc;
        this.idGen = idGen;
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

    @GetMapping("/reports")
    @Operation(summary = "报告列表")
    @RequiresPermission("agent:manage")
    public Result<List<Map<String, Object>>> list(@RequestParam(required = false) Long patientId,
                                                  @RequestParam(required = false) String status) {
        StringBuilder sql = new StringBuilder(
            "SELECT r.id, r.patient_id, p.name AS patient_name, r.encounter_id, r.status, r.current_step, " +
            "r.execution_id, r.reviewer_name, r.reviewed_at, r.created_at, r.updated_at " +
            "FROM inpatient_review_report r LEFT JOIN cdr_patient p ON p.id = r.patient_id " +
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
            "SELECT r.*, p.name AS patient_name FROM inpatient_review_report r " +
            "LEFT JOIN cdr_patient p ON p.id = r.patient_id WHERE r.id = ? AND r.deleted_at IS NULL", id);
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
        }
        return Result.ok(Map.of("id", id, "status", decision, "doctorNotified", doctorNotified));
    }

    public record ReviewRequest(String decision, String note) {}
}
