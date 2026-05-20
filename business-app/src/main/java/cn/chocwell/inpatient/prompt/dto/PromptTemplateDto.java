package cn.chocwell.inpatient.prompt.dto;

import lombok.Data;

import java.time.OffsetDateTime;

@Data
public class PromptTemplateDto {
    private Long id;
    private String code;
    private String name;
    private String category;
    private String description;
    private Integer currentVersion;
    private String ownerName;
    private OffsetDateTime lastModifiedAt;
}
