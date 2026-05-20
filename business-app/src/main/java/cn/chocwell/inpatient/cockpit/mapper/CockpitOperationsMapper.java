package cn.chocwell.inpatient.cockpit.mapper;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

import java.util.List;
import java.util.Map;

@Mapper
public interface CockpitOperationsMapper {

    @Select("SELECT * FROM mv_cockpit_operations WHERE org_id = #{orgId}")
    Map<String, Object> selectByOrg(Long orgId);

    /** 30 天调用趋势（按 agent） */
    @Select("SELECT stat_date AS date, agent_id, invocations " +
            "FROM agent_daily_stat WHERE stat_date >= current_date - interval '30 days' " +
            "ORDER BY stat_date, agent_id")
    List<Map<String, Object>> callTrend30d();

    /** agent 本月采纳率 */
    @Select("SELECT a.name AS name, sum(s.invocations) AS calls, " +
            " CASE WHEN sum(s.invocations) > 0 THEN sum(s.accepted)::float / sum(s.invocations) ELSE 0 END AS accept_rate " +
            "FROM agent a LEFT JOIN agent_daily_stat s ON s.agent_id = a.id " +
            " AND s.stat_date >= date_trunc('month', current_date)::date " +
            "WHERE a.deleted_at IS NULL GROUP BY a.id, a.name ORDER BY calls DESC NULLS LAST LIMIT 20")
    List<Map<String, Object>> agentAccept();

    /** Skill Top10（本月） */
    @Select("SELECT sk.name AS name, sum(d.invocations) AS calls, " +
            " CASE WHEN sum(d.invocations) > 0 THEN sum(d.failed)::float / sum(d.invocations) ELSE 0 END AS error_rate " +
            "FROM skill sk LEFT JOIN skill_daily_stat d ON d.skill_id = sk.id " +
            " AND d.stat_date >= date_trunc('month', current_date)::date " +
            "WHERE sk.deleted_at IS NULL GROUP BY sk.id, sk.name ORDER BY calls DESC NULLS LAST LIMIT 10")
    List<Map<String, Object>> skillTop();

    /** Connector 7d sparkline */
    @Select("SELECT code, name, success_rate FROM connector_source WHERE deleted_at IS NULL")
    List<Map<String, Object>> connectors();

    /** 告警分级统计 */
    @Select("SELECT level, count(*) AS cnt FROM sys_alert WHERE status = 'active' GROUP BY level")
    List<Map<String, Object>> alertCounts();

    /** Token 7 天趋势 */
    @Select("SELECT stat_date AS date, sum(tokens_in_total) AS tin, sum(tokens_out_total) AS tout " +
            "FROM agent_daily_stat WHERE stat_date >= current_date - interval '7 days' " +
            "GROUP BY stat_date ORDER BY stat_date")
    List<Map<String, Object>> tokenTrend7d();

    @Update("REFRESH MATERIALIZED VIEW CONCURRENTLY mv_cockpit_operations")
    void refreshConcurrently();

    @Update("REFRESH MATERIALIZED VIEW mv_cockpit_operations")
    void refreshFull();
}
