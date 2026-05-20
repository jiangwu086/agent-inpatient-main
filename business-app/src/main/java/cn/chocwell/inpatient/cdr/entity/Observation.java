package cn.chocwell.inpatient.cdr.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableLogic;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

@Data
@TableName("cdr_observation")
public class Observation {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long patientId;
    private Long encounterId;
    private String code;
    private String label;
    private String category;
    private BigDecimal valueQuantity;
    private String valueUnit;
    private String valueString;
    private BigDecimal referenceRangeLow;
    private BigDecimal referenceRangeHigh;
    private String abnormalFlag;
    private OffsetDateTime observedAt;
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
