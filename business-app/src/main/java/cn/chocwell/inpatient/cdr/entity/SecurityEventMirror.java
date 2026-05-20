package cn.chocwell.inpatient.cdr.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("sys_security_event_mirror")
public class SecurityEventMirror {
    @TableId(type = IdType.AUTO)
    private Long id;
    private OffsetDateTime occurredAt;
    private String eventType;
    private String severity;
    private String source;
    private Long userId;
    private String ip;
    private String description;
    /** JSONB - String 接 */
    private String detailJson;
    private String sourceSystem;
    private OffsetDateTime syncedAt;
    private Long orgId;
}
