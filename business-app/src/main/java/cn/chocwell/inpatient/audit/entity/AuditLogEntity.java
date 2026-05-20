package cn.chocwell.inpatient.audit.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName(value = "audit_log", autoResultMap = true)
public class AuditLogEntity {
    @TableId(type = IdType.INPUT)
    private Long id;

    private Long userId;
    private String userName;
    private String userIp;
    private String userAgent;
    private String action;
    private String module;
    private String resourceType;
    private String resourceId;
    private Long patientId;
    /** JSONB 文本（写入时直接传 JSON 字符串，包装 ::jsonb 在 SQL 层处理） */
    private String detailJson;
    private String result;
    private String errorMessage;
    private String traceId;
    private OffsetDateTime occurredAt;
    private String category;
    private Boolean highRisk;
    private String sessionId;
    private Integer durationMs;
}
