package cn.chocwell.inpatient.agent.dto;

import lombok.Data;

import java.time.OffsetDateTime;

@Data
public class PatientAgentRunDto {
    private Long id;
    private Long patientId;
    private Long agentId;
    private String agentName;
    private String agentCategory;
    private String stage;
    private String riskLevel;
    private String status;           // success / attention / pending / failed
    private OffsetDateTime recordedAt;
    private OffsetDateTime reviewedAt;
    private String reviewerName;
    private String title;
    private String summary;
}
