package cn.chocwell.inpatient.workbench.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableLogic;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("monitoring_task")
public class MonitoringTask {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long tenantId;
    private Long patientId;
    private Long cohortId;
    private Long agentId;
    private Long agentExecutionId;
    private String riskLevel;
    private String status;

    private String findingsJson;

    private Long assignedTo;
    private OffsetDateTime handledAt;
    private Long handledBy;
    private String handlerNote;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;

    // V18 扩展
    private String taskType;
    private OffsetDateTime slaDueAt;
    private String originsJson;
    private String sourceSystem;
    private String sourceId;
    private OffsetDateTime syncedAt;
    private Long deptId;
    private String title;
    private String description;

    @TableLogic
    private OffsetDateTime deletedAt;
}
