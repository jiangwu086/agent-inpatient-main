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
    // 认证（external_api / webhook 用）
    private String authMethod;       // none / bearer / basic / apikey / oauth2 / mtls
    private String authRef;          // 凭据本体（保存时被加密）
    private Integer timeoutSeconds;
}
