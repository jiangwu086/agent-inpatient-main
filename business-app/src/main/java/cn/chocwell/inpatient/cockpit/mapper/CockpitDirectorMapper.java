package cn.chocwell.inpatient.cockpit.mapper;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

import java.util.List;
import java.util.Map;

@Mapper
public interface CockpitDirectorMapper {

    @Select("SELECT * FROM mv_cockpit_director WHERE org_id = #{orgId}")
    Map<String, Object> selectByOrg(Long orgId);

    /** 24h 内审方风险分布 */
    @Select("SELECT ai_risk_level AS level, count(*) AS cnt " +
            "FROM prescription_review " +
            "WHERE created_at::date = current_date AND deleted_at IS NULL " +
            "GROUP BY ai_risk_level")
    List<Map<String, Object>> todayReviewByRisk();

    /** Top5 智能体（本月） */
    @Select("SELECT a.name AS name, " +
            " coalesce(sum(s.invocations),0) AS calls, " +
            " CASE WHEN sum(s.invocations) > 0 THEN sum(s.accepted)::float / sum(s.invocations) ELSE 0 END AS accept_rate " +
            "FROM agent a " +
            "LEFT JOIN agent_daily_stat s ON s.agent_id = a.id " +
            "  AND s.stat_date >= date_trunc('month', current_date)::date " +
            "WHERE a.deleted_at IS NULL " +
            "GROUP BY a.id, a.name " +
            "ORDER BY calls DESC NULLS LAST LIMIT 5")
    List<Map<String, Object>> top5Agents();

    /** 当月不合理处方 top3 */
    @Select("SELECT 'irrational' AS type, count(*) AS cnt FROM prescription_review " +
            "WHERE created_at::date >= date_trunc('month', current_date)::date " +
            "  AND review_status IN ('amendment_requested','rejected') AND deleted_at IS NULL")
    List<Map<String, Object>> monthIrrationalTop();

    /** 严重 ADR 时间线（近 30 天） */
    @Select("SELECT created_at::date AS date, patient_id, suspected_drug AS drug, naranjo_score AS grade, status AS outcome " +
            "FROM adr_report WHERE created_at >= current_date - interval '30 days' " +
            "  AND severity IN ('severe','life_threatening') AND deleted_at IS NULL " +
            "ORDER BY created_at DESC LIMIT 20")
    List<Map<String, Object>> severeAdr30d();

    @Update("REFRESH MATERIALIZED VIEW CONCURRENTLY mv_cockpit_director")
    void refreshConcurrently();

    @Update("REFRESH MATERIALIZED VIEW mv_cockpit_director")
    void refreshFull();
}
