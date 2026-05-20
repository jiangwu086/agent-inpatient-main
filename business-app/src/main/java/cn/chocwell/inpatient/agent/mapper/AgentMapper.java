package cn.chocwell.inpatient.agent.mapper;

import cn.chocwell.inpatient.agent.entity.Agent;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.Map;

@Mapper
public interface AgentMapper extends BaseMapper<Agent> {
    IPage<Map<String, Object>> selectAgentPage(IPage<Map<String, Object>> page,
                                               @Param("q") String q,
                                               @Param("status") String status,
                                               @Param("businessCategory") String businessCategory,
                                               @Param("ownerUserId") Long ownerUserId,
                                               @Param("stage") String stage);

    Map<String, Object> selectAgentDetail(@Param("id") Long id);
}
