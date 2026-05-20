package cn.chocwell.inpatient.cohort.dto;

import lombok.Data;

import java.time.OffsetDateTime;

@Data
public class CohortRunDto {
    private Long id;
    private Long cohortId;
    private Long agentId;
    private Long triggeredById;
    private OffsetDateTime triggeredAt;
    private String status;
    private Integer membersTotal;
    private Integer successCount;
    private Integer failedCount;
    private Integer attentionCount;
    private Long durationMs;
    private OffsetDateTime completedAt;
    private Long executionBatchId;
}
