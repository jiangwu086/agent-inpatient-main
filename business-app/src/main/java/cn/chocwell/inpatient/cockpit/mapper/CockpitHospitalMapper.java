package cn.chocwell.inpatient.cockpit.mapper;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

import java.util.List;
import java.util.Map;

@Mapper
public interface CockpitHospitalMapper {

    @Select("SELECT * FROM mv_cockpit_hospital WHERE org_id = #{orgId}")
    Map<String, Object> selectByOrg(Long orgId);

    /** 病区床位热力图 */
    @Select("SELECT coalesce(dept_name, ward_code) AS ward, total_beds AS total, occupied_beds AS used, " +
            " occupancy_pct AS rate " +
            "FROM cdr_ward_status_daily WHERE date = current_date " +
            "ORDER BY occupancy_pct DESC NULLS LAST LIMIT 20")
    List<Map<String, Object>> wardHeat();

    /** 30 天 admission / discharge / bed_rate */
    @Select("SELECT date, sum(admissions) AS admissions, sum(discharges) AS discharges, " +
            " avg(occupancy_pct) AS bed_rate " +
            "FROM cdr_ward_status_daily WHERE date >= current_date - interval '30 days' " +
            "GROUP BY date ORDER BY date")
    List<Map<String, Object>> ops30dTrend();

    /** 各科室药学工作量（本月，按 prescription_review） */
    @Select("SELECT dept_id, count(*) AS workload FROM prescription_review " +
            "WHERE created_at >= date_trunc('month', current_date) AND deleted_at IS NULL " +
            "GROUP BY dept_id ORDER BY workload DESC LIMIT 6")
    List<Map<String, Object>> deptWorkload();

    /** 连接器健康 */
    @Select("SELECT code, name, status, success_rate FROM connector_source WHERE deleted_at IS NULL " +
            "ORDER BY status, code")
    List<Map<String, Object>> connectorHealth();

    /** 30 天严重安全事件 */
    @Select("SELECT event_type AS type, count(*) AS cnt, severity " +
            "FROM sys_security_event_mirror WHERE occurred_at >= current_date - interval '30 days' " +
            "GROUP BY event_type, severity ORDER BY cnt DESC LIMIT 10")
    List<Map<String, Object>> securityEvents30d();

    /** 合规事件 30 天 */
    @Select("SELECT category, event_type, sum(count_value) AS cnt, " +
            " sum(CASE WHEN passed THEN count_value ELSE 0 END) AS passed " +
            "FROM cdr_compliance_event WHERE date >= current_date - interval '30 days' " +
            "GROUP BY category, event_type")
    List<Map<String, Object>> compliance30d();

    /** 库存周转（最新） */
    @Select("SELECT avg(turnover_days) AS avg_days, sum(near_expiry_value_cents) AS near_expiry_cents " +
            "FROM cdr_inventory_turnover WHERE date >= current_date - interval '7 days'")
    Map<String, Object> inventoryTurnover();

    @Update("REFRESH MATERIALIZED VIEW CONCURRENTLY mv_cockpit_hospital")
    void refreshConcurrently();

    @Update("REFRESH MATERIALIZED VIEW mv_cockpit_hospital")
    void refreshFull();
}
