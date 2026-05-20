package cn.chocwell.inpatient.agent.dto;

import lombok.Data;
import lombok.EqualsAndHashCode;

import java.time.OffsetDateTime;
import java.util.List;

@Data
@EqualsAndHashCode(callSuper = true)
public class AgentExecutionDetailDto extends AgentExecutionDto {
    private OffsetDateTime finishedAt;
    private String inputJson;
    private String outputJson;
    private List<AgentExecutionStepDto> steps;
    private String errorStack;
    private List<ContextLogEntry> contextLog;

    @Data
    public static class ContextLogEntry {
        private String id;
        private OffsetDateTime ts;
        private String action;
    }
}
