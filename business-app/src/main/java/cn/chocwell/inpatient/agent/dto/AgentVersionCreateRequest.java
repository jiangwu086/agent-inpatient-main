package cn.chocwell.inpatient.agent.dto;

import lombok.Data;

import java.math.BigDecimal;

@Data
public class AgentVersionCreateRequest {
    private String model;
    private BigDecimal temperature;
    private Integer maxTokens;
    private Long promptTemplateId;
    private String promptInline;
    private String inputSchemaJson;
    private String outputSchemaJson;
    private String toolsJson;
    private String changeNote;
}
