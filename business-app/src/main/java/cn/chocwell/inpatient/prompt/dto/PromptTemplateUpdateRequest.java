package cn.chocwell.inpatient.prompt.dto;

import lombok.Data;

@Data
public class PromptTemplateUpdateRequest {
    private String name;
    private String category;
    private String description;
    private Long ownerUserId;
}
