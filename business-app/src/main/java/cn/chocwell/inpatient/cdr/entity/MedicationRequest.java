package cn.chocwell.inpatient.cdr.entity;

import cn.chocwell.inpatient.common.entity.BaseEntity;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

@Data
@EqualsAndHashCode(callSuper = true)
@TableName("cdr_medication_request")
public class MedicationRequest extends BaseEntity {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long patientId;
    private Long encounterId;
    private String drugCode;
    private String drugName;
    private String atcCode;
    private String nrcmCode;
    private BigDecimal dosage;
    private String dosageUnit;
    private String frequency;
    private String route;
    private Integer durationDays;
    private OffsetDateTime startAt;
    private OffsetDateTime endAt;
    private String status;
    private Long prescriberId;
    private String prescriberName;
    private Boolean reviewRequired;
    private String reviewStatus;
    private String note;

    @TableField(exist = false)
    private String extensionJson;

    private String sourceSystem;
    private String sourceId;
    private OffsetDateTime syncedAt;
    private String syncVersion;
}
