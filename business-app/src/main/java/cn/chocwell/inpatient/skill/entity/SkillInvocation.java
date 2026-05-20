package cn.chocwell.inpatient.skill.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;
import java.util.UUID;

@Data
@TableName("skill_invocation")
public class SkillInvocation {
    @TableId(type = IdType.INPUT)
    private Long id;
    private UUID invocationId;
    private Long skillId;
    private Long agentExecutionId;
    private Long executionId;             // V28 alias
    private Long stepId;
    private String stepKey;
    private String status;
    private OffsetDateTime invokedAt;
    private OffsetDateTime callbackAt;
    private OffsetDateTime timeoutAt;
    private Integer retryCount;
    private String callbackSignature;
    private String errorMessage;
    private Integer httpStatus;
    private Long durationMs;

    @TableField(exist = false)
    private String inputJson;
    @TableField(exist = false)
    private String outputJson;
}
