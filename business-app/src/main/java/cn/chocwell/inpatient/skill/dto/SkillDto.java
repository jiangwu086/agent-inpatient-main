package cn.chocwell.inpatient.skill.dto;

import lombok.Data;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;

@Data
public class SkillDto {
    private Long id;
    private String code;
    private String name;
    private String category;
    private String type;
    private String description;
    private String status;
    private String source;
    private String version;
    private String invocationMode;
    private String endpointUrl;
    private String authMethod;
    private Long invocations7d;
    private Integer avgDurationMs;
    private Integer timeoutMs;
    private Integer timeoutSeconds;
    private Integer retryCount;
    private String inputSchema;
    private String outputSchema;
    private String example;
    private Double errorRate;
    private List<Map<String, Object>> usedByAgents;
    private Boolean isSubscribed;
    private OffsetDateTime syncedAt;
    private String docUrl;
}
