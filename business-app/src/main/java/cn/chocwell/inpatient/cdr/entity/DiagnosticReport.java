package cn.chocwell.inpatient.cdr.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableLogic;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("cdr_diagnostic_report")
public class DiagnosticReport {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long patientId;
    private Long encounterId;
    private String code;
    private String category;
    private String reportText;
    private String conclusion;
    private OffsetDateTime issuedAt;
    private String attachedDocUrl;
    private String sourceId;

    @TableField(exist = false)
    private String extensionJson;

    private String sourceSystem;
    private OffsetDateTime syncedAt;
    private String syncVersion;

    private OffsetDateTime createdAt;
    @TableLogic
    private OffsetDateTime deletedAt;
}
