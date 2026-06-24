package cn.chocwell.inpatient.prompt.dto;

import lombok.Data;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;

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
    private List<PromptVersionDto> versions;
    private List<Map<String, Object>> usedByAgents;
}
