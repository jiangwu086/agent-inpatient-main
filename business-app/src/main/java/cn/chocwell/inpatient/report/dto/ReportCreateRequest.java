package cn.chocwell.inpatient.report.dto;

import lombok.Data;

import java.util.List;

@Data
public class ReportCreateRequest {
    private String title;
    private String type;
    private String version;
    private Long agentId;
    private String agentName;
    private Long patientId;
    private String patientName;
    private Long encounterId;
    private Long cohortId;
    private String cohortName;
    private Long deptId;
    private String deptName;
    private String summary;
    private List<ReportSectionDto> sections;
}
