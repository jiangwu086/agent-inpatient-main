package cn.chocwell.inpatient.audit.dto;

import lombok.Data;

import java.time.OffsetDateTime;

@Data
public class AuditLogDto {
    private Long id;
    private OffsetDateTime occurredAt;
    private String userName;
    private String action;
    private String resourceType;
    private String resourceId;
    private String result;
    private String detail;
    private String category;
    private Boolean highRisk;
    private String ip;
    private String userAgent;
    private String sessionId;
    private String traceId;
    private Integer durationMs;
    private String errorMessage;
}
