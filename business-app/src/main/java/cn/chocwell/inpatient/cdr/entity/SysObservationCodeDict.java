package cn.chocwell.inpatient.cdr.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

/**
 * 体征 / 化验 code 字典（LOINC + 参考/危急范围）。
 */
@Data
@TableName("sys_observation_code_dict")
public class SysObservationCodeDict {
    @TableId(value = "code", type = IdType.INPUT)
    private String code;
    private String nameZh;
    private String nameEn;
    private String loinc;
    private String category;
    private String defaultUnit;
    private BigDecimal refLow;
    private BigDecimal refHigh;
    private BigDecimal criticalLow;
    private BigDecimal criticalHigh;
    private String note;
    private OffsetDateTime createdAt;
    private Long orgId;
}
