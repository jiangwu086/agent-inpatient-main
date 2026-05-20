package cn.chocwell.inpatient.agent.mapper;

import cn.chocwell.inpatient.agent.entity.AgentExecutionStep;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;
import java.util.Map;

@Mapper
public interface AgentExecutionStepMapper extends BaseMapper<AgentExecutionStep> {
    List<Map<String, Object>> selectByExecution(@Param("executionId") Long executionId);

    int insertStep(AgentExecutionStep s);
}
