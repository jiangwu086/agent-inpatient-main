package cn.chocwell.inpatient.skill.dto;

import lombok.Data;

import java.time.OffsetDateTime;

@Data
public class SkillInvocationDto {
    private Long id;
    private String invocationId;
    private Long skillId;
    private Long executionId;
    private String status;
    private OffsetDateTime invokedAt;
    private OffsetDateTime callbackAt;
    private Integer httpStatus;
    private Long durationMs;
    private String errorMessage;
}
