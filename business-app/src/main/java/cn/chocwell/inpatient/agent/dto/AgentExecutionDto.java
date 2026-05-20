package cn.chocwell.inpatient.agent.dto;

import lombok.Data;

import java.time.OffsetDateTime;

@Data
public class AgentExecutionDto {
    private String id;             // 前端类型是 string
    private Long agentId;
    private String agentName;
    private String agentVersion;
    private String trigger;        // manual / event / cron / api / cohort
    private String triggerDetail;
    private String triggeredBy;
    private String patientName;
    private String patientMrn;
    private OffsetDateTime startedAt;
    private Long durationMs;
    private String status;
    private Long tokensIn;
    private Long tokensOut;
    private Integer stepCount;
    private String errorMessage;
    private String errorCode;
}
