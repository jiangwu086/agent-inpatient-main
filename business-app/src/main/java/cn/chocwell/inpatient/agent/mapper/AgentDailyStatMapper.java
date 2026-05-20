package cn.chocwell.inpatient.agent.mapper;

import cn.chocwell.inpatient.agent.entity.AgentDailyStat;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@Mapper
public interface AgentDailyStatMapper extends BaseMapper<AgentDailyStat> {
    List<Map<String, Object>> selectByAgentRange(@Param("agentId") Long agentId,
                                                 @Param("from") LocalDate from,
                                                 @Param("to") LocalDate to);

    List<Map<String, Object>> aggregateByDept(@Param("deptId") Long deptId,
                                              @Param("from") LocalDate from,
                                              @Param("to") LocalDate to);
}
