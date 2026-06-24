package cn.chocwell.inpatient.workbench.dto;

import lombok.Data;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;

@Data
public class TodoTaskDto {
    private Long id;
    private String type;
    private String source;
    private String title;
    private String description;
    private String riskLevel;
    private String patientName;
    private String bedNo;
    private String patientMrn;
    private String deptName;
    private String primaryDiagnosis;
    private String attendingPhysician;
    private Long medicationRequestId;
    private String medicationStatus;
    private OffsetDateTime medicationEndedAt;
    private OffsetDateTime medicationDeletedAt;
    private OffsetDateTime createdAt;
    private OffsetDateTime slaDueAt;
    private String status;
    private String assignedTo;
    private String link;
    private List<Map<String, Object>> origins;
}
