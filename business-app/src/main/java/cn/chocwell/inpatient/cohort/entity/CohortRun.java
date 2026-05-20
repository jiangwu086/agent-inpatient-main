package cn.chocwell.inpatient.cohort.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("cohort_run")
public class CohortRun {
    @TableId(type = IdType.AUTO)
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
    private Long orgId;
}
