package cn.chocwell.inpatient.audit.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

/**
 * 数据访问日志（read 操作落库，按月分区）。
 * 区别于 audit_log（动作 / 写操作审计），audit_data_access 专门审计敏感数据查阅。
 */
@Data
@TableName(value = "audit_data_access", autoResultMap = true)
public class DataAccessLog {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long userId;
    private String username;
    private String action;
    private String resourceType;
    private String resourceId;
    private Long patientId;
    private String sensitivityLevel;
    private String ip;
    private String userAgent;
    private String requestUri;
    private String traceId;
    private OffsetDateTime accessedAt;
    private Long orgId;
}
