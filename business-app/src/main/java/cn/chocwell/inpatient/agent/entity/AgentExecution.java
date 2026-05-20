package cn.chocwell.inpatient.agent.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("agent_execution")
public class AgentExecution {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long agentId;
    private Long agentVersionId;
    private Long agentGroupId;
    private String triggerType;          // event / cohort / manual / cron / retry / api
    private String triggerRef;
    private String triggerDetail;
    private Long triggerActorId;
    private String triggeredByName;
    private String agentName;
    private String agentVersionLabel;
    private Long patientId;
    private String patientName;
    private String patientMrn;
    private Long deptId;
    private String status;               // running / suspended / completed / failed / cancelled / timeout
    private OffsetDateTime startedAt;
    private OffsetDateTime endedAt;
    private Long durationMs;
    private String errorMessage;
    private String errorCode;
    private String errorStack;
    private Integer tokenUsageIn;
    private Integer tokenUsageOut;
    private Long tokensIn;
    private Long tokensOut;
    private Integer stepCount;
    private String workflowInstanceId;

    @TableField(exist = false)
    private String inputJson;
    @TableField(exist = false)
    private String outputJson;
}
