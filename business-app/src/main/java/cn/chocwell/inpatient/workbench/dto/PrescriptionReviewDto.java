package cn.chocwell.inpatient.workbench.dto;

import lombok.Data;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;

@Data
public class PrescriptionReviewDto {
    private Long id;
    private Long patientId;
    private String patientName;
    private String patientMrn;
    private String bedNo;
    private String deptName;
    private Long deptId;
    private Long medicationRequestId;
    private String medicationStatus;
    private OffsetDateTime medicationEndedAt;
    private OffsetDateTime medicationDeletedAt;
    private String drugName;
    private String dosageText;
    private String prescriberName;
    private OffsetDateTime submittedAt;
    private OffsetDateTime createdAt;
    private String aiRiskLevel;
    private List<Map<String, Object>> aiFindings;
    private String aiSuggestion;
    private String reviewStatus;
    private String reviewerName;
    private Long reviewerId;
    private OffsetDateTime reviewedAt;
    private OffsetDateTime decidedAt;
    private String reviewerNote;
    private String decision;
    private OffsetDateTime slaDueAt;
    private Long aiAgentId;
    private String aiAgentVersion;
}
