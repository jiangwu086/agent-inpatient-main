package cn.chocwell.inpatient.connector.dto;

import lombok.Data;
import lombok.EqualsAndHashCode;

import java.util.List;

@Data
@EqualsAndHashCode(callSuper = true)
public class MappingRuleDetailDto extends MappingRuleDto {
    private List<MappingFieldRuleDto> fields;
    private List<MappingVersionDto> versionHistory;
    private String sampleInput;
    private String sampleOutput;
}
