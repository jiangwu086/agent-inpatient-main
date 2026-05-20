package cn.chocwell.inpatient.connector.dto;

import lombok.Data;

@Data
public class MappingFieldRuleDto {
    private String id;
    private String sourceField;
    private String sourceType;
    private String sample;
    private String targetField;
    private String targetType;
    private Boolean required;
    private String type;             // direct / value_map / dictionary / expression / llm_extract / constant
    private String transformation;
    private String defaultValue;
    private Double coverage;
    private String note;
}
