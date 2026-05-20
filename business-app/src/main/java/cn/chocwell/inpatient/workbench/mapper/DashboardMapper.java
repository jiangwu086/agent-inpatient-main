package cn.chocwell.inpatient.workbench.mapper;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/**
 * 工作台聚合 dashboard：B2 实时聚合；B6/B7 物化进 wb_dashboard_summary_daily。
 */
@Mapper
public interface DashboardMapper {
    Map<String, Object> selectSummary(@Param("deptId") Long deptId,
                                      @Param("from") LocalDate from,
                                      @Param("to") LocalDate to);

    List<Map<String, Object>> selectWeeklyChart(@Param("deptId") Long deptId,
                                                @Param("from") LocalDate from,
                                                @Param("to") LocalDate to);
}
