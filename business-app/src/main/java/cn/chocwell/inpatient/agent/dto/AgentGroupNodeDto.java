package cn.chocwell.inpatient.agent.dto;

import lombok.Data;

import java.util.Map;

@Data
public class AgentGroupNodeDto {
    private String id;                  // 节点 id 'n1'
    private Long agentId;
    private String agentName;
    private Position position;
    private Map<String, Object> config;

    @Data
    public static class Position {
        private Integer x;
        private Integer y;
    }
}
