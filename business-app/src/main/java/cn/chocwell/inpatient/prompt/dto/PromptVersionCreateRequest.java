package cn.chocwell.inpatient.prompt.dto;

import lombok.Data;

import java.util.List;

@Data
public class PromptVersionCreateRequest {
    private String content;
    private String systemPrompt;
    private String changelog;
    private List<String> variables;
}
