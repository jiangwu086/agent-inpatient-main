package cn.chocwell.inpatient.agent.mapper;

import cn.chocwell.inpatient.agent.entity.AgentExecutionContextLog;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;
import java.util.Map;

@Mapper
public interface AgentExecutionContextLogMapper extends BaseMapper<AgentExecutionContextLog> {
    List<Map<String, Object>> selectByExecution(@Param("executionId") Long executionId);

    int insertLog(AgentExecutionContextLog log);
}
