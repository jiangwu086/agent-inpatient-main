package cn.chocwell.inpatient.prompt.dto;

import lombok.Data;
import lombok.EqualsAndHashCode;

import java.util.List;

@Data
@EqualsAndHashCode(callSuper = true)
public class PromptTemplateDetailDto extends PromptTemplateDto {
    private List<PromptTestCaseDto> testCases;
}
