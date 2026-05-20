package cn.chocwell.inpatient.settings.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("sys_alert")
public class SysAlert {
    @TableId(type = IdType.AUTO)
    private Long id;
    private String alertName;
    private String source;
    private String level;
    private String component;
    private String message;
    private String labelsJson;
    private OffsetDateTime firedAt;
    private OffsetDateTime ackedAt;
    private Long ackedBy;
    private String ackComment;
    private OffsetDateTime resolvedAt;
    private Long resolvedBy;
    private String resolution;
    private String status;
    private String prometheusAlertId;
    private Integer notifyCount;
    private Long orgId;
}
