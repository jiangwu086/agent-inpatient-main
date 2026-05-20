package cn.chocwell.inpatient.agent.dto;

import lombok.Data;

@Data
public class AgentTriggerRuleRequest {
    private String type;
    private String description;
    private String detail;
    private String triggerEvent;
    private String cronExpr;
    private String conditionsJson;
    private Boolean enabled;
    private Integer priority;
}
