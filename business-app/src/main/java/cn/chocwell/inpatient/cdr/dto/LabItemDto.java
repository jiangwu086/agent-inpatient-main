package cn.chocwell.inpatient.cdr.dto;

import lombok.Data;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

@Data
public class LabItemDto {
    private String code;
    private String name;
    private String shortName;
    private Object value;         // number or string
    private String unit;
    private BigDecimal refLow;
    private BigDecimal refHigh;
    private String flag;          // high / low / critical / normal
    private OffsetDateTime measuredAt;
    private String panel;
    private String sampleType;
}
