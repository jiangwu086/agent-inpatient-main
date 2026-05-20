package cn.chocwell.inpatient.cohort.dto;

import lombok.Data;

@Data
public class CohortRuleConditionDto {
    private Long id;
    private String field;
    private String fieldDetail;
    private String operator;     // = / != / > / < / >= / <= / in / not_in / within / contains / starts_with
    private Object value;        // 可标量 / 数组 / 区间
    private String logicOp;      // AND / OR
    private Integer sortOrder;
}
