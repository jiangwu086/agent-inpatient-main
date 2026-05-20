package cn.chocwell.inpatient.cdr.entity;

import cn.chocwell.inpatient.common.entity.BaseEntity;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;

@Data
@EqualsAndHashCode(callSuper = true)
@TableName("cdr_patient")
public class Patient extends BaseEntity {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long tenantId;
    private String mrn;
    private String name;
    private String namePinyin;
    private String idCardHash;
    private String idCardLast4;
    private String gender;
    private LocalDate birthDate;
    private String phoneEncrypted;
    private String addressEncrypted;
    private BigDecimal heightCm;
    private BigDecimal weightKg;
    private String ethnicity;
    private String maritalStatus;
    private String occupation;

    // JSONB 字段：用 String 接（MyBatis-Plus 默认 typeHandler 不识 JSONB）
    @TableField(exist = false)
    private String extensionJson;

    // 镜像层元数据
    private String sourceSystem;
    private String sourceId;
    private OffsetDateTime syncedAt;
    private String syncVersion;
}
