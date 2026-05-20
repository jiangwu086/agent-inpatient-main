package cn.chocwell.inpatient.cdr.dto;

import lombok.Data;

import java.time.OffsetDateTime;

@Data
public class EncounterDto {
    private Long id;
    private Long patientId;
    private String encounterClass;
    private String status;
    private Long admitDeptId;
    private Long currentDeptId;
    private String bedNo;
    private String hospitalizationNo;
    private OffsetDateTime admittedAt;
    private OffsetDateTime dischargedAt;
    private Integer lengthOfStayDays;
    private String admitDiagnosis;
    private String chiefComplaint;
    private String dischargeSummary;
}
