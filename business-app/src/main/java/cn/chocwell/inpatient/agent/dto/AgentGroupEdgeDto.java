package cn.chocwell.inpatient.agent.dto;

import lombok.Data;

@Data
public class AgentGroupEdgeDto {
    private String from;
    private String to;
    private String condition;
}
