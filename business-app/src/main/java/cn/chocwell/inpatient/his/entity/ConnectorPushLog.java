package cn.chocwell.inpatient.his.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

/**
 * outbox push log。worker 扫描 status=failed AND retry_count<5 重试。
 */
@Data
@TableName("connector_push_log")
public class ConnectorPushLog {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long connectorId;
    private String resourceType;
    private Long resourceId;

    private String endpointPath;
    private String requestMethod;

    @TableField(exist = false)
    private String requestPayload;         // JSONB
    @TableField(exist = false)
    private String requestHeaders;         // JSONB

    private OffsetDateTime requestSentAt;

    private Integer responseStatus;
    private String responseBody;
    private OffsetDateTime responseReceivedAt;
    private Integer durationMs;

    private String status;                 // queued / sending / sent / acked / retrying / failed / dead
    private Integer retryCount;
    private OffsetDateTime nextRetryAt;
    private String lastError;

    private OffsetDateTime createdAt;
    private Long orgId;
}
