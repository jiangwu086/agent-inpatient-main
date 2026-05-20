package cn.chocwell.inpatient.cdr.dto;

import lombok.Data;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

@Data
public class VitalSignsDto {
    private String code;
    private String label;
    private BigDecimal value;
    private String unit;
    private OffsetDateTime observedAt;
    private String abnormalFlag;
}
