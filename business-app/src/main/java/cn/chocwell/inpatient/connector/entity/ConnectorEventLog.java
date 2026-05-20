package cn.chocwell.inpatient.connector.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("connector_event_log")
public class ConnectorEventLog {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long connectorId;
    private OffsetDateTime ts;
    private String level;           // info / warning / critical
    private String eventType;
    private String resourceType;
    private String resourceId;
    private String message;

    @TableField(exist = false)
    private String rawPayload;

    private Long orgId;
}
