package cn.chocwell.inpatient.agent.mapper;

import cn.chocwell.inpatient.agent.entity.AgentVersion;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;
import java.util.Map;

@Mapper
public interface AgentVersionMapper extends BaseMapper<AgentVersion> {
    List<Map<String, Object>> selectVersionList(@Param("agentId") Long agentId);

    Integer selectMaxVersion(@Param("agentId") Long agentId);

    int insertVersion(AgentVersion v);

    int updateCanaryPct(@Param("id") Long id, @Param("canaryPct") Integer canaryPct);

    int updatePublishedAt(@Param("id") Long id);
}
