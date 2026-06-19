package cn.chocwell.inpatient.agent.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.*;

/**
 * 本土合理用药知识库查询服务
 * ────────────────────────────────────────────────
 * 住院诊查 step2(禁忌)/step3(相互作用·配伍·重复) 的确定性底座。
 * 因 CDR 的 atc_code 普遍为空，按【中文药名关键词子串】匹配 kb_* 表。
 * 命中即为知识库确认（source=知识库），区别于 LLM 推断。
 */
@Service
public class MedicationKbService {

    private final JdbcTemplate jdbc;

    public MedicationKbService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** 相互作用 / 注射剂配伍禁忌 / 给药顺序 —— 入参为去重后的在用药名 */
    public List<Map<String, Object>> checkInteractions(Collection<String> drugNames) {
        List<Map<String, Object>> out = new ArrayList<>();
        if (drugNames == null || drugNames.isEmpty()) return out;
        List<String> names = new ArrayList<>(new LinkedHashSet<>(drugNames));
        Set<String> seen = new HashSet<>();
        // 子串过滤下推到 SQL：只取「双方关键词都能匹配到患者在用药」的规则（库已上万条，禁止全表载入）
        String joined = String.join("|", names);
        List<Map<String, Object>> rules = jdbc.queryForList(
            "SELECT * FROM kb_drug_interaction WHERE " +
            "EXISTS (SELECT 1 FROM unnest(string_to_array(?, '|')) d WHERE d LIKE '%'||drug_a_kw||'%') AND " +
            "EXISTS (SELECT 1 FROM unnest(string_to_array(?, '|')) d WHERE d LIKE '%'||drug_b_kw||'%')",
            joined, joined);
        for (Map<String, Object> rule : rules) {
            String a = str(rule.get("drug_a_kw")), b = str(rule.get("drug_b_kw"));
            for (String da : names) {
                if (!da.contains(a)) continue;
                for (String db : names) {
                    if (da.equals(db) || !db.contains(b)) continue;
                    String key = da + "|" + db + "|" + rule.get("id");
                    String keyRev = db + "|" + da + "|" + rule.get("id");
                    if (!seen.add(key) || seen.contains(keyRev)) continue;
                    Map<String, Object> hit = new LinkedHashMap<>();
                    hit.put("drugA", da);
                    hit.put("drugB", db);
                    hit.put("kind", rule.get("kind"));
                    hit.put("mechanism", rule.get("mechanism"));
                    hit.put("management", rule.get("management"));
                    hit.put("severity", rule.get("severity"));
                    hit.put("needs_kb_check", false);
                    hit.put("source", str(rule.get("source")));
                    out.add(hit);
                }
            }
        }
        return out;
    }

    /** 禁忌（药-过敏 / 药-诊断）—— 命中需 药名关键词∈药 且 触发关键词∈过敏/诊断 */
    public List<Map<String, Object>> checkContraindications(
            Collection<String> drugNames, Collection<String> allergies, Collection<String> conditions) {
        List<Map<String, Object>> out = new ArrayList<>();
        if (drugNames == null || drugNames.isEmpty()) return out;
        List<String> names = new ArrayList<>(new LinkedHashSet<>(drugNames));
        for (Map<String, Object> rule : jdbc.queryForList("SELECT * FROM kb_contraindication")) {
            String drugKw = str(rule.get("drug_kw"));
            String trigType = str(rule.get("trigger_type"));
            String trigKw = str(rule.get("trigger_kw"));
            Collection<String> triggers = "allergy".equals(trigType) ? allergies : conditions;
            if (triggers == null) continue;
            boolean trigHit = triggers.stream().anyMatch(t -> t != null && t.contains(trigKw));
            if (!trigHit) continue;
            for (String d : names) {
                if (!d.contains(drugKw)) continue;
                Map<String, Object> hit = new LinkedHashMap<>();
                hit.put("drug", d);
                hit.put("issue", "allergy".equals(trigType) ? "过敏禁忌" : "禁忌");
                hit.put("verdict", "problem");
                hit.put("severity", rule.get("severity"));
                hit.put("evidence", str(rule.get("note")) + "（触发：" + trigKw + "）");
                hit.put("source", str(rule.get("source")));
                out.add(hit);
            }
        }
        return out;
    }

    /** 重复用药 —— 确定性：同一药名出现多条在用医嘱即疑似重复 */
    public List<Map<String, Object>> checkDuplicates(Collection<String> activeDrugNames) {
        List<Map<String, Object>> out = new ArrayList<>();
        if (activeDrugNames == null) return out;
        Map<String, Integer> counts = new LinkedHashMap<>();
        for (String n : activeDrugNames) {
            if (n == null || n.isBlank()) continue;
            counts.merge(n, 1, Integer::sum);
        }
        for (Map.Entry<String, Integer> e : counts.entrySet()) {
            if (e.getValue() <= 1) continue;
            Map<String, Object> dup = new LinkedHashMap<>();
            dup.put("drugs", List.of(e.getKey()));
            dup.put("count", e.getValue());
            dup.put("reason", "同一药品存在 " + e.getValue() + " 条在用医嘱，疑似重复用药");
            dup.put("source", "规则引擎");
            out.add(dup);
        }
        // 同类重复（不同药品同一治疗类别）—— 查库 kb_duplicate_pair
        List<String> names = new ArrayList<>(new LinkedHashSet<>(activeDrugNames));
        if (!names.isEmpty()) {
            String joined = String.join("|", names);
            for (Map<String, Object> rule : jdbc.queryForList(
                "SELECT drug_a_kw, drug_b_kw, reason, source FROM kb_duplicate_pair WHERE " +
                "EXISTS (SELECT 1 FROM unnest(string_to_array(?, '|')) d WHERE d LIKE '%'||drug_a_kw||'%') AND " +
                "EXISTS (SELECT 1 FROM unnest(string_to_array(?, '|')) d WHERE d LIKE '%'||drug_b_kw||'%')",
                joined, joined)) {
                String a = str(rule.get("drug_a_kw")), b = str(rule.get("drug_b_kw"));
                String da = names.stream().filter(n -> n.contains(a)).findFirst().orElse(null);
                String db = names.stream().filter(n -> n.contains(b) && !n.equals(da)).findFirst().orElse(null);
                if (da == null || db == null) continue;
                Map<String, Object> dup = new LinkedHashMap<>();
                dup.put("drugs", List.of(da, db));
                dup.put("reason", str(rule.get("reason")) + "（同类重复）");
                dup.put("source", str(rule.get("source")));
                out.add(dup);
            }
        }
        return out;
    }

    /** 注射剂溶媒适宜性提示 —— 查库 kb_solvent_rule */
    public List<Map<String, Object>> checkSolventNotes(Collection<String> drugNames) {
        List<Map<String, Object>> out = new ArrayList<>();
        if (drugNames == null || drugNames.isEmpty()) return out;
        List<String> names = new ArrayList<>(new LinkedHashSet<>(drugNames));
        String joined = String.join("|", names);
        for (Map<String, Object> rule : jdbc.queryForList(
            "SELECT drug_kw, note, source FROM kb_solvent_rule WHERE " +
            "EXISTS (SELECT 1 FROM unnest(string_to_array(?, '|')) d WHERE d LIKE '%'||drug_kw||'%')", joined)) {
            String kw = str(rule.get("drug_kw"));
            String d = names.stream().filter(n -> n.contains(kw)).findFirst().orElse(null);
            if (d == null) continue;
            Map<String, Object> note = new LinkedHashMap<>();
            note.put("drug", d);
            note.put("note", str(rule.get("note")));
            note.put("source", str(rule.get("source")));
            out.add(note);
        }
        return out;
    }

    private static String str(Object o) { return o == null ? "" : o.toString(); }
}
