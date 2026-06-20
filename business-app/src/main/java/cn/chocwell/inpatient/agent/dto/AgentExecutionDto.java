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
    /** 药师决策：approve / revise / reject，未决策为 null */
    private String decision;
    private Long decisionBy;
    private String decisionByName;
    private OffsetDateTime decisionAt;
    private String decisionReason;
    /** 患者 id（供前端按患者过滤；过去 patient 字段只有 name/mrn）*/
    private Long patientId;
    /** 智能体类别（供前端 ReportCard 兼容老 PatientAgentRun 结构）*/
    private String agentCategory;
}
