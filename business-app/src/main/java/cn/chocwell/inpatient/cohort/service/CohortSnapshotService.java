package cn.chocwell.inpatient.cohort.service;

import cn.chocwell.inpatient.cohort.entity.CohortRuleCondition;
import cn.chocwell.inpatient.cohort.entity.CohortSnapshot;
import cn.chocwell.inpatient.cohort.mapper.CohortMapper;
import cn.chocwell.inpatient.cohort.mapper.CohortMemberMapper;
import cn.chocwell.inpatient.cohort.mapper.CohortRuleConditionMapper;
import cn.chocwell.inpatient.cohort.mapper.CohortSnapshotMapper;
import cn.chocwell.inpatient.common.util.IdGenerator;
import cn.chocwell.inpatient.common.web.CurrentUserHolder;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.*;

/**
 * 群组快照计算：根据规则算成员 → 写入 cohort_member + cohort_snapshot + 更新 cohort 统计。
 */
@Service
public class CohortSnapshotService {

    private static final Logger log = LoggerFactory.getLogger(CohortSnapshotService.class);

    private final CohortRuleEvaluator evaluator;
    private final CohortRuleConditionMapper ruleMapper;
    private final CohortMemberMapper memberMapper;
    private final CohortSnapshotMapper snapshotMapper;
    private final CohortMapper cohortMapper;
    private final IdGenerator idGen;
    private final JdbcTemplate jdbc;
    private final ObjectMapper json = new ObjectMapper();

    public CohortSnapshotService(CohortRuleEvaluator evaluator,
                                 CohortRuleConditionMapper ruleMapper,
                                 CohortMemberMapper memberMapper,
                                 CohortSnapshotMapper snapshotMapper,
                                 CohortMapper cohortMapper,
                                 IdGenerator idGen,
                                 JdbcTemplate jdbc) {
        this.evaluator = evaluator;
        this.ruleMapper = ruleMapper;
        this.memberMapper = memberMapper;
        this.snapshotMapper = snapshotMapper;
        this.cohortMapper = cohortMapper;
        this.idGen = idGen;
        this.jdbc = jdbc;
    }

    @Transactional
    public CohortSnapshot refresh(Long cohortId) {
        if (cohortId == null) {
            throw new IllegalArgumentException("cohortId required");
        }
        List<CohortRuleCondition> rules = ruleMapper.listByCohort(cohortId);
        List<Long> patientIds = evaluator.evaluate(rules);

        // 重写成员（首版 dynamic 全量替换）
        memberMapper.deleteAllByCohort(cohortId);
        if (!patientIds.isEmpty()) {
            List<Map<String, Object>> rows = new ArrayList<>(patientIds.size());
            for (Long pid : patientIds) {
                Map<String, Object> r = new HashMap<>();
                r.put("id", idGen.nextId());
                r.put("patientId", pid);
                rows.add(r);
            }
            memberMapper.batchInsert(cohortId, rows);
        }

        // 计算风险分布（按 patient_ext.risk_level 统计）
        RiskCount rc = computeRiskCount(patientIds);

        // 写 snapshot
        CohortSnapshot s = new CohortSnapshot();
        s.setCohortId(cohortId);
        s.setSnapshotAt(OffsetDateTime.now());
        s.setMemberCount(patientIds.size());
        s.setRiskHigh(rc.high);
        s.setRiskMedium(rc.medium);
        s.setRiskLow(rc.low);
        s.setRiskUnknown(rc.unknown);
        try {
            s.setMembersJson(json.writeValueAsString(patientIds));
            s.setRuleSnapshotJson(json.writeValueAsString(rules));
        } catch (Exception e) {
            s.setMembersJson("[]");
            s.setRuleSnapshotJson("{}");
        }
        var cu = CurrentUserHolder.get();
        s.setCreatedBy(cu == null ? null : cu.getId());
        snapshotMapper.insertSnapshot(s);

        // 更新 cohort 统计 — UI 区分 normal 和 low，所以 4 + 1 个 key
        String dist;
        try {
            Map<String, Integer> m = new LinkedHashMap<>();
            m.put("high", rc.high);
            m.put("medium", rc.medium);
            m.put("low", rc.low);
            m.put("normal", rc.normal);
            m.put("unknown", rc.unknown);
            dist = json.writeValueAsString(m);
        } catch (Exception e) {
            dist = "{}";
        }
        cohortMapper.updateMemberStats(cohortId, patientIds.size(), dist, OffsetDateTime.now());
        return s;
    }

    private RiskCount computeRiskCount(List<Long> patientIds) {
        RiskCount rc = new RiskCount();
        if (patientIds.isEmpty()) return rc;
        try {
            // 用 IN (...) 避免 JDBC 数组绑定的方言差异
            StringBuilder placeholders = new StringBuilder();
            for (int i = 0; i < patientIds.size(); i++) {
                if (i > 0) placeholders.append(',');
                placeholders.append('?');
            }
            var rows = jdbc.queryForList(
                    "SELECT COALESCE(NULLIF(px.risk_level,''),'normal') AS rl, COUNT(*) AS cnt " +
                            " FROM cdr_patient p LEFT JOIN cdr_patient_ext px ON px.patient_id = p.id " +
                            " WHERE p.id IN (" + placeholders + ") GROUP BY 1",
                    patientIds.toArray());
            for (var row : rows) {
                String level = String.valueOf(row.get("rl"));
                int c = ((Number) row.get("cnt")).intValue();
                switch (level) {
                    case "high"   -> rc.high   += c;
                    case "medium" -> rc.medium += c;
                    case "low"    -> rc.low    += c;
                    case "normal" -> rc.normal += c;
                    default       -> rc.unknown += c;
                }
            }
        } catch (Exception e) {
            log.warn("risk count failed: {}", e.getMessage());
            rc.unknown = patientIds.size();
        }
        return rc;
    }

    /** 内部分布计数器 */
    public static class RiskCount {
        public int high;
        public int medium;
        public int low;
        public int normal;
        public int unknown;
    }
}
