package cn.chocwell.inpatient.agent.mapper;

import cn.chocwell.inpatient.agent.entity.AgentGroupEdge;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;
import java.util.Map;

@Mapper
public interface AgentGroupEdgeMapper extends BaseMapper<AgentGroupEdge> {
    List<Map<String, Object>> selectByGroup(@Param("groupId") Long groupId);

    int deleteByGroup(@Param("groupId") Long groupId);
}
