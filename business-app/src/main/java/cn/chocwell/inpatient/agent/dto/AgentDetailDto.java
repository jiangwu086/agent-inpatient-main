package cn.chocwell.inpatient.agent.dto;

import lombok.Data;
import lombok.EqualsAndHashCode;

import java.math.BigDecimal;
import java.util.List;

@Data
@EqualsAndHashCode(callSuper = true)
public class AgentDetailDto extends AgentDto {
    private String promptTemplate;
    private String systemPrompt;
    private String inputSchema;
    private String outputSchema;
    private BigDecimal temperature;
    private Integer maxTokens;
    private List<AgentVersionDto> versionHistory;
    private List<AgentSkillDto> skills;
    private List<AgentTriggerRuleDto> triggers;
    private List<AgentDailyStatDto> dailyStats;
}
