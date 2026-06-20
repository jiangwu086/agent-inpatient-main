package cn.chocwell.inpatient.workbench.dto;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
public class AdrReportDto {
    private Long id;
    @NotNull(message = "patientId 必填")
    private Long patientId;
    private Long medicationRequestId;
    private Long drugId;
    private String drugName;
    private String suspectedDrug;
    private String reactionDesc;
    private String reactionType;
    private OffsetDateTime reactionOnsetAt;
    private String severity;
    private String causality;
    private String association;
    private Integer naranjoScore;
    private Long reporterId;
    private OffsetDateTime reportedAt;
    private String status;
    private Boolean followUpRequired;
    private Long deptId;
}
