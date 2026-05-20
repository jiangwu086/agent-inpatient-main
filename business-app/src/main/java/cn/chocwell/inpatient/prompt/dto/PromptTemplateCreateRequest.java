package cn.chocwell.inpatient.prompt.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class PromptTemplateCreateRequest {
    @NotBlank
    private String code;
    @NotBlank
    private String name;
    private String category;
    private String description;
    private Long ownerUserId;
}
