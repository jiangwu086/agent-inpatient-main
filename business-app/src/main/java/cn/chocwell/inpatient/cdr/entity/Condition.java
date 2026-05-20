package cn.chocwell.inpatient.cdr.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableLogic;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDate;
import java.time.OffsetDateTime;

@Data
@TableName("cdr_condition")
public class Condition {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long patientId;
    private Long encounterId;
    private String icd10Code;
    private String icd10Label;
    private String sourceCode;
    private String sourceLabel;
    private String category;
    private String status;
    private LocalDate onsetDate;
    private OffsetDateTime recordedAt;

    @TableField(exist = false)
    private String extensionJson;

    private String sourceSystem;
    private OffsetDateTime syncedAt;
    private String syncVersion;

    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
    @TableLogic
    private OffsetDateTime deletedAt;
}
