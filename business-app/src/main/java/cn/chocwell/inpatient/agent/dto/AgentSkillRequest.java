package cn.chocwell.inpatient.agent.dto;

import lombok.Data;

import java.util.List;

@Data
public class AgentSkillRequest {
    private List<Item> skills;

    @Data
    public static class Item {
        private Long skillId;
        private String skillType;
        private Boolean required;
        private Integer sortOrder;
    }
}
