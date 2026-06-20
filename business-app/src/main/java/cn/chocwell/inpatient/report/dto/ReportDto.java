package cn.chocwell.inpatient.report.dto;

import lombok.Data;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;

@Data
public class ReportDto {
    private Long id;
    private String reportNo;
    private String title;
    private String type;
    private String version;
    private Long agentId;
    private String agentName;
    private Long patientId;
    private String patientName;
    private Long cohortId;
    private String cohortName;
    private Long deptId;
    private String deptName;
    private Long creatorId;
    private String creatorName;
    private String reviewerName;
    private OffsetDateTime reviewedAt;
    private String publisherName;
    private String status;
    private String summary;
    private Integer viewCount;
    private Integer downloadCount;
    private OffsetDateTime createdAt;
    private OffsetDateTime publishedAt;
    private List<Map<String, Object>> sections;
    private List<Map<String, Object>> audit;
    private List<Map<String, Object>> references;
}
