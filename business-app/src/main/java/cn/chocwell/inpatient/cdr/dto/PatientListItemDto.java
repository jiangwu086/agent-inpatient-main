package cn.chocwell.inpatient.cdr.dto;

import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;

/**
 * 患者列表项（精简版，对齐前端 Patient 的子集字段）。
 */
@Data
public class PatientListItemDto {
    private Long id;
    private String mrn;
    private String hzNo;            // 住院号
    private String name;
    private String gender;
    private Integer age;
    private LocalDate birthDate;
    private String bedNo;
    private String deptName;
    private OffsetDateTime admittedAt;
    private Integer lengthOfStayDays;
    private String primaryDiagnosis;
    /** 结构化当前诊断拼接（icd10_label / 分隔）— 群组筛选用，自由文本 primaryDiagnosis 不一定含正式术语 */
    private String diagnosesText;
    private String riskLevel;
    private Integer aiAlerts;
    private List<String> tags;
    private BigDecimal heightCm;
    private BigDecimal weightKg;
    private String admissionRoute;
    private String insuranceType;
}
