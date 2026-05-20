package cn.chocwell.inpatient.agent.mapper;

import cn.chocwell.inpatient.agent.entity.AgentTriggerRule;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;
import java.util.Map;

@Mapper
public interface AgentTriggerRuleMapper extends BaseMapper<AgentTriggerRule> {
    List<Map<String, Object>> selectByAgent(@Param("agentId") Long agentId);

    int insertWithJson(AgentTriggerRule r);

    int updateWithJson(AgentTriggerRule r);
}
