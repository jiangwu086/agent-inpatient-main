package cn.chocwell.inpatient.agent.dto;

import lombok.Data;

@Data
public class AgentDailyStatDto {
    private String date;
    private Long invocations;
    private Long accepted;
    private Long rejected;
    private Integer avgDurationMs;
    private Long tokenCost;
}
