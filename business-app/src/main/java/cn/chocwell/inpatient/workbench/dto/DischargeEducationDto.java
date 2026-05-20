package cn.chocwell.inpatient.workbench.dto;

import lombok.Data;

import java.time.OffsetDateTime;

@Data
public class DischargeEducationDto {
    private Long id;
    private Long patientId;
    private Long encounterId;
    private String targetEducationLevel;
    private String language;
    private String dispatchStatus;
    private String dispatchChannel;
    private OffsetDateTime sentAt;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
    private Boolean patientAcknowledged;
}
