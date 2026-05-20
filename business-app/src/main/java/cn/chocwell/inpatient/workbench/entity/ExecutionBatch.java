package cn.chocwell.inpatient.workbench.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableLogic;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

@Data
@TableName("wb_execution_batch")
public class ExecutionBatch {
    @TableId(type = IdType.INPUT)
    private Long id;
    private String batchName;
    private Long agentId;
    private String agentName;
    private String agentCategory;
    private Long cohortId;
    private String cohortName;
    private Integer totalCount;
    private Integer doneCount;
    private Integer acceptedCount;
    private Integer failedCount;
    private String status;
    private BigDecimal progress;
    private Long creatorId;
    private String creatorName;
    private Long deptId;
    private String deptName;
    private OffsetDateTime startedAt;
    private OffsetDateTime completedAt;
    private OffsetDateTime lastActivityAt;

    @TableField(exist = false)
    private String extensionJson;

    // V31 新增
    private Long cohortRunId;
    private Integer attentionCount;
    private OffsetDateTime estimatedCompletionAt;
    private String triggeredBy;

    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
    private Long orgId;

    @TableLogic
    private OffsetDateTime deletedAt;
}
