package cn.chocwell.inpatient.skill.dto;

import lombok.Data;

@Data
public class SkillUpdateRequest {
    private String name;
    private String category;
    private String type;
    private String description;
    private String invocationMode;
    private String endpointUrl;
    private String status;
    private String source;
    private String version;
    private Integer timeoutMs;
    private Integer retryCount;
    private String docUrl;
    private String inputSchemaJson;
    private String outputSchemaJson;
    private String exampleJson;
    private String authMethod;
    private String authRef;
    private Integer timeoutSeconds;
}
