package cn.chocwell.inpatient.agent.dto;

import lombok.Data;

import java.time.OffsetDateTime;

@Data
public class AgentExecutionStepDto {
    private String id;
    private Integer index;
    private String type;              // agent / skill / llm / rag / branch
    private String name;
    private OffsetDateTime startedAt;
    private Long durationMs;
    private String status;
    private Integer tokensIn;
    private Integer tokensOut;
    private String model;
    private String input;
    private String output;
    private String errorMessage;
    private String notes;
}
