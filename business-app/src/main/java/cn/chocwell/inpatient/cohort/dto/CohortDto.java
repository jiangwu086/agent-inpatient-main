package cn.chocwell.inpatient.cohort.dto;

import lombok.Data;

import java.time.OffsetDateTime;
import java.util.Map;

@Data
public class CohortDto {
    private Long id;
    private String code;
    private String name;
    private String description;
    private String type;
    private String refreshInterval;
    private Integer memberCount;
    private Map<String, Object> riskDistribution;
    private OffsetDateTime lastRefreshedAt;
    private String ownerName;
    private Long ownerUserId;
    private String visibility;
    private Integer subscriberCount;
    private Integer agentRunCount;
    private Integer alertCount;
    private Boolean isSubscribed;
    private OffsetDateTime createdAt;
}
