package cn.chocwell.inpatient.agent.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("agent_execution_step")
public class AgentExecutionStep {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long executionId;
    private String stepKey;
    private String stepType;          // agent / skill / llm / rag / branch
    private String stepName;
    private Integer stepIndex;
    private String status;
    private OffsetDateTime startedAt;
    private OffsetDateTime endedAt;
    private Long durationMs;
    private String errorMessage;
    private Integer tokensIn;
    private Integer tokensOut;
    private String model;
    private String notes;

    @TableField(exist = false)
    private String inputJson;
    @TableField(exist = false)
    private String outputJson;
}
