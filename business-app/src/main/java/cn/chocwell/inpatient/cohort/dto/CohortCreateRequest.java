package cn.chocwell.inpatient.cohort.dto;

import lombok.Data;

import java.util.List;

@Data
public class CohortCreateRequest {
    private String code;
    private String name;
    private String description;
    private String type;             // dynamic / static
    private String visibility;       // private / department / public
    private String refreshCron;
    private List<CohortRuleConditionDto> conditions;
}
