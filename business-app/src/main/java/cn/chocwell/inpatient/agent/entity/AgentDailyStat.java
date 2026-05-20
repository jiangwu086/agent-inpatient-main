package cn.chocwell.inpatient.agent.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDate;
import java.time.OffsetDateTime;

@Data
@TableName("agent_daily_stat")
public class AgentDailyStat {
    private Long agentId;
    private LocalDate statDate;
    private Long invocations;
    private Long accepted;
    private Long rejected;
    private Long amended;
    private Long failed;
    private Integer avgDurationMs;
    private Integer p95DurationMs;
    private Long tokensInTotal;
    private Long tokensOutTotal;
    private Long costCents;
    private OffsetDateTime updatedAt;
    private Long orgId;
}
