package cn.chocwell.inpatient.skill.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class SkillCreateRequest {
    @NotBlank
    private String code;
    @NotBlank
    private String name;
    private String category;
    private String type;
    private String description;
    private String invocationMode;
    private String endpointUrl;
    private String source;
    private String version;
    private Integer timeoutMs;
    private Integer retryCount;
    private String docUrl;
    private String inputSchemaJson;
    private String outputSchemaJson;
    private String exampleJson;
}
