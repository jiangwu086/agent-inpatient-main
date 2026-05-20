package cn.chocwell.inpatient.workbench.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("wb_execution_batch_item")
public class ExecutionBatchItem {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long batchId;
    private Long patientId;
    private Long encounterId;
    private Long executionId;
    private String status;
    private OffsetDateTime startedAt;
    private OffsetDateTime finishedAt;
    private Integer durationMs;
    private String errorMessage;
    private OffsetDateTime createdAt;
    private Long orgId;
}
