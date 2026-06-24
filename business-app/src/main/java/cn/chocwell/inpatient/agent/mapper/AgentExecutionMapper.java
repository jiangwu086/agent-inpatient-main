package cn.chocwell.inpatient.agent.mapper;

import cn.chocwell.inpatient.agent.entity.AgentExecution;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;

@Mapper
public interface AgentExecutionMapper extends BaseMapper<AgentExecution> {
    IPage<Map<String, Object>> selectExecutionPage(IPage<Map<String, Object>> page,
                                                   @Param("agentId") Long agentId,
                                                   @Param("status") String status,
                                                   @Param("triggerType") String triggerType,
                                                   @Param("patientId") Long patientId,
                                                   @Param("from") OffsetDateTime from,
                                                   @Param("to") OffsetDateTime to);

    Map<String, Object> selectExecutionDetail(@Param("id") Long id);

    int insertExecution(AgentExecution e);

    int updateExecution(AgentExecution e);

    int updateStatus(@Param("id") Long id, @Param("status") String status);

    List<Map<String, Object>> selectByPatient(@Param("patientId") Long patientId,
                                              @Param("limit") int limit);

    int softDelete(@Param("id") Long id);

    int setDecision(@Param("id") Long id,
                    @Param("decision") String decision,
                    @Param("decisionBy") Long decisionBy,
                    @Param("decisionByName") String decisionByName,
                    @Param("decisionReason") String decisionReason);
}
