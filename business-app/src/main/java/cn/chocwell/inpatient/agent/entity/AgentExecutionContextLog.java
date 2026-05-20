package cn.chocwell.inpatient.agent.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("agent_execution_context_log")
public class AgentExecutionContextLog {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long executionId;
    private OffsetDateTime ts;
    private String action;
    private Long orgId;

    @TableField(exist = false)
    private String payloadJson;
}
