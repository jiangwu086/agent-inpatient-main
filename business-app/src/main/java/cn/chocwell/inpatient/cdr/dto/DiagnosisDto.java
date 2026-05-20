package cn.chocwell.inpatient.cdr.dto;

import lombok.Data;

import java.time.OffsetDateTime;

@Data
public class DiagnosisDto {
    private Long id;
    private String code;     // ICD-10
    private String name;
    private Boolean primary;
    private String category; // primary / secondary / admission / discharge / current
    private String status;
    private OffsetDateTime addedAt;
}
