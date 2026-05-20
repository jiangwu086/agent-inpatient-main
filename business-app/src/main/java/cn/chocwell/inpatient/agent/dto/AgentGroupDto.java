package cn.chocwell.inpatient.agent.dto;

import lombok.Data;

import java.time.OffsetDateTime;

@Data
public class AgentGroupDto {
    private Long id;
    private String name;
    private String description;
    private String category;
    private String status;             // draft / active / canary / paused
    private Long invocations7d;
    private Double acceptanceRate;
    private Integer avgDurationMs;
    private String ownerName;
    private OffsetDateTime createdAt;
    private OffsetDateTime lastModifiedAt;
    private OffsetDateTime lastRunAt;
    private String triggerType;
    private String triggerDetail;
}
