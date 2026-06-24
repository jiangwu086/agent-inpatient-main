package cn.chocwell.inpatient.agent.service;

import cn.chocwell.inpatient.aiengine.AiEngineClient;
import cn.chocwell.inpatient.common.util.IdGenerator;
import cn.chocwell.inpatient.workbench.entity.PrescriptionReview;
import cn.chocwell.inpatient.workbench.mapper.PrescriptionReviewMapper;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 智能体执行引擎
 * ────────────────────────────────────────────────
 * 由 CohortRunService.runAgent → 异步触发 → 扫 wb_execution_batch_item (pending)
 * 对每个 patient_id：
 *   1) 根据 agent.category 决定调 ai-engine 哪个端点
 *      - 审方 (rx_review)         → /v1/prescription/review → prescription_review
 *      - 用药监护 (med_monitoring) → /v1/prescription/review (复用，规则不同)
 *      - 其他类型暂不处理
 *   2) 拿 patient + 活跃 medication_request 上下文
 *   3) 调 ai-engine
 *   4) 把产物写到对应 workbench 表
 *   5) 更新 batch_item 状态 done/failed
 * 整个 batch 完成后更新 wb_execution_batch + cohort_run
 *
 * 这个引擎不"硬扫" CDR — 它只处理 batch 内的 patient_id（cohort 入组结果）。
 */
@Service
public class AgentRunner {
    private static final Logger log = LoggerFactory.getLogger(AgentRunner.class);

    private final JdbcTemplate jdbc;
    private final PrescriptionReviewMapper reviewMapper;
    private final AiEngineClient aiEngine;
    private final IdGenerator idGen;
    private final AgentGroupRunner agentGroupRunner;
    private final TransactionTemplate tx;
    private final ObjectMapper om = new ObjectMapper();

    public AgentRunner(JdbcTemplate jdbc, PrescriptionReviewMapper reviewMapper,
                       AiEngineClient aiEngine, IdGenerator idGen,
                       AgentGroupRunner agentGroupRunner,
                       PlatformTransactionManager txManager) {
        this.jdbc = jdbc;
        this.reviewMapper = reviewMapper;
        this.aiEngine = aiEngine;
        this.idGen = idGen;
        this.agentGroupRunner = agentGroupRunner;
        this.tx = new TransactionTemplate(txManager);
    }

    /** 异步跑 batch — 由 CohortRunService 触发 */
    @Async
    public void runBatchAsync(Long batchId) {
        try {
            runBatch(batchId);
        } catch (Exception e) {
            log.error("[agent-runner] batch {} failed", batchId, e);
        }
    }

    /**
     * 同步跑 batch（演示用 /agents/{id}/_run 立即返回结果）。
     */
    public int runBatch(Long batchId) {
        // 1) 取 batch + agent
        Map<String, Object> batch = jdbc.queryForMap(
            "SELECT id, agent_id, agent_name, cohort_id, total_count FROM wb_execution_batch WHERE id = ?", batchId);
        Long agentId = batch.get("agent_id") == null ? null : ((Number) batch.get("agent_id")).longValue();
        if (agentId == null) {
            log.warn("[agent-runner] batch {} no agentId", batchId);
            return 0;
        }
        Map<String, Object> agent = jdbc.queryForMap(
            "SELECT id, code, name, category, business_category, applicable_depts FROM agent WHERE id = ?", agentId);
        // business_category 可能为 NULL（键存在但值为 null，getOrDefault 不回退）→ 显式 coalesce 到 category
        Object bizCat = agent.get("business_category");
        String category = String.valueOf(bizCat != null ? bizCat : agent.get("category"));
        String agentName = String.valueOf(agent.get("name"));
        boolean isRxReview = "rx_review".equals(category) || (category != null && category.contains("审方"));

        jdbc.update("UPDATE wb_execution_batch SET status='running', last_activity_at=now() WHERE id = ?", batchId);

        // 2) 取 pending items
        List<Map<String, Object>> items = jdbc.queryForList(
            "SELECT id, patient_id FROM wb_execution_batch_item WHERE batch_id = ? AND status = 'pending'", batchId);

        int done = 0, failed = 0, accepted = 0;
        for (Map<String, Object> it : items) {
            Long itemId = ((Number) it.get("id")).longValue();
            Long patientId = ((Number) it.get("patient_id")).longValue();
            OffsetDateTime t0 = OffsetDateTime.now();
            jdbc.update("UPDATE wb_execution_batch_item SET status='running', started_at = ? WHERE id = ?", t0, itemId);
            try {
                // 复用 runForOnePatientWithExec：内部已经按 category dispatch +
                // INSERT agent_execution + 写 output_json(llmContent)，返回 (execId, created)
                // 这样 batch_item 能 link 到 agent_execution，报告页 join 得到 LLM 全文
                ExecResult er = tx.execute(s -> {
                    try {
                        return runForOnePatientWithExec(agentId, category, patientId);
                    } catch (Exception e) {
                        s.setRollbackOnly();
                        throw new RuntimeException(e);
                    }
                });
                jdbc.update(
                    "UPDATE wb_execution_batch_item SET status='done', finished_at = now(), " +
                    "execution_id = ?, " +
                    "duration_ms = EXTRACT(EPOCH FROM (now() - started_at)) * 1000 WHERE id = ?",
                    er.executionId(), itemId);
                done++;
                accepted += er.created();
            } catch (Exception e) {
                jdbc.update("UPDATE wb_execution_batch_item SET status='failed', finished_at = now(), error_message = ? WHERE id = ?",
                    e.getMessage(), itemId);
                failed++;
                log.warn("[agent-runner] batch {} item {} (patient {}) failed: {}",
                    batchId, itemId, patientId, e.getMessage());
            }
        }
        // 3) 收尾 — wb_execution_batch 的 status check 约束允许 completed/failed，不允许 done
        jdbc.update(
            "UPDATE wb_execution_batch SET status='completed', done_count=?, failed_count=?, accepted_count=?, " +
            "progress=100.00, last_activity_at=now() WHERE id = ?",
            done, failed, accepted, batchId);
        // cohort_run 收尾 — status check 允许 completed / partial / failed / cancelled
        String runStatus = (failed > 0 && done > 0) ? "partial"
                         : (failed > 0 && done == 0) ? "failed"
                         : "completed";
        jdbc.update(
            "UPDATE cohort_run SET status=?, success_count=?, failed_count=?, attention_count=?, " +
            "completed_at=now(), duration_ms=EXTRACT(EPOCH FROM (now() - triggered_at)) * 1000 " +
            "WHERE execution_batch_id = ?",
            runStatus, done, failed, accepted, batchId);

        log.info("[agent-runner] batch {} ({}) done. items={} success={} failed={} created={}",
            batchId, agent.get("name"), items.size(), done, failed, accepted);
        return accepted;
    }

    public record ExecResult(long executionId, int created) {}

    /** 对外暴露：手工 _run 触发，单患者同步执行。
     *  审方类 agent → 调 /v1/prescription/review 写 prescription_review；
     *  其它 agent  → 调通用 /v1/chat 把 LLM 输出写到 agent_execution.output_json
     *  返回 created 数（审方=新生成的 review 数；其它=1 表示有 chat 输出，0 表示失败） */
    public int runForOnePatient(Long agentId, String category, Long patientId) {
        return runForOnePatientWithExec(agentId, category, patientId).created();
    }

    /** 内部 + batch worker 使用：返回 (executionId, created)，batch worker 用 executionId 回填 batch_item */
    public ExecResult runForOnePatientWithExec(Long agentId, String category, Long patientId) {
        OffsetDateTime t0 = OffsetDateTime.now();
        Long execId = idGen.nextId();
        try {
            String agentName = jdbc.queryForObject(
                "SELECT name FROM agent WHERE id = ?", String.class, agentId);
            jdbc.update(
                "INSERT INTO agent_execution (id, agent_id, agent_name, trigger_type, trigger_ref, patient_id, " +
                "input_json, status, started_at) VALUES (?, ?, ?, 'manual', ?, ?, '{}'::jsonb, 'running', ?)",
                execId, agentId, agentName, "patient:" + patientId, patientId, t0);

            int created;
            String outJson;
            boolean isRxReview = "rx_review".equals(category) || (category != null && category.contains("审方"));
            boolean isInpatientReview = "inpatient_review".equals(category);
            if (isInpatientReview) {
                // 住院诊查：跑六步 DAG，挂在同一个 agent_execution 下（审计串联）
                Long groupId = agentGroupRunner.resolveInpatientReviewGroupId();
                if (groupId == null) throw new IllegalStateException("未找到 inpatient_review 智能体组");
                long reportId = agentGroupRunner.runDag(groupId, patientId, execId, null);
                created = 1;
                outJson = "{\"reportId\":" + reportId + "}";
            } else if (isRxReview) {
                created = runForPatient(agentId, category, patientId);
                outJson = "{\"createdReviewCount\":" + created + "}";
            } else {
                // 通用 chat — 把患者档案 + agent 描述给 LLM
                created = runChatForPatient(agentId, agentName, patientId);
                String chatText = popLastChatOutput(agentId, patientId);
                // 抽取尾部 ---SUMMARY--- JSON（agent prompt 里要求 LLM 输出的结构化摘要）
                // 拆成两部分：cleanContent（去掉 SUMMARY 块）+ summary 对象。批次聚合直接用 summary，不用再 parse 长文本。
                String cleanContent = chatText == null ? "" : chatText;
                com.fasterxml.jackson.databind.JsonNode summary = null;
                if (chatText != null) {
                    int markerIdx = chatText.indexOf("---SUMMARY---");
                    if (markerIdx > 0) {
                        String head = chatText.substring(0, markerIdx).trim();
                        String tail = chatText.substring(markerIdx + "---SUMMARY---".length()).trim();
                        // 兼容 LLM 在 JSON 外又包一层 ```json ... ```
                        if (tail.startsWith("```")) {
                            int nl = tail.indexOf('\n');
                            if (nl > 0) tail = tail.substring(nl + 1);
                            int end = tail.lastIndexOf("```");
                            if (end > 0) tail = tail.substring(0, end);
                            tail = tail.trim();
                        }
                        try {
                            summary = om.readTree(tail);
                            cleanContent = head;
                        } catch (Exception ignore) {
                            // 解析失败就保留原文，不报错
                        }
                    }
                }
                com.fasterxml.jackson.databind.node.ObjectNode out = om.createObjectNode()
                    .put("chatExecuted", created > 0)
                    .put("llmContent", cleanContent);
                if (summary != null) out.set("summary", summary);
                outJson = out.toString();
            }
            long dur = java.time.Duration.between(t0, OffsetDateTime.now()).toMillis();
            jdbc.update(
                "UPDATE agent_execution SET status='completed', ended_at=now(), duration_ms=?, " +
                "output_json = CAST(? AS JSONB) WHERE id = ?",
                dur, outJson, execId);
            return new ExecResult(execId, created);
        } catch (Exception e) {
            long dur = java.time.Duration.between(t0, OffsetDateTime.now()).toMillis();
            jdbc.update(
                "UPDATE agent_execution SET status='failed', ended_at=now(), duration_ms=?, error_message=? WHERE id = ?",
                dur, e.getMessage(), execId);
            throw new RuntimeException("agent run failed: " + e.getMessage(), e);
        }
    }

    /** 非审方 agent 走通用 chat：用 agent.description + 患者档案做 prompt，
     *  LLM 输出回填给 chatOutputs（按 patient×agent 缓存），上层 runForOnePatient 再写到 agent_execution.output_json */
    private final java.util.concurrent.ConcurrentHashMap<String, String> lastChatOutput = new java.util.concurrent.ConcurrentHashMap<>();

    public String popLastChatOutput(Long agentId, Long patientId) {
        return lastChatOutput.remove(agentId + ":" + patientId);
    }

    private int runChatForPatient(Long agentId, String agentName, Long patientId) {
        Map<String, Object> a = jdbc.queryForMap(
            "SELECT name, description, COALESCE((SELECT prompt_inline FROM agent_version WHERE agent_id = ? ORDER BY version DESC LIMIT 1), '') AS sys_prompt FROM agent WHERE id = ?",
            agentId, agentId);
        String sys = String.valueOf(a.getOrDefault("sys_prompt", ""));
        if (sys == null || sys.isBlank()) sys = "你是 " + a.get("name") + "。" + a.getOrDefault("description", "");

        Map<String, Object> p = jdbc.queryForMap(
            "SELECT p.name, p.gender, EXTRACT(YEAR FROM AGE(p.birth_date))::int AS age, " +
            "       (SELECT string_agg(substance_label, '; ') FROM cdr_allergy_intolerance ai WHERE ai.patient_id = p.id AND ai.deleted_at IS NULL) AS allergies, " +
            "       (SELECT string_agg(drug_name, '; ') FROM cdr_medication_request mr WHERE mr.patient_id = p.id AND mr.status='active' AND mr.deleted_at IS NULL) AS active_meds, " +
            "       (SELECT chief_complaint FROM cdr_encounter e WHERE e.patient_id = p.id ORDER BY admitted_at DESC LIMIT 1) AS chief " +
            "FROM cdr_patient p WHERE id = ?", patientId);
        String user = String.format(
            "患者：%s %s %s 岁\n过敏：%s\n在用医嘱：%s\n主诉：%s\n\n请基于以上信息按以下结构输出：\n1. 评估结论（一段话）\n2. 关键证据（3-5 点）\n3. 用药建议（具体可执行）\n4. 复评建议（多久 / 复查什么）\n\n" +
            "**最后追加一行机器可读结构化摘要**，便于批次聚合（务必保留以下标记和 JSON 格式，不要在 JSON 内换行）：\n" +
            "---SUMMARY---\n" +
            "{\"riskLevel\":\"high|medium|low|normal\",\"redFlags\":[\"短句 1\",\"短句 2\"],\"topRecs\":[\"建议 1\",\"建议 2\"],\"categories\":[\"剂量|相互作用|过敏|监测|肝肾|其它\"]}",
            p.get("name"), p.get("gender"), p.get("age"),
            String.valueOf(p.getOrDefault("allergies", "无")),
            String.valueOf(p.getOrDefault("active_meds", "无")),
            String.valueOf(p.getOrDefault("chief", "无")));

        AiEngineClient.ReviewResult r = aiEngine.chat(sys, user, 1500);
        if (!r.ok()) {
            log.warn("[agent-runner] chat agent {} failed: {}", agentId, r.error());
            return 0;
        }
        try {
            JsonNode resp = om.readTree(r.rawJson());
            String content = resp.path("content").asText("");
            if (content.isEmpty()) return 0;
            lastChatOutput.put(agentId + ":" + patientId, content);
            return 1;
        } catch (Exception e) {
            log.warn("[agent-runner] parse chat resp failed: {}", e.getMessage());
            return 0;
        }
    }

    /** 对单个患者跑一次 agent，返回新生成的产物数（prescription_review / monitoring_task / ...） */
    private int runForPatient(Long agentId, String category, Long patientId) throws Exception {
        // 拿患者活跃药品（这是"审方" agent 的输入）
        List<Map<String, Object>> meds = jdbc.queryForList(
            "SELECT mr.id, mr.encounter_id, mr.drug_name, mr.drug_code, mr.dosage, mr.dosage_unit, " +
            "       mr.route, mr.frequency, mr.atc_code, mr.prescriber_name, " +
            "       p.name AS patient_name, p.gender, p.birth_date, " +
            "       (SELECT string_agg(substance_label, '; ') FROM cdr_allergy_intolerance ai " +
            "         WHERE ai.patient_id = p.id AND ai.deleted_at IS NULL) AS allergy_history " +
            "FROM cdr_medication_request mr " +
            "JOIN cdr_patient p ON p.id = mr.patient_id " +
            "WHERE mr.patient_id = ? AND mr.status = 'active' AND mr.deleted_at IS NULL " +
            "  AND NOT EXISTS (SELECT 1 FROM prescription_review pr WHERE pr.medication_request_id = mr.id)",
            patientId);

        int created = 0;
        for (Map<String, Object> row : meds) {
            Long mrId = ((Number) row.get("id")).longValue();
            Map<String, Object> patientCtx = new LinkedHashMap<>();
            patientCtx.put("id", patientId);
            patientCtx.put("name", row.get("patient_name"));
            patientCtx.put("gender", row.get("gender"));
            patientCtx.put("age", calcAge(row.get("birth_date")));
            patientCtx.put("allergyHistory", row.get("allergy_history"));

            Map<String, Object> medCtx = new LinkedHashMap<>();
            medCtx.put("id", mrId);
            medCtx.put("drugName", row.get("drug_name"));
            medCtx.put("drugCode", row.get("drug_code"));
            medCtx.put("dosage", row.get("dosage"));
            medCtx.put("dosageUnit", row.get("dosage_unit"));
            medCtx.put("route", row.get("route"));
            medCtx.put("frequency", row.get("frequency"));
            medCtx.put("atcCode", row.get("atc_code"));
            medCtx.put("prescriberName", row.get("prescriber_name"));

            AiEngineClient.ReviewResult r = aiEngine.reviewPrescription(patientCtx, medCtx, "agent-" + agentId + "-mr-" + mrId);
            if (!r.ok()) {
                log.warn("[agent-runner] ai-engine review failed for mr {}: {}", mrId, r.error());
                continue;
            }
            JsonNode out = om.readTree(r.rawJson());
            String riskLevel = out.path("riskLevel").asText("low");
            // LLM 偶尔返回 critical/severe/serious 等约束外取值 — 归一化到 high
            if (java.util.Set.of("critical","severe","serious","urgent").contains(riskLevel)) riskLevel = "high";
            if (!java.util.Set.of("high","medium","low","normal").contains(riskLevel)) riskLevel = "low";
            String suggestion = out.path("suggestion").asText("");
            String findingsJson = out.path("findings").isMissingNode() ? "[]" : out.path("findings").toString();

            PrescriptionReview pr = new PrescriptionReview();
            pr.setId(idGen.nextId());
            pr.setTenantId(1L);
            pr.setMedicationRequestId(mrId);
            pr.setPatientId(patientId);
            Object encId = row.get("encounter_id");
            if (encId instanceof Number n) pr.setEncounterId(n.longValue());
            pr.setAiRiskLevel(riskLevel);
            pr.setAiSuggestion(suggestion);
            pr.setAiGeneratedAt(OffsetDateTime.now());
            pr.setReviewStatus("pending");
            pr.setNotifyPrescriber(false);
            pr.setSlaDueAt(OffsetDateTime.now().plusHours(4));
            String ver = out.path("modelVersion").asText("");
            if (ver.length() > 32) ver = ver.substring(0, 32);
            pr.setAiAgentVersion(ver);
            pr.setAiAgentId(agentId);
            reviewMapper.insert(pr);
            jdbc.update("UPDATE prescription_review SET ai_findings_json = CAST(? AS JSONB) WHERE id = ?",
                findingsJson, pr.getId());
            created++;
        }
        return created;
    }

    private static Integer calcAge(Object birthDate) {
        if (birthDate == null) return null;
        try {
            java.time.LocalDate d = (birthDate instanceof java.time.LocalDate ld)
                ? ld : java.time.LocalDate.parse(birthDate.toString());
            return java.time.Period.between(d, java.time.LocalDate.now()).getYears();
        } catch (Exception e) { return null; }
    }
}
