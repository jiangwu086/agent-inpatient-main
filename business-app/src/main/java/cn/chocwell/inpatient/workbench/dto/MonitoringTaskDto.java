package cn.chocwell.inpatient.workbench.dto;

import lombok.Data;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;

@Data
public class MonitoringTaskDto {
    private Long id;
    private Long patientId;
    private String patientName;
    private String patientMrn;
    private String bedNo;
    private Long deptId;
    private String deptName;
    private String taskType;
    private String title;
    private String description;
    private String riskLevel;
    private String status;
    private Long assignedTo;
    private OffsetDateTime slaDueAt;
    private OffsetDateTime createdAt;
    private OffsetDateTime handledAt;
    private Long handledBy;
    private String handlerNote;
    private List<Map<String, Object>> origins;
}
