package cn.chocwell.inpatient.workbench.dto;

import lombok.Data;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

@Data
public class ExecutionBatchDto {
    private Long id;
    private String batchName;
    private String agentName;
    private String agentCategory;
    private String cohortName;
    private String status;
    private BigDecimal progress;
    private Integer doneCount;
    private Integer totalCount;
    private Integer acceptedCount;
    private String creatorName;
    private String deptName;
    private OffsetDateTime lastActivityAt;
    private OffsetDateTime startedAt;
    private OffsetDateTime completedAt;
}
