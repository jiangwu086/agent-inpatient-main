package cn.chocwell.inpatient.cdr.dto;

import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;

/**
 * 患者详情 DTO（病案首页 + 当前 encounter + 概要）。
 * 子资源（vitals/labs/medications/...）按需通过子接口拉取，本 DTO 不一次返回全部。
 */
@Data
public class PatientDetailDto {
    // 人口学
    private Long id;
    private String mrn;
    private String hzNo;
    private String name;
    private String gender;
    private Integer age;
    private String ageUnit;
    private LocalDate birthDate;
    private String phone;
    private Map<String, String> emergencyContact;
    private String insuranceType;
    private String admissionRoute;

    // 入院信息
    private String bedNo;
    private String deptName;
    private Long currentDeptId;
    private Long currentEncounterId;
    private String attendingPhysician;
    private String resident;
    private OffsetDateTime admittedAt;
    private OffsetDateTime expectedDischargeAt;
    private Integer lengthOfStayDays;

    // vitals 入院
    private VitalsSnapshot vitals;

    // 病史
    private String chiefComplaint;
    private String presentIllness;
    private List<String> pastHistory;
    private List<String> surgicalHistory;
    private String bloodTransfusion;
    private String familyHistory;
    private Map<String, String> socialHistory;
    private String marriageHistory;

    // 过敏 / 诊断（概要：详情走子接口）
    private List<AllergyDetailDto> allergyDetails;
    private List<DiagnosisDto> admissionDiagnoses;
    private List<DiagnosisDto> currentDiagnoses;
    private List<DiagnosisDto> dischargeDiagnoses;

    // 子资源（按 patient_id 跨 encounter 聚合，前端右栏统计/列表用）
    private List<Map<String, Object>> medications;
    private List<Map<String, Object>> labResults;
    private List<Map<String, Object>> imagings;
    private List<Map<String, Object>> microbiology;
    private List<Map<String, Object>> progressNotes;
    private List<Map<String, Object>> intakeOutput;
    private List<Map<String, Object>> surgeries;

    // AI 评估
    private String riskLevel;
    private Integer aiAlerts;
    private List<String> tags;
    private String primaryDiagnosis;
    private BigDecimal heightCm;
    private BigDecimal weightKg;
    private BigDecimal bmi;

    @Data
    public static class VitalsSnapshot {
        private BigDecimal heightCm;
        private BigDecimal weightKg;
        private BigDecimal bmi;
        private BigDecimal t;
        private BigDecimal p;
        private BigDecimal r;
        private BigDecimal bpSys;
        private BigDecimal bpDia;
        private BigDecimal spo2;
    }
}
