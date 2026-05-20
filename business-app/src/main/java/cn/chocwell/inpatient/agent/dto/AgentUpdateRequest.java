package cn.chocwell.inpatient.agent.dto;

import lombok.Data;

import java.util.List;

@Data
public class AgentUpdateRequest {
    private String name;
    private String category;
    private String description;
    private List<String> stages;
    private List<String> triggerTypes;
    private String triggerEvent;
    private String businessCategory;
    private String model;
    private Boolean highRisk;
    private Long ownerUserId;
}
