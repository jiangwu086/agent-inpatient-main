package cn.chocwell.inpatient.pharm.service;

import cn.chocwell.inpatient.common.util.IdGenerator;
import cn.chocwell.inpatient.iam.entity.User;
import cn.chocwell.inpatient.iam.mapper.UserMapper;
import cn.chocwell.inpatient.pharm.entity.AiRecommendation;
import cn.chocwell.inpatient.pharm.entity.DoctorAdoption;
import cn.chocwell.inpatient.pharm.entity.PharmacistReview;
import cn.chocwell.inpatient.pharm.mapper.AiRecommendationMapper;
import cn.chocwell.inpatient.pharm.mapper.DoctorAdoptionMapper;
import cn.chocwell.inpatient.pharm.mapper.PharmacistReviewMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.*;

/**
 * CDS-Hooks 服务：
 *  - order-sign：HIS 医嘱录入打开时调，返回 cards
 *  - adopt：医生采纳建议时 HIS 回调
 */
@Service
public class CdsHooksService {

    private final AiRecommendationMapper recMapper;
    private final PharmacistReviewMapper reviewMapper;
    private final DoctorAdoptionMapper adoptionMapper;
    private final UserMapper userMapper;
    private final EvidenceChainService chain;
    private final IdGenerator idGen;
    private final JdbcTemplate jdbc;
    private final ObjectMapper om = new ObjectMapper();

    public CdsHooksService(AiRecommendationMapper recMapper, PharmacistReviewMapper reviewMapper,
                           DoctorAdoptionMapper adoptionMapper, UserMapper userMapper,
                           EvidenceChainService chain, IdGenerator idGen, JdbcTemplate jdbc) {
        this.recMapper = recMapper;
        this.reviewMapper = reviewMapper;
        this.adoptionMapper = adoptionMapper;
        this.userMapper = userMapper;
        this.chain = chain;
        this.idGen = idGen;
        this.jdbc = jdbc;
    }

    /**
     * 给定 patientId / encounterId，查所有已被药师 confirm 但未被采纳的 rec，渲染成 CDS cards。
     */
    @Transactional
    public Map<String, Object> orderSign(Long patientId, Long encounterId, Long doctorUserId) {
        return orderSign(patientId, encounterId, doctorUserId, false);
    }

    public Map<String, Object> orderSign(Long patientId, Long encounterId, Long doctorUserId, boolean includeHistory) {
        List<Long> patientIds = candidatePatientIds(patientId);
        List<Long> encounterIds = candidateEncounterIds(encounterId);
        QueryWrapper<AiRecommendation> query = new QueryWrapper<AiRecommendation>()
            .in("patient_id", patientIds)
            .orderByDesc("generated_at");
        if (includeHistory) {
            query.in("status", List.of("confirmed", "adopted"));
        } else {
            query.eq("status", "confirmed");
        }
        if (!encounterIds.isEmpty()) {
            query.in("encounter_id", encounterIds);
        }
        List<AiRecommendation> recs = recMapper.selectList(query);

        List<Map<String, Object>> cards = new ArrayList<>();
        Set<String> seenOrderKeys = new HashSet<>();
        for (AiRecommendation r : recs) {
            // 取最新的 confirm review
            PharmacistReview review = reviewMapper.selectOne(
                new QueryWrapper<PharmacistReview>()
                    .eq("recommendation_id", r.getId())
                    .eq("action", "confirm")
                    .orderByDesc("signed_at")
                    .last("LIMIT 1")
            );
            String pharmName = "—";
            if (review != null) {
                User u = userMapper.selectById(review.getReviewerUserId());
                if (u != null) pharmName = u.getDisplayName();
            }
            Map<String, Object> suggestedOrder = extractSuggestedOrder(review != null ? review.getModifiedPayload() : r.getCandidatePayload());
            String orderKey = String.valueOf(suggestedOrder.getOrDefault("drug", ""));
            if (orderKey.isBlank()) {
                orderKey = "no-order|" + Optional.ofNullable(r.getKind()).orElse("recommendation");
            }
            if (!includeHistory && !seenOrderKeys.add(orderKey)) {
                continue;
            }
            DoctorAdoption adoption = null;
            if ("adopted".equals(r.getStatus())) {
                adoption = adoptionMapper.selectOne(
                    new QueryWrapper<DoctorAdoption>()
                        .eq("recommendation_id", r.getId())
                        .orderByDesc("adopted_at")
                        .last("LIMIT 1")
                );
            }
            Map<String, Object> reviewLink = reviewLink(r);

            Map<String, Object> card = new LinkedHashMap<>();
            card.put("recommendationId", String.valueOf(r.getId()));
            card.putAll(reviewLink);
            card.put("status", r.getStatus());
            card.put("handled", "adopted".equals(r.getStatus()));
            card.put("severity", inferSeverity(r));
            card.put("severityLabel", severityLabel(inferSeverity(r)));
            card.put("summary", inferSummary(r));
            card.put("decision", payloadText(r, "decision", "approve"));
            card.put("decisionLabel", payloadText(r, "decisionLabel", decisionLabel(payloadText(r, "decision", "approve"))));
            card.put("reason", payloadText(r, "reason", "详见药师审核意见。"));
            card.put("recommendation", payloadText(r, "recommendation", "请结合患者资料处理。"));
            card.put("evidenceSources", evidenceSourcesForCard(r));
            card.put("detail", review == null ? "—" : review.getRationale());
            card.put("pharmacistName", pharmName);
            card.put("pharmacistSignedAt", review == null ? null : review.getSignedAt());
            card.put("suggestedOrder", suggestedOrder);
            card.put("reviewedOrder", extractOrder(r.getCandidatePayload()));
            card.put("requiresOrder", !suggestedOrder.isEmpty());
            if (adoption != null) {
                card.put("adoptionId", String.valueOf(adoption.getId()));
                card.put("adoptedAt", adoption.getAdoptedAt());
                card.put("hisOrderId", adoption.getHisOrderId());
            }
            cards.add(card);

            // 链上加 entry：hooked
            if (!includeHistory && "confirmed".equals(r.getStatus())) {
                Map<String, Object> hookedPayload = new LinkedHashMap<>();
                hookedPayload.put("patientId", patientId);
                hookedPayload.put("encounterId", encounterId);
                chain.append(r.getId(), "hooked", "doctor", doctorUserId, null, null, hookedPayload);
            }
        }
        // 追加：住院诊查·药师审定建议（药师复核通过的报告 → 医生在 HIS「查看药师建议」看到）
        appendInpatientReviewCards(cards, patientIds, includeHistory);
        return Map.of("cards", cards);
    }

    /** 把已复核通过的住院诊查报告，按报告渲染成一张 CDS 建议卡（医生端 HIS 可见、可确认知晓）。 */
    private void appendInpatientReviewCards(List<Map<String, Object>> cards, List<Long> patientIds, boolean includeHistory) {
        if (patientIds == null || patientIds.isEmpty()) return;
        String inClause = patientIds.stream().map(x -> "?").collect(java.util.stream.Collectors.joining(","));
        List<Map<String, Object>> rows;
        try {
            rows = jdbc.queryForList(
                "SELECT r.id, r.advice_doctor_json, r.reviewer_name, r.reviewed_at, " +
                "  (SELECT mt.status FROM monitoring_task mt WHERE mt.review_report_id = r.id " +
                "     AND mt.task_type='consultation' ORDER BY mt.created_at DESC LIMIT 1) AS task_status " +
                "FROM inpatient_review_report r " +
                "WHERE r.status='approved' AND r.deleted_at IS NULL AND r.patient_id IN (" + inClause + ") " +
                "ORDER BY r.reviewed_at DESC LIMIT 20",
                patientIds.toArray());
        } catch (Exception e) { return; }
        for (Map<String, Object> row : rows) {
            Object reportId = row.get("id");
            String adviceJson = row.get("advice_doctor_json") == null ? "[]" : row.get("advice_doctor_json").toString();
            List<Map<String, Object>> advice;
            try { advice = om.readValue(adviceJson, new com.fasterxml.jackson.core.type.TypeReference<List<Map<String, Object>>>() {}); }
            catch (Exception ex) { advice = java.util.Collections.emptyList(); }
            if (advice.isEmpty()) continue;
            boolean handled = "handled".equals(row.get("task_status") == null ? null : row.get("task_status").toString());
            if (handled && !includeHistory) continue;
            StringBuilder rec = new StringBuilder();
            java.util.LinkedHashSet<String> drugs = new java.util.LinkedHashSet<>();
            int i = 0;
            for (Map<String, Object> a : advice) {
                i++;
                String action = str(a.get("action")), drug = str(a.get("drug")), reason = str(a.get("reason"));
                if (!drug.isEmpty()) drugs.add(drug);
                rec.append(i).append(". ");
                if (!action.isEmpty()) rec.append("【").append(action).append("】");
                if (!drug.isEmpty()) rec.append(drug).append(' ');
                rec.append(reason);
                if (i < advice.size()) rec.append('\n');
            }
            Map<String, Object> card = new LinkedHashMap<>();
            card.put("recommendationId", "ir-" + reportId);
            card.put("status", handled ? "adopted" : "confirmed");
            card.put("handled", handled);
            card.put("statusOnly", true);
            card.put("severity", "warning");
            card.put("severityLabel", "需处理");
            card.put("summary", "住院诊查·药师建议（" + advice.size() + " 条）");
            card.put("decision", "advice");
            card.put("decisionLabel", "用药调整建议");
            card.put("reason", "药师已完成住院诊查（六步整体用药分析）并复核通过，以下为给医生的用药调整建议。");
            card.put("recommendation", rec.toString());
            card.put("evidenceSources", new ArrayList<>());
            card.put("detail", rec.toString());
            card.put("pharmacistName", row.get("reviewer_name"));
            card.put("pharmacistSignedAt", row.get("reviewed_at"));
            card.put("suggestedOrder", Map.of());
            card.put("reviewedOrder", Map.of());
            card.put("requiresOrder", false);
            card.put("source", "inpatient_review");
            card.put("irDrugs", new ArrayList<>(drugs));  // 关联药品名清单 → HIS 给对应医嘱挂「药师建议」标
            cards.add(card);
        }
    }

    /** 医生在 HIS 对住院诊查建议「确认知晓」→ 把对应 consultation 待办标记 handled。 */
    @Transactional
    public Map<String, Object> adoptInpatientReview(Long reportId) {
        int n = jdbc.update(
            "UPDATE monitoring_task SET status='handled' " +
            "WHERE review_report_id = ? AND task_type='consultation' AND status <> 'handled'", reportId);
        return Map.of("ok", true, "adoptionId", "ir-" + reportId, "updated", n);
    }

    private static String str(Object o) { return o == null ? "" : o.toString().trim(); }

    private List<Long> candidatePatientIds(Long patientId) {
        LinkedHashSet<Long> ids = new LinkedHashSet<>();
        if (patientId != null) ids.add(patientId);
        if (patientId != null) {
            ids.addAll(jdbc.queryForList("""
                SELECT id
                  FROM cdr_patient
                 WHERE source_system = 'mock-his-dev'
                   AND (source_id = ? OR mrn = ?)
                 LIMIT 5
                """, Long.class, String.valueOf(patientId), "mock-his-dev:" + patientId));
        }
        return new ArrayList<>(ids);
    }

    private List<Long> candidateEncounterIds(Long encounterId) {
        LinkedHashSet<Long> ids = new LinkedHashSet<>();
        if (encounterId != null) ids.add(encounterId);
        if (encounterId != null) {
            ids.addAll(jdbc.queryForList("""
                SELECT id
                  FROM cdr_encounter
                 WHERE source_id = ?
                 LIMIT 5
                """, Long.class, "mock-his-dev:" + encounterId));
        }
        return new ArrayList<>(ids);
    }

    /**
     * 医生采纳：HIS 回调 → 入库 doctor_adoption + 改 rec status + 链上加 entry。
     */
    @Transactional
    public Map<String, Object> adopt(Long recommendationId, Long doctorUserId,
                                     OffsetDateTime adoptedAt, Long hisOrderId, Long hisPrescriptionId,
                                     String hisCallbackPayload, String callbackHmac, String ipHash) {
        AiRecommendation r = recMapper.selectById(recommendationId);
        if (r == null) throw new IllegalArgumentException("recommendation not found: " + recommendationId);
        if (!"confirmed".equals(r.getStatus())) {
            throw new IllegalStateException("recommendation not in confirmed state: " + r.getStatus());
        }
        // 找最新 confirm review
        PharmacistReview review = reviewMapper.selectOne(
            new QueryWrapper<PharmacistReview>()
                .eq("recommendation_id", r.getId())
                .eq("action", "confirm")
                .orderByDesc("signed_at")
                .last("LIMIT 1")
        );
        if (review == null) {
            throw new IllegalStateException("no pharmacist confirm review for rec " + recommendationId);
        }

        // 入库 adoption
        DoctorAdoption a = new DoctorAdoption();
        a.setId(idGen.nextId());
        a.setRecommendationId(recommendationId);
        a.setPharmacistReviewId(review.getId());
        a.setDoctorUserId(doctorUserId);
        a.setAdoptedAt(adoptedAt == null ? OffsetDateTime.now() : adoptedAt);
        a.setHisOrderId(hisOrderId);
        a.setHisPrescriptionId(hisPrescriptionId);
        a.setHisCallbackPayload(hisCallbackPayload);
        a.setCallbackHmac(callbackHmac);
        a.setIpHash(ipHash);
        adoptionMapper.insert(a);

        // 改 rec 状态
        r.setStatus("adopted");
        recMapper.updateById(r);
        jdbc.update("""
            UPDATE ai_recommendation
               SET status = 'superseded'
             WHERE id <> ?
               AND patient_id = ?
               AND encounter_id IS NOT DISTINCT FROM ?
               AND kind = ?
               AND status = 'confirmed'
            """, r.getId(), r.getPatientId(), r.getEncounterId(), r.getKind());

        // 链上加 entry: doctor_adopted（用 LinkedHashMap，Map.of 不允许 null value）
        Map<String, Object> chainPayload = new LinkedHashMap<>();
        chainPayload.put("adoptionId", a.getId());
        chainPayload.put("hisOrderId", hisOrderId);
        chainPayload.put("hisPrescriptionId", hisPrescriptionId);
        String headHash = chain.append(r.getId(), "doctor_adopted", "doctor", doctorUserId,
                ipHash, null, chainPayload);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("ok", true);
        out.put("adoptionId", a.getId());
        out.put("evidenceChainHead", headHash);
        return out;
    }

    /* ── 内部 helper ───────────────────────────────────────── */

    private String inferSeverity(AiRecommendation r) {
        JsonNode n = parse(r.getCandidatePayload());
        String decision = n != null && n.has("decision") ? n.get("decision").asText() : "";
        if ("reject".equals(decision) || "amend".equals(decision)) return "warning";
        return switch (Optional.ofNullable(r.getKind()).orElse("")) {
            case "配伍冲突", "抗菌选择" -> "warning";
            case "致死风险" -> "critical";
            default -> "info";
        };
    }

    private String severityLabel(String severity) {
        return switch (Optional.ofNullable(severity).orElse("")) {
            case "critical" -> "高危";
            case "warning" -> "需处理";
            default -> "一般提醒";
        };
    }

    private String inferSummary(AiRecommendation r) {
        JsonNode n = parse(r.getCandidatePayload());
        if (n != null && n.has("summary")) return n.get("summary").asText();
        return r.getKind() == null ? "AI 建议" : r.getKind() + "：请药师审核";
    }

    private String decisionLabel(String decision) {
        return switch (Optional.ofNullable(decision).orElse("")) {
            case "amend" -> "建议退改";
            case "reject" -> "不采纳 AI 建议";
            default -> "采纳 AI 建议";
        };
    }

    private String payloadText(AiRecommendation r, String field, String fallback) {
        JsonNode n = parse(r.getCandidatePayload());
        return n != null && n.has(field) && !n.get(field).asText().isBlank() ? n.get(field).asText() : fallback;
    }

    private Map<String, Object> extractSuggestedOrder(String payloadJson) {
        JsonNode n = parse(payloadJson);
        if (n == null) return Map.of();
        if (n.has("requiresOrder") && !n.get("requiresOrder").asBoolean(false)) return Map.of();
        String decision = n.has("decision") ? n.get("decision").asText() : "";
        if ("approve".equals(decision)) return Map.of();
        return extractOrder(payloadJson);
    }

    private Map<String, Object> extractOrder(String payloadJson) {
        JsonNode n = parse(payloadJson);
        if (n == null) return Map.of();
        Map<String, Object> out = new LinkedHashMap<>();
        for (String k : new String[]{"drug", "spec", "dose", "unit", "route", "frequency"}) {
            if (n.has(k)) out.put(k, n.get(k).asText());
        }
        return out;
    }

    private Map<String, Object> reviewLink(AiRecommendation r) {
        JsonNode payload = parse(r.getCandidatePayload());
        if (payload == null || !payload.has("reviewId")) return Map.of();
        Long reviewId = payload.get("reviewId").asLong();
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("reviewId", String.valueOf(reviewId));
        try {
            Map<String, Object> row = jdbc.queryForMap("""
                SELECT r.id,
                       r.medication_request_id,
                       r.source_id AS review_source_id,
                       mr.source_id AS medication_source_id
                  FROM prescription_review r
                  LEFT JOIN cdr_medication_request mr ON mr.id = r.medication_request_id
                 WHERE r.id = ?
                 LIMIT 1
                """, reviewId);
            out.put("medicationRequestId", text(row.get("medication_request_id")));
            String reviewSourceId = text(row.get("review_source_id"));
            String medicationSourceId = text(row.get("medication_source_id"));
            out.put("reviewSourceId", reviewSourceId);
            out.put("medicationSourceId", medicationSourceId);
            String sourceId = medicationSourceId.startsWith("mock-his-dev:") ? medicationSourceId : reviewSourceId;
            if (sourceId.startsWith("mock-his-dev:")) {
                out.put("sourceOrderId", sourceId.substring("mock-his-dev:".length()));
            }
        } catch (Exception ignored) {
            // 旧数据或非 PPI 推荐可能没有对应审方单，CDS 卡片仍可展示。
        }
        return out;
    }

    private List<Map<String, Object>> evidenceSourcesForCard(AiRecommendation r) {
        JsonNode payload = parse(r.getCandidatePayload());
        List<Map<String, Object>> direct = evidenceSourcesFromNode(payload == null ? null : payload.get("evidenceSources"));
        if (!direct.isEmpty()) return direct;
        if (payload == null || !payload.has("reviewId")) return List.of();
        try {
            Long reviewId = payload.get("reviewId").asLong();
            String findingsJson = jdbc.queryForObject("""
                SELECT ppi_findings_json
                  FROM ppi_review_workflow
                 WHERE review_id = ?
                 ORDER BY updated_at DESC
                 LIMIT 1
                """, String.class, reviewId);
            JsonNode findings = parse(findingsJson);
            if (findings == null || !findings.isArray()) return List.of();
            List<Map<String, Object>> out = new ArrayList<>();
            for (JsonNode finding : findings) {
                out.addAll(evidenceSourcesFromNode(finding.get("evidenceSources")));
                if (out.isEmpty() && finding.has("evidence")) {
                    out.addAll(evidenceSourcesFromNode(parse(finding.get("evidence").asText())));
                }
                if (out.size() >= 3) break;
            }
            return out.size() <= 3 ? out : out.subList(0, 3);
        } catch (Exception ignored) {
            return List.of();
        }
    }

    private List<Map<String, Object>> evidenceSourcesFromNode(JsonNode node) {
        if (node == null || !node.isArray()) return List.of();
        List<Map<String, Object>> out = new ArrayList<>();
        for (JsonNode item : node) {
            if (!item.isObject()) continue;
            Map<String, Object> row = om.convertValue(item, new TypeReference<LinkedHashMap<String, Object>>() {});
            String quote = text(row.get("quote"));
            String sourceName = firstNonBlank(
                text(row.get("sourceName")),
                text(row.get("docTitle")),
                text(row.get("doc_title")),
                text(row.get("doc_id")),
                text(row.get("source_type"))
            );
            if ("—".equals(quote) && "—".equals(sourceName)) continue;
            out.add(row);
            if (out.size() >= 3) break;
        }
        return out;
    }

    private String firstNonBlank(String... values) {
        for (String value : values) {
            if (value != null && !value.isBlank() && !"—".equals(value)) return value;
        }
        return "—";
    }

    private String text(Object value) {
        if (value == null) return "—";
        String s = String.valueOf(value).trim();
        return s.isBlank() ? "—" : s;
    }

    private JsonNode parse(String json) {
        try { return json == null ? null : om.readTree(json); } catch (Exception e) { return null; }
    }
}
