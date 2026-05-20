package cn.chocwell.inpatient.report.dto;

import lombok.Data;

@Data
public class ReportUpdateRequest {
    private String title;
    private String summary;
    private String version;
    private String deptName;
    private Long deptId;
}
