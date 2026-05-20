package cn.chocwell.inpatient.prompt.dto;

import lombok.Data;
import lombok.EqualsAndHashCode;

import java.util.List;
import java.util.Map;

@Data
@EqualsAndHashCode(callSuper = true)
public class PromptTemplateDetailDto extends PromptTemplateDto {
    private List<PromptVersionDto> versions;
    private List<Map<String, Object>> usedByAgents;
    private List<PromptTestCaseDto> testCases;
}
