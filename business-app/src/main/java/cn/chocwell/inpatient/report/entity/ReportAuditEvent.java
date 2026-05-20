package cn.chocwell.inpatient.report.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("rpt_audit_event")
public class ReportAuditEvent {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long reportId;
    private String action;
    private Long byUserId;
    private String byUserName;
    private OffsetDateTime at;
    private String comment;

    @TableField(exist = false)
    private String metaJson;

    private Long orgId;
}
