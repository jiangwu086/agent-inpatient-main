package cn.chocwell.inpatient.agent.service;

import cn.chocwell.inpatient.aiengine.AiEngineClient;
import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.util.IdGenerator;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.time.OffsetDateTime;
import java.util.*;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * 住院诊查 六步 DAG 执行器
 * ────────────────────────────────────────────────
 * 把 agent_group(code='inpatient_review') 的六个节点按线性 DAG 跑一遍：
 *   step1 ir_timeline        — 确定性取数（诊断/用药区间/检验时间线），不调 LLM
 *   step2 ir_drug_rationality— 单药合理性（LLM，标 source）
 *   step3 ir_interaction     — 相互作用/配伍/重复（LLM，无把握标 needs_kb_check）
 *   step4 ir_effectiveness   — 既往用药有效性（LLM，证据不足必须 insufficient_data）
 *   step5 ir_adverse         — 不良反应排查（LLM，只给疑似）
 *   step6 ir_advice          — 汇总医生/患者两份建议
 * 每步写 agent_execution_step（审计）+ inpatient_review_report 对应 JSONB 列（产物）。
 * 失败即停，报告标 failed；全成 → pending_review（等药师复核，合规闭环）。
 *
 * 复用 AgentRunner 的 JdbcTemplate 模式，不依赖重量级实体映射。
 */
@Service
public class AgentGroupRunner {
    private static final Logger log = LoggerFactory.getLogger(AgentGroupRunner.class);
    private static final Set<String> EFFECTIVENESS_VERDICTS =
        Set.of("effective", "ineffective", "uncertain", "insufficient_data");

    private final JdbcTemplate jdbc;
    private final AiEngineClient aiEngine;
    private final IdGenerator idGen;
    private final MedicationKbService kb;
    private final ObjectMapper om = new ObjectMapper();
    // 异步发起诊查的后台执行池（六步含 LLM，约 30-60s/例）。MVP 私有化单机，固定小池足够。
    private final ExecutorService asyncPool = Executors.newFixedThreadPool(4, r -> {
        Thread t = new Thread(r, "ir-async-runner");
        t.setDaemon(true);
        return t;
    });

    public AgentGroupRunner(JdbcTemplate jdbc, AiEngineClient aiEngine, IdGenerator idGen, MedicationKbService kb) {
        this.jdbc = jdbc;
        this.aiEngine = aiEngine;
        this.idGen = idGen;
        this.kb = kb;
    }

    /** 解析 code='inpatient_review' 的 group id（父 agent.category 与 group.code 同名约定）。 */
    public Long resolveInpatientReviewGroupId() {
        List<Long> ids = jdbc.queryForList(
            "SELECT id FROM agent_group WHERE code = 'inpatient_review' AND deleted_at IS NULL ORDER BY id LIMIT 1",
            Long.class);
        return ids.isEmpty() ? null : ids.get(0);
    }

    /** 手动入口（AgentGroupService.run）：自建 agent_execution 再跑 DAG。 */
    public long runDagStandalone(Long groupId, Long patientId) {
        OffsetDateTime t0 = OffsetDateTime.now();
        long execId = idGen.nextId();
        String agentName = "住院诊查";
        jdbc.update(
            "INSERT INTO agent_execution (id, agent_group_id, agent_name, trigger_type, trigger_ref, patient_id, " +
            "input_json, status, started_at) VALUES (?, ?, ?, 'manual', ?, ?, '{}'::jsonb, 'running', ?)",
            execId, groupId, agentName, "patient:" + patientId, patientId, t0);
        try {
            long reportId = runDag(groupId, patientId, execId, null);
            long dur = java.time.Duration.between(t0, OffsetDateTime.now()).toMillis();
            jdbc.update("UPDATE agent_execution SET status='completed', ended_at=now(), duration_ms=?, " +
                "output_json = CAST(? AS JSONB) WHERE id = ? AND started_at = ?",
                dur, "{\"reportId\":" + reportId + "}", execId, t0);
            return reportId;
        } catch (RuntimeException e) {
            long dur = java.time.Duration.between(t0, OffsetDateTime.now()).toMillis();
            jdbc.update("UPDATE agent_execution SET status='failed', ended_at=now(), duration_ms=?, error_message=? " +
                "WHERE id = ? AND started_at = ?", dur, trunc(e.getMessage()), execId, t0);
            throw e;
        }
    }

    /**
     * 单患者跑六步 DAG。execId 为上游已建好的 agent_execution.id（batch 路径）或本类自建（standalone）。
     * 返回报告 id。失败抛异常（上游负责 batch_item / agent_execution 标 failed）。
     */
    public long runDag(Long groupId, Long patientId, long execId, Long batchItemId) {
        Long encounterId = firstLong(
            "SELECT id FROM cdr_encounter WHERE patient_id = ? ORDER BY admitted_at DESC NULLS LAST LIMIT 1", patientId);

        long reportId = idGen.nextId();
        jdbc.update(
            "INSERT INTO inpatient_review_report (id, patient_id, encounter_id, agent_group_id, execution_id, " +
            "batch_item_id, status, current_step) VALUES (?, ?, ?, ?, ?, ?, 'running', 0)",
            reportId, patientId, encounterId, groupId, execId, batchItemId);
        return runSteps(groupId, patientId, execId, reportId, encounterId);
    }

    /**
     * 异步发起一例诊查：同步建好 agent_execution + report（status=running），立即返回 reportId；
     * 六步重活提交到后台线程跑。前端拿到 running 记录后轮询刷新状态。
     */
    public long startAsync(Long patientId) {
        Long groupId = resolveInpatientReviewGroupId();
        if (groupId == null) throw new IllegalStateException("未配置住院诊查智能体组（code=inpatient_review）");
        Long encounterId = firstLong(
            "SELECT id FROM cdr_encounter WHERE patient_id = ? ORDER BY admitted_at DESC NULLS LAST LIMIT 1", patientId);
        final OffsetDateTime t0 = OffsetDateTime.now();
        final long execId = idGen.nextId();
        jdbc.update(
            "INSERT INTO agent_execution (id, agent_group_id, agent_name, trigger_type, trigger_ref, patient_id, " +
            "input_json, status, started_at) VALUES (?, ?, ?, 'manual', ?, ?, '{}'::jsonb, 'running', ?)",
            execId, groupId, "住院诊查", "patient:" + patientId, patientId, t0);
        final long reportId = idGen.nextId();
        jdbc.update(
            "INSERT INTO inpatient_review_report (id, patient_id, encounter_id, agent_group_id, execution_id, " +
            "batch_item_id, status, current_step) VALUES (?, ?, ?, ?, ?, ?, 'running', 0)",
            reportId, patientId, encounterId, groupId, execId, null);

        asyncPool.submit(() -> {
            try {
                runSteps(groupId, patientId, execId, reportId, encounterId);
                long dur = java.time.Duration.between(t0, OffsetDateTime.now()).toMillis();
                jdbc.update("UPDATE agent_execution SET status='completed', ended_at=now(), duration_ms=?, " +
                    "output_json = CAST(? AS JSONB) WHERE id = ?",
                    dur, "{\"reportId\":" + reportId + "}", execId);
            } catch (RuntimeException e) {
                long dur = java.time.Duration.between(t0, OffsetDateTime.now()).toMillis();
                jdbc.update("UPDATE agent_execution SET status='failed', ended_at=now(), duration_ms=?, error_message=? " +
                    "WHERE id = ?", dur, trunc(e.getMessage()), execId);
                log.warn("[ir-async] report {} (patient {}) 失败: {}", reportId, patientId, e.getMessage());
            }
        });
        log.info("[ir-async] report {} (patient {}) 已建 running 记录，后台执行中", reportId, patientId);
        return reportId;
    }

    /**
     * 重跑一例失败的诊查：复用原 report 行（不新建记录），清掉上次部分产物与回流副作用后从头跑。
     * 仅 status=failed 可重跑。返回 reportId。
     */
    public long retryAsync(Long reportId) {
        Map<String, Object> rep = jdbc.queryForList(
            "SELECT patient_id, encounter_id, agent_group_id, status FROM inpatient_review_report " +
            "WHERE id = ? AND deleted_at IS NULL", reportId).stream().findFirst()
            .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "报告不存在: " + reportId));
        if (!"failed".equals(String.valueOf(rep.get("status"))))
            throw new BusinessException(ErrorCode.BUSINESS, "仅「失败」报告可重跑，当前状态: " + rep.get("status"));
        final Long patientId = ((Number) rep.get("patient_id")).longValue();
        final Long groupId = ((Number) rep.get("agent_group_id")).longValue();
        final Long encounterId = rep.get("encounter_id") == null ? null : ((Number) rep.get("encounter_id")).longValue();

        // 清掉上次跑到一半的回流副作用（该 report 从未复核通过，删之安全），避免重复任务/教育
        jdbc.update("DELETE FROM monitoring_task WHERE review_report_id = ?", reportId);
        jdbc.update("DELETE FROM discharge_education WHERE review_report_id = ?", reportId);

        final OffsetDateTime t0 = OffsetDateTime.now();
        final long execId = idGen.nextId();
        jdbc.update(
            "INSERT INTO agent_execution (id, agent_group_id, agent_name, trigger_type, trigger_ref, patient_id, " +
            "input_json, status, started_at) VALUES (?, ?, ?, 'manual', ?, ?, '{}'::jsonb, 'running', ?)",
            execId, groupId, "住院诊查·重跑", "patient:" + patientId, patientId, t0);
        // 复用原 report 行：重置状态与全部产物列
        jdbc.update(
            "UPDATE inpatient_review_report SET status='running', current_step=0, error_message=NULL, execution_id=?, " +
            "timeline_json=NULL, drug_findings_json=NULL, interactions_json=NULL, effectiveness_json=NULL, " +
            "adverse_signals_json=NULL, advice_doctor_json=NULL, advice_patient_json=NULL, updated_at=now() WHERE id=?",
            execId, reportId);

        asyncPool.submit(() -> {
            try {
                runSteps(groupId, patientId, execId, reportId, encounterId);
                long dur = java.time.Duration.between(t0, OffsetDateTime.now()).toMillis();
                jdbc.update("UPDATE agent_execution SET status='completed', ended_at=now(), duration_ms=?, " +
                    "output_json = CAST(? AS JSONB) WHERE id = ?",
                    dur, "{\"reportId\":" + reportId + "}", execId);
            } catch (RuntimeException e) {
                long dur = java.time.Duration.between(t0, OffsetDateTime.now()).toMillis();
                jdbc.update("UPDATE agent_execution SET status='failed', ended_at=now(), duration_ms=?, error_message=? " +
                    "WHERE id = ?", dur, trunc(e.getMessage()), execId);
                log.warn("[ir-retry] report {} (patient {}) 重跑失败: {}", reportId, patientId, e.getMessage());
            }
        });
        log.info("[ir-retry] report {} (patient {}) 重置为 running，后台重跑中", reportId, patientId);
        return reportId;
    }

    /** 跑六步（report 行已存在）。失败标 report failed 并抛出。 */
    private long runSteps(Long groupId, Long patientId, long execId, long reportId, Long encounterId) {
        List<String[]> order = loadOrderedNodes(groupId);   // [node_key, agent_id, step_name]
        Map<String, JsonNode> ctx = new LinkedHashMap<>();
        KbInputs kbIn = gatherKbInputs(patientId);          // 知识库匹配原料（药名/过敏/诊断）

        int idx = 0;
        for (String[] node : order) {
            idx++;
            String stepKey = node[0];
            Long agentId = node[1] == null ? null : Long.valueOf(node[1]);
            String stepName = node[2];
            long stepId = openStep(execId, stepKey, stepName, idx);
            OffsetDateTime st = OffsetDateTime.now();
            try {
                JsonNode out;
                String inputDesc;
                if ("ir_timeline".equals(stepKey)) {
                    // step1：确定性取数，不调 LLM
                    out = buildTimeline(patientId);
                    inputDesc = "{\"patientId\":" + patientId + "}";
                } else {
                    inputDesc = buildStepInput(stepKey, patientId, ctx);
                    out = callStepAgent(stepKey, agentId, inputDesc);
                    if ("ir_effectiveness".equals(stepKey)) normalizeEffectiveness(out);
                    // 查库结果叠加：库命中=确定性(source=知识库)，置于 LLM 推断之前
                    if ("ir_drug_rationality".equals(stepKey)) mergeKbContraindications(out, kbIn);
                    if ("ir_interaction".equals(stepKey)) mergeKbInteractions(out, kbIn);
                }
                writeProduct(reportId, stepKey, out);
                ctx.put(stepKey, out);
                // 产物回流到已有工作台表
                if ("ir_adverse".equals(stepKey)) reflowAdverseToMonitoring(reportId, patientId, execId, encounterId, out);
                if ("ir_advice".equals(stepKey)) reflowPatientAdviceToDischarge(reportId, patientId, execId, encounterId, out);
                closeStep(stepId, st, inputDesc, out);
                jdbc.update("UPDATE inpatient_review_report SET current_step=?, updated_at=now() WHERE id=?", idx, reportId);
            } catch (Exception e) {
                failStep(stepId, st, e);
                jdbc.update("UPDATE inpatient_review_report SET status='failed', error_message=?, updated_at=now() WHERE id=?",
                    trunc(e.getMessage()), reportId);
                throw new RuntimeException("住院诊查 step " + stepKey + " 失败: " + e.getMessage(), e);
            }
        }
        jdbc.update("UPDATE inpatient_review_report SET status='pending_review', updated_at=now() WHERE id=?", reportId);
        log.info("[ir-runner] report {} (patient {}) 六步完成，待药师复核", reportId, patientId);
        return reportId;
    }

    // ───────────────── step1：确定性时间线 ─────────────────

    private JsonNode buildTimeline(Long patientId) {
        ObjectNode root = om.createObjectNode();

        // 诊断
        ArrayNode dx = root.putArray("diagnoses");
        for (Map<String, Object> r : jdbc.queryForList(
            "SELECT source_code, source_label, category, status, recorded_at::text AS recorded_at " +
            "FROM cdr_condition WHERE patient_id = ? AND deleted_at IS NULL ORDER BY recorded_at DESC NULLS LAST LIMIT 50",
            patientId)) {
            dx.add(om.valueToTree(r));
        }

        // 用药区间（step4 有效性评估的核心原料）
        ArrayNode drugs = root.putArray("drug_periods");
        for (Map<String, Object> r : jdbc.queryForList(
            "SELECT drug_name, atc_code, dosage, dosage_unit, frequency, route, status, " +
            "start_at::text AS start_at, end_at::text AS end_at FROM cdr_medication_request " +
            "WHERE patient_id = ? AND deleted_at IS NULL ORDER BY start_at NULLS LAST", patientId)) {
            drugs.add(om.valueToTree(r));
        }

        // 检验指标时间线（按 code 分组成 series，喂 step4 看趋势）
        Map<String, ObjectNode> series = new LinkedHashMap<>();
        for (Map<String, Object> r : jdbc.queryForList(
            "SELECT code, label, value_quantity, value_unit, reference_range_low, reference_range_high, " +
            "abnormal_flag, observed_at::text AS observed_at FROM cdr_observation " +
            "WHERE patient_id = ? AND deleted_at IS NULL AND value_quantity IS NOT NULL " +
            "ORDER BY observed_at NULLS LAST LIMIT 300", patientId)) {
            String code = String.valueOf(r.get("code"));
            ObjectNode s = series.computeIfAbsent(code, k -> {
                ObjectNode n = om.createObjectNode();
                n.put("code", code);
                n.put("label", String.valueOf(r.getOrDefault("label", "")));
                n.put("unit", String.valueOf(r.getOrDefault("value_unit", "")));
                n.putArray("points");
                return n;
            });
            ObjectNode pt = om.createObjectNode();
            pt.put("date", asText(r.get("observed_at")));
            pt.set("value", om.valueToTree(r.get("value_quantity")));
            pt.put("abnormal_flag", asText(r.get("abnormal_flag")));
            ((ArrayNode) s.get("points")).add(pt);
        }
        ArrayNode labs = root.putArray("lab_series");
        series.values().forEach(labs::add);

        // 病程记录（近 50 条）
        ArrayNode notes = root.putArray("progress_notes");
        for (Map<String, Object> r : jdbc.queryForList(
            "SELECT recorded_at::text AS recorded_at, category, title, content FROM cdr_progress_note " +
            "WHERE patient_id = ? AND deleted_at IS NULL ORDER BY recorded_at DESC NULLS LAST LIMIT 50", patientId)) {
            notes.add(om.valueToTree(r));
        }
        return root;
    }

    // ───────────────── step2-6：调子 agent ─────────────────

    /** 拼这一步喂给 LLM 的数据（user input）。sys prompt（含输出 schema）来自 agent_version。 */
    private String buildStepInput(String stepKey, Long patientId, Map<String, JsonNode> ctx) {
        ObjectNode data = om.createObjectNode();
        JsonNode timeline = ctx.get("ir_timeline");
        switch (stepKey) {
            case "ir_drug_rationality" -> {
                if (timeline != null) {
                    data.set("diagnoses", timeline.get("diagnoses"));
                    data.set("drug_periods", timeline.get("drug_periods"));
                }
            }
            case "ir_interaction" -> {
                if (timeline != null) data.set("drug_periods", timeline.get("drug_periods"));
            }
            case "ir_effectiveness" -> {
                if (timeline != null) {
                    data.set("drug_periods", timeline.get("drug_periods"));
                    data.set("lab_series", timeline.get("lab_series"));
                    data.set("progress_notes", timeline.get("progress_notes"));
                    data.set("diagnoses", timeline.get("diagnoses"));
                }
            }
            case "ir_adverse" -> {
                if (timeline != null) {
                    data.set("drug_periods", timeline.get("drug_periods"));
                    data.set("lab_series", timeline.get("lab_series"));
                }
            }
            case "ir_advice" -> {
                data.set("drug_findings", ctx.get("ir_drug_rationality"));
                data.set("interactions", ctx.get("ir_interaction"));
                data.set("effectiveness", ctx.get("ir_effectiveness"));
                data.set("adverse_signals", ctx.get("ir_adverse"));
            }
            default -> { /* no-op */ }
        }
        return "请基于以下患者数据完成分析，严格按系统提示要求的 JSON 结构输出：\n" + data.toString();
    }

    private JsonNode callStepAgent(String stepKey, Long agentId, String userInput) throws Exception {
        if (agentId == null) throw new IllegalStateException("节点未绑定 agent: " + stepKey);
        Map<String, Object> ver;
        try {
            ver = jdbc.queryForMap(
                "SELECT prompt_inline, model, max_tokens FROM agent_version " +
                "WHERE agent_id = ? ORDER BY version DESC LIMIT 1", agentId);
        } catch (Exception e) {
            throw new IllegalStateException("子 agent " + agentId + " 无版本/prompt");
        }
        String sys = String.valueOf(ver.getOrDefault("prompt_inline", ""));
        if (sys == null || sys.isBlank()) throw new IllegalStateException("子 agent " + agentId + " prompt 为空");
        int maxTokens = ver.get("max_tokens") instanceof Number n ? n.intValue() : 2000;

        JsonNode parsed = tryChatParse(sys, userInput, maxTokens);
        if (parsed == null) {
            // 重试 1 次，强调只输出 JSON
            parsed = tryChatParse(sys + "\n\n注意：只输出 JSON，不要任何解释文字、不要 markdown 代码块。",
                userInput, maxTokens);
        }
        if (parsed == null) throw new IllegalStateException("LLM 输出无法解析为 JSON");
        return parsed;
    }

    private JsonNode tryChatParse(String sys, String user, int maxTokens) {
        AiEngineClient.ReviewResult r = aiEngine.chat(sys, user, maxTokens);
        if (!r.ok()) {
            log.warn("[ir-runner] chat failed: {}", r.error());
            return null;
        }
        try {
            String content = om.readTree(r.rawJson()).path("content").asText("");
            return extractJson(content);
        } catch (Exception e) {
            return null;
        }
    }

    /** 从 LLM 文本里抠出 JSON：去掉 ```json 围栏，截取首个 { 到末个 }（或 [ ... ]）。 */
    private JsonNode extractJson(String content) {
        if (content == null || content.isBlank()) return null;
        String s = content.trim();
        if (s.startsWith("```")) {
            int nl = s.indexOf('\n');
            if (nl > 0) s = s.substring(nl + 1);
            int end = s.lastIndexOf("```");
            if (end > 0) s = s.substring(0, end);
            s = s.trim();
        }
        try {
            return om.readTree(s);
        } catch (Exception ignore) { /* fall through */ }
        int objStart = s.indexOf('{'), objEnd = s.lastIndexOf('}');
        int arrStart = s.indexOf('['), arrEnd = s.lastIndexOf(']');
        try {
            if (objStart >= 0 && objEnd > objStart) return om.readTree(s.substring(objStart, objEnd + 1));
            if (arrStart >= 0 && arrEnd > arrStart) return om.readTree(s.substring(arrStart, arrEnd + 1));
        } catch (Exception ignore) { /* give up */ }
        return null;
    }

    /** step4 红线：verdict 越界或缺失 → 归一化到 uncertain，绝不硬给 effective/ineffective。 */
    private void normalizeEffectiveness(JsonNode out) {
        if (out == null || !out.has("assessments") || !out.get("assessments").isArray()) return;
        for (JsonNode a : out.get("assessments")) {
            if (a instanceof ObjectNode o) {
                String v = o.path("verdict").asText("");
                if (!EFFECTIVENESS_VERDICTS.contains(v)) o.put("verdict", "uncertain");
            }
        }
    }

    // ───────────────── 知识库叠加 + 产物回流 ─────────────────

    private record KbInputs(List<String> distinctDrugs, List<String> allDrugs,
                            List<String> allergies, List<String> conditions) {}

    private KbInputs gatherKbInputs(Long patientId) {
        List<String> allDrugs = jdbc.queryForList(
            "SELECT drug_name FROM cdr_medication_request WHERE patient_id=? AND deleted_at IS NULL", String.class, patientId);
        List<String> distinct = new ArrayList<>(new LinkedHashSet<>(allDrugs));
        List<String> allergies = jdbc.queryForList(
            "SELECT substance_label FROM cdr_allergy_intolerance WHERE patient_id=? AND deleted_at IS NULL", String.class, patientId);
        List<String> conditions = jdbc.queryForList(
            "SELECT source_label FROM cdr_condition WHERE patient_id=? AND deleted_at IS NULL", String.class, patientId);
        return new KbInputs(distinct, allDrugs, allergies, conditions);
    }

    /** 库命中的禁忌置于 LLM 推断之前（确定性优先）。 */
    private void mergeKbContraindications(JsonNode out, KbInputs kbIn) {
        if (!(out instanceof ObjectNode o)) return;
        var hits = kb.checkContraindications(kbIn.distinctDrugs(), kbIn.allergies(), kbIn.conditions());
        if (hits.isEmpty()) return;
        ArrayNode merged = om.createArrayNode();
        for (var h : hits) merged.add(om.valueToTree(h));
        JsonNode existing = o.get("findings");
        if (existing != null && existing.isArray()) merged.addAll((ArrayNode) existing);
        o.set("findings", merged);
    }

    private void mergeKbInteractions(JsonNode out, KbInputs kbIn) {
        if (!(out instanceof ObjectNode o)) return;
        var inter = kb.checkInteractions(kbIn.distinctDrugs());
        if (!inter.isEmpty()) {
            ArrayNode merged = om.createArrayNode();
            for (var h : inter) merged.add(om.valueToTree(h));
            JsonNode existing = o.get("interactions");
            if (existing != null && existing.isArray()) merged.addAll((ArrayNode) existing);
            o.set("interactions", merged);
        }
        var dups = kb.checkDuplicates(kbIn.allDrugs());
        if (!dups.isEmpty()) {
            ArrayNode merged = om.createArrayNode();
            for (var h : dups) merged.add(om.valueToTree(h));
            JsonNode existing = o.get("duplicates");
            if (existing != null && existing.isArray()) merged.addAll((ArrayNode) existing);
            o.set("duplicates", merged);
        }
        var solvents = kb.checkSolventNotes(kbIn.distinctDrugs());
        if (!solvents.isEmpty()) {
            ArrayNode arr = om.createArrayNode();
            for (var h : solvents) arr.add(om.valueToTree(h));
            o.set("solvent_notes", arr);
        }
    }

    /** step5 疑似药源性问题 → 生成 monitoring_task（adr_followup）。 */
    private void reflowAdverseToMonitoring(long reportId, Long patientId, long execId, Long encounterId, JsonNode out) {
        JsonNode signals = out == null ? null : out.get("signals");
        if (signals == null || !signals.isArray() || signals.isEmpty()) return;
        long id = idGen.nextId();
        jdbc.update(
            "INSERT INTO monitoring_task (id, patient_id, agent_execution_id, review_report_id, task_type, status, " +
            "risk_level, title, description, findings_json, created_at) " +
            "VALUES (?, ?, ?, ?, 'adr_followup', 'pending', 'medium', ?, ?, CAST(? AS JSONB), now())",
            id, patientId, execId, reportId,
            "住院诊查·疑似药源性问题 " + signals.size() + " 条",
            "由住院诊查 step5 生成，待药师判断", signals.toString());
    }

    /** step6 给患者建议 → 落 discharge_education（用药教育）。 */
    private void reflowPatientAdviceToDischarge(long reportId, Long patientId, long execId, Long encounterId, JsonNode out) {
        JsonNode adv = out == null ? null : out.get("for_patient");
        if (adv == null || !adv.isArray() || adv.isEmpty()) return;
        long id = idGen.nextId();
        ObjectNode content = om.createObjectNode();
        content.set("items", adv);
        content.put("source", "住院诊查 step6");
        jdbc.update(
            "INSERT INTO discharge_education (id, patient_id, encounter_id, agent_execution_id, review_report_id, " +
            "content_json, created_at) VALUES (?, ?, ?, ?, ?, CAST(? AS JSONB), now())",
            id, patientId, encounterId, execId, reportId, content.toString());
    }

    private void writeProduct(long reportId, String stepKey, JsonNode out) {
        String json = out == null ? "{}" : out.toString();
        switch (stepKey) {
            case "ir_timeline"         -> updJsonb(reportId, "timeline_json", json);
            case "ir_drug_rationality" -> updJsonb(reportId, "drug_findings_json", json);
            case "ir_interaction"      -> updJsonb(reportId, "interactions_json", json);
            case "ir_effectiveness"    -> updJsonb(reportId, "effectiveness_json", json);
            case "ir_adverse"          -> updJsonb(reportId, "adverse_signals_json", json);
            case "ir_advice" -> {
                JsonNode doc = out == null ? null : out.get("for_doctor");
                JsonNode pat = out == null ? null : out.get("for_patient");
                updJsonb(reportId, "advice_doctor_json", doc == null ? "[]" : doc.toString());
                updJsonb(reportId, "advice_patient_json", pat == null ? "[]" : pat.toString());
            }
            default -> log.warn("[ir-runner] 未知 stepKey，产物未落库: {}", stepKey);
        }
    }

    private void updJsonb(long reportId, String column, String json) {
        jdbc.update("UPDATE inpatient_review_report SET " + column + " = CAST(? AS JSONB), updated_at=now() WHERE id=?",
            json, reportId);
    }

    // ───────────────── 节点加载 / 拓扑 ─────────────────

    /** 返回有序 [node_key, agent_id(String|null), step_name]，按边 from→to 串成线性链。 */
    private List<String[]> loadOrderedNodes(Long groupId) {
        List<Map<String, Object>> nodeRows = jdbc.queryForList(
            "SELECT node_key, agent_id, agent_name FROM agent_group_node " +
            "WHERE group_id = ? AND deleted_at IS NULL", groupId);
        if (nodeRows.isEmpty()) throw new IllegalStateException("agent_group " + groupId + " 无节点");

        Map<String, String[]> byKey = new LinkedHashMap<>();
        for (Map<String, Object> r : nodeRows) {
            String key = String.valueOf(r.get("node_key"));
            Object aid = r.get("agent_id");
            byKey.put(key, new String[]{
                key,
                aid == null ? null : String.valueOf(((Number) aid).longValue()),
                String.valueOf(r.getOrDefault("agent_name", key))});
        }

        List<Map<String, Object>> edgeRows = jdbc.queryForList(
            "SELECT from_node_id, to_node_id FROM agent_group_edge " +
            "WHERE group_id = ? AND deleted_at IS NULL ORDER BY sort_order", groupId);
        Map<String, String> next = new HashMap<>();
        Set<String> hasIncoming = new HashSet<>();
        for (Map<String, Object> e : edgeRows) {
            String from = String.valueOf(e.get("from_node_id"));
            String to = String.valueOf(e.get("to_node_id"));
            next.put(from, to);
            hasIncoming.add(to);
        }

        // 起点 = 无入边的节点；沿 next 链走
        List<String[]> order = new ArrayList<>();
        String start = byKey.keySet().stream().filter(k -> !hasIncoming.contains(k)).findFirst().orElse(null);
        if (start != null && !next.isEmpty()) {
            Set<String> visited = new HashSet<>();
            String cur = start;
            while (cur != null && byKey.containsKey(cur) && visited.add(cur)) {
                order.add(byKey.get(cur));
                cur = next.get(cur);
            }
            if (order.size() == byKey.size()) return order;
        }
        // 退化（无边/断链）：按节点查询顺序返回
        log.warn("[ir-runner] group {} 边不完整，退化为节点顺序", groupId);
        return new ArrayList<>(byKey.values());
    }

    // ───────────────── agent_execution_step 审计 ─────────────────

    private long openStep(long execId, String stepKey, String stepName, int idx) {
        long id = idGen.nextId();
        jdbc.update(
            "INSERT INTO agent_execution_step (id, execution_id, step_key, step_type, step_name, step_index, " +
            "status, started_at) VALUES (?, ?, ?, 'agent', ?, ?, 'running', now())",
            id, execId, stepKey, stepName, idx);
        return id;
    }

    private void closeStep(long stepId, OffsetDateTime st, String input, JsonNode out) {
        long dur = java.time.Duration.between(st, OffsetDateTime.now()).toMillis();
        jdbc.update(
            "UPDATE agent_execution_step SET status='completed', ended_at=now(), duration_ms=?, " +
            "input_json = CAST(? AS JSONB), output_json = CAST(? AS JSONB) WHERE id=?",
            dur, input == null ? "{}" : input.replace("请基于以下患者数据完成分析，严格按系统提示要求的 JSON 结构输出：\n", ""),
            out == null ? "{}" : out.toString(), stepId);
    }

    private void failStep(long stepId, OffsetDateTime st, Exception e) {
        long dur = java.time.Duration.between(st, OffsetDateTime.now()).toMillis();
        jdbc.update("UPDATE agent_execution_step SET status='failed', ended_at=now(), duration_ms=?, error_message=? WHERE id=?",
            dur, trunc(e.getMessage()), stepId);
    }

    // ───────────────── 工具 ─────────────────

    private Long firstLong(String sql, Object... args) {
        List<Long> r = jdbc.queryForList(sql, Long.class, args);
        return r.isEmpty() ? null : r.get(0);
    }

    private static String asText(Object o) { return o == null ? "" : o.toString(); }

    private static String trunc(String s) {
        if (s == null) return null;
        return s.length() > 1000 ? s.substring(0, 1000) : s;
    }
}
