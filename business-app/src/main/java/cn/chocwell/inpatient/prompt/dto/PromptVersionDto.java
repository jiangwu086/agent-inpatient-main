package cn.chocwell.inpatient.prompt.dto;

import lombok.Data;

import java.time.OffsetDateTime;
import java.util.List;

@Data
public class PromptVersionDto {
    private Long id;
    private Integer version;
    private String content;
    private String systemPrompt;
    private String changelog;
    private OffsetDateTime createdAt;
    private String createdBy;
    private String status;            // draft / testing / canary / active / archived / published
    private Integer canaryPct;
    private List<String> variables;
}
