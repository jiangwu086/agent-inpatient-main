package cn.chocwell.inpatient.prompt.dto;

import lombok.Data;

import java.util.List;
import java.util.Map;

@Data
public class PromptTestCaseDto {
    private String id;
    private String name;
    private String description;
    private Map<String, String> input;
    private List<String> expectedKeywords;
}
