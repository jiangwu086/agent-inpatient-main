package cn.chocwell.inpatient.cohort.dto;

import lombok.Data;

import java.util.List;

@Data
public class CohortRuleSetRequest {
    private List<CohortRuleConditionDto> conditions;
}
