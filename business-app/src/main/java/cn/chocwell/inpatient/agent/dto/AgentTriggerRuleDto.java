package cn.chocwell.inpatient.agent.dto;

import lombok.Data;

@Data
public class AgentTriggerRuleDto {
    private String id;                  // 前端用 string
    private String type;                // cron / event / manual / cohort / api / rule
    private String description;
    private String detail;
    private Boolean enabled;
}
