package cn.chocwell.inpatient.agent.dto;

import lombok.Data;

import java.time.OffsetDateTime;

@Data
public class AgentVersionDto {
    private Long id;
    private Integer version;
    private String changelog;
    private OffsetDateTime createdAt;
    private String createdBy;
    private String status;        // draft / testing / canary / active / archived
    private Integer canaryPct;
    private String model;
    private Long promptTemplateId;
}
