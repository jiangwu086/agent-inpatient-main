package cn.chocwell.inpatient.cohort.dto;

import lombok.Data;
import lombok.EqualsAndHashCode;

import java.util.List;

@Data
@EqualsAndHashCode(callSuper = true)
public class CohortDetailDto extends CohortDto {
    private List<CohortRuleConditionDto> conditions;
    private CohortSnapshotDto latestSnapshot;
}
