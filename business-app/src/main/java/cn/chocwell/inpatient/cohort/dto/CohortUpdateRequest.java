package cn.chocwell.inpatient.cohort.dto;

import lombok.Data;

@Data
public class CohortUpdateRequest {
    private String name;
    private String description;
    private String visibility;
    private String refreshCron;
}
