package cn.chocwell.inpatient.agent.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

import java.util.List;

@Data
public class AgentCreateRequest {
    @NotBlank
    private String code;
    @NotBlank
    private String name;
    private String category;
    private String description;
    private List<String> stages;
    private List<String> triggerTypes;
    private String triggerEvent;
    private String businessCategory;
    private String model;
    private Long ownerUserId;
    private Boolean highRisk;
}
