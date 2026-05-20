package cn.chocwell.inpatient.agent.dto;

import lombok.Data;

@Data
public class AgentSkillDto {
    private Long id;
    private String name;
    private String type;          // function_call / rag / external_api
    private String description;
}
