package cn.chocwell.inpatient.workbench.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableLogic;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("wb_todo_task")
public class TodoTask {
    @TableId(type = IdType.INPUT)
    private Long id;
    private String taskType;
    private String title;
    private String description;
    private Long patientId;
    private Long encounterId;
    private Long deptId;
    private Long attendingPhysicianId;
    private String riskLevel;
    private OffsetDateTime slaDueAt;
    private String status;
    private Long assignedToId;

    @TableField(exist = false)
    private String originsJson;

    private String resourceType;
    private Long resourceId;

    private String linkPath;
    private Long sourceRefId;
    private String sourceRefType;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
    private Long orgId;

    @TableLogic
    private OffsetDateTime deletedAt;
}
