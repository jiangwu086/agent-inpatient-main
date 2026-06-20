package cn.chocwell.inpatient.cohort.service;

import cn.chocwell.inpatient.cohort.entity.CohortRuleCondition;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.*;

/**
 * 把 cohort_rule_condition[] 翻译成 SQL → 算出 patient_id 集合。
 * <p>首版支持 5 个 field：dept / lab / med / age / gender。其余 jsonb 存但不进 SQL。
 * <p>所有用户输入走 JDBC PreparedStatement 参数，不拼字符串。
 */
@Component
public class CohortRuleEvaluator {

    private static final Logger log = LoggerFactory.getLogger(CohortRuleEvaluator.class);

    /** 首版支持的 field 集合 */
    public static final Set<String> SUPPORTED_FIELDS = Set.of(
            "dept", "lab", "med", "age", "gender", "diagnosis"
    );

    private final JdbcTemplate jdbc;
    private final ObjectMapper json = new ObjectMapper();

    public CohortRuleEvaluator(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /**
     * 根据条件列表算出当前匹配的 patient_id 集合。
     * 顶层默认 AND 组合。
     * @return 去重后 patient_id 列表
     */
    public List<Long> evaluate(List<CohortRuleCondition> conditions) {
        if (conditions == null || conditions.isEmpty()) {
            return Collections.emptyList();
        }
        List<String> whereSqls = new ArrayList<>();
        List<Object> params = new ArrayList<>();

        for (CohortRuleCondition c : conditions) {
            if (!SUPPORTED_FIELDS.contains(c.getField())) {
                // 跳过暂不支持的 field（合同：jsonb 存但不进 SQL）
                continue;
            }
            try {
                addCondition(c, whereSqls, params);
            } catch (Exception e) {
                log.warn("evaluate skip condition field={} op={} reason={}",
                        c.getField(), c.getOperator(), e.getMessage());
            }
        }

        StringBuilder sql = new StringBuilder(
                "SELECT DISTINCT p.id FROM cdr_patient p " +
                        "LEFT JOIN LATERAL ( " +
                        "  SELECT * FROM cdr_encounter ec WHERE ec.patient_id = p.id AND ec.deleted_at IS NULL " +
                        "  ORDER BY (ec.discharged_at IS NULL) DESC, ec.admitted_at DESC NULLS LAST LIMIT 1" +
                        ") e ON TRUE " +
                        "LEFT JOIN cdr_patient_ext px ON px.patient_id = p.id " +
                        "WHERE p.deleted_at IS NULL");

        if (!whereSqls.isEmpty()) {
            sql.append(" AND ").append(String.join(" AND ", whereSqls));
        }
        sql.append(" LIMIT 5000");
        try {
            return jdbc.queryForList(sql.toString(), Long.class, params.toArray());
        } catch (Exception e) {
            log.warn("cohort evaluate failed: {}", e.getMessage());
            return Collections.emptyList();
        }
    }

    private void addCondition(CohortRuleCondition c, List<String> wheres, List<Object> params) throws Exception {
        String field = c.getField();
        String op = c.getOperator();
        Object value = parseValue(c.getValueJson());
        switch (field) {
            case "dept" -> {
                // dept = '心内 ICU'：按 dept name 或 dept id（数字直查 id，否则 join name）
                if (value instanceof Number) {
                    wheres.add("e.current_dept_id = ?");
                    params.add(((Number) value).longValue());
                } else {
                    wheres.add("e.current_dept_id IN (SELECT id FROM iam_dept WHERE name = ?)");
                    params.add(String.valueOf(value));
                }
            }
            case "gender" -> {
                wheres.add("p.gender = ?");
                params.add(String.valueOf(value));
            }
            case "age" -> {
                // 年龄基于 birth_date 计算
                String numOp = sqlOperator(op);
                wheres.add("EXTRACT(YEAR FROM AGE(p.birth_date)) " + numOp + " ?");
                params.add(toBigDecimal(value));
            }
            case "lab" -> {
                // 取最近一条 cdr_observation 数值与之比较
                String detail = (c.getFieldDetail() == null ? "" : c.getFieldDetail()).toLowerCase(Locale.ROOT);
                String numOp = sqlOperator(op);
                wheres.add(
                        "EXISTS (SELECT 1 FROM cdr_observation o WHERE o.patient_id = p.id " +
                                "  AND LOWER(o.code) = ? AND o.value_quantity " + numOp + " ?)"
                );
                params.add(detail);
                params.add(toBigDecimal(value));
            }
            case "diagnosis" -> {
                // 诊断匹配：cdr_condition.icd10_label / source_label 或 cdr_encounter.admit_diagnosis
                // 默认 contains/eq → ILIKE %v%；不区分大小写，匹配中文/英文别名（如 CAP ↔ 社区获得性肺炎）
                String like = "%" + value + "%";
                wheres.add(
                        "(EXISTS (SELECT 1 FROM cdr_condition cc WHERE cc.patient_id = p.id " +
                                "  AND cc.status = 'active' " +
                                "  AND (cc.icd10_label ILIKE ? OR cc.source_label ILIKE ?)) " +
                                "OR e.admit_diagnosis ILIKE ?)"
                );
                params.add(like);
                params.add(like);
                params.add(like);
            }
            case "med" -> {
                // contains '抗菌药' → 关联 sys_atc_dict.is_antibiotic；其他 op 退化为 drug_name LIKE
                if ("contains".equalsIgnoreCase(op) && value != null
                        && value.toString().contains("抗菌")) {
                    wheres.add(
                            "EXISTS (SELECT 1 FROM cdr_medication_request mr " +
                                    "  WHERE mr.patient_id = p.id AND mr.status = 'active' " +
                                    "  AND mr.atc_code IN (SELECT atc_code FROM sys_atc_dict WHERE is_antibiotic = TRUE))"
                    );
                } else {
                    wheres.add(
                            "EXISTS (SELECT 1 FROM cdr_medication_request mr " +
                                    "  WHERE mr.patient_id = p.id AND mr.status = 'active' " +
                                    "  AND mr.drug_name LIKE ?)"
                    );
                    params.add("%" + value + "%");
                }
            }
            default -> { /* skip */ }
        }
    }

    private static String sqlOperator(String op) {
        return switch (op) {
            case "=", "!=", ">", "<", ">=", "<=" -> op;
            default -> "=";
        };
    }

    private Object parseValue(String valueJson) throws Exception {
        if (valueJson == null || valueJson.isBlank()) return null;
        // 试解析为标量或数组
        return json.readValue(valueJson, new TypeReference<Object>() {});
    }

    private static java.math.BigDecimal toBigDecimal(Object v) {
        if (v == null) return java.math.BigDecimal.ZERO;
        if (v instanceof Number n) return new java.math.BigDecimal(n.toString());
        try {
            return new java.math.BigDecimal(v.toString());
        } catch (NumberFormatException e) {
            return java.math.BigDecimal.ZERO;
        }
    }
}
