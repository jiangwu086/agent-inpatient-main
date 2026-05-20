package cn.chocwell.inpatient.agent.mapper;

import cn.chocwell.inpatient.agent.entity.AgentGroup;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.Map;

@Mapper
public interface AgentGroupMapper extends BaseMapper<AgentGroup> {
    IPage<Map<String, Object>> selectGroupPage(IPage<Map<String, Object>> page,
                                               @Param("q") String q,
                                               @Param("status") String status);

    Map<String, Object> selectGroupDetail(@Param("id") Long id);

    int insertGroup(AgentGroup g);

    int updateGroup(AgentGroup g);
}
