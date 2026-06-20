package cn.chocwell.inpatient.cohort.dto;

import lombok.Data;

import java.time.OffsetDateTime;

@Data
public class CohortRunDto {
    private Long id;
    private Long cohortId;
    private Long agentId;
    /** 智能体名 — 前端执行历史列表展示，避免显示 agentId 数字 */
    private String agentName;
    private String agentCategory;
    /** 群组名 — 群组报告封面展示 */
    private String cohortName;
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
