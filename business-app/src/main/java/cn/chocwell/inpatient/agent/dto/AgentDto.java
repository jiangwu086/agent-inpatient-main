package cn.chocwell.inpatient.agent.dto;

import lombok.Data;

import java.time.OffsetDateTime;
import java.util.List;

@Data
public class AgentDto {
    private Long id;
    private String code;
    private String name;
    private String category;
    private List<String> stages;
    private String description;
    private Integer currentVersion;
    private String status;
    private List<String> triggerTypes;
    private String triggerEvent;
    private String model;
    private Integer toolCount;
    private Long invocations7d;
    private Double acceptanceRate;
    private Integer avgDurationMs;
    private Integer canaryPct;
    private String priority;
    private String businessCategory;
    private String ownerName;
    private OffsetDateTime createdAt;
    private OffsetDateTime lastModifiedAt;
}
