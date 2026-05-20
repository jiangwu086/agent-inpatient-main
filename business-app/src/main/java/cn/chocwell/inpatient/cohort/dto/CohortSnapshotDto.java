package cn.chocwell.inpatient.cohort.dto;

import lombok.Data;

import java.time.OffsetDateTime;

@Data
public class CohortSnapshotDto {
    private Long id;
    private Long cohortId;
    private OffsetDateTime snapshotAt;
    private Integer memberCount;
    private Integer riskHigh;
    private Integer riskMedium;
    private Integer riskLow;
    private Integer riskUnknown;
}
