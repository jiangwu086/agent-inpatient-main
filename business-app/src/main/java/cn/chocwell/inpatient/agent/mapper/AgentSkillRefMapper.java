package cn.chocwell.inpatient.agent.mapper;

import cn.chocwell.inpatient.agent.entity.AgentSkillRef;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;
import java.util.Map;

@Mapper
public interface AgentSkillRefMapper extends BaseMapper<AgentSkillRef> {
    List<Map<String, Object>> selectByAgent(@Param("agentId") Long agentId);

    int deleteAllByAgent(@Param("agentId") Long agentId);
}
