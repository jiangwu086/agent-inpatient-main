package cn.chocwell.inpatient.report.dto;

import lombok.Data;

import java.time.OffsetDateTime;

@Data
public class ReportAuditEventDto {
    private Long id;
    private String action;
    private Long byUserId;
    private String byUserName;
    private OffsetDateTime at;
    private String comment;
}
