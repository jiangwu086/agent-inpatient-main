package cn.chocwell.inpatient.cdr.dto;

import lombok.Data;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

@Data
public class PatientMedicationDto {
    private Long id;
    private String drug;
    private String spec;
    private String dose;
    private String freq;
    private String route;
    private OffsetDateTime startedAt;
    private OffsetDateTime stoppedAt;
    private String type;          // long_term / temp
    private String prescriber;
    private String purpose;
    private Boolean isAntibiotic;
    private Boolean isAnticoagulant;
    private Boolean isHighRisk;
    private String aiFlag;        // RiskLevel
    private String aiNote;
    // 原始字段
    private BigDecimal dosage;
    private String dosageUnit;
    private String drugCode;
    private String atcCode;
    private String status;
    private String reviewStatus;
}
