package cn.chocwell.inpatient.workbench.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableLogic;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("discharge_education")
public class DischargeEducation {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long tenantId;
    private Long patientId;
    private Long encounterId;
    private Long agentExecutionId;

    @TableField(exist = false)
    private String contentJson;

    private String languageLevel;

    // delivered_channels TEXT[] - 排除（同 DeptExt 教训）
    @TableField(exist = false)
    private String[] deliveredChannels;

    private OffsetDateTime deliveredAt;
    private Boolean patientAcknowledged;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;

    // V18 扩展
    private String targetEducationLevel;
    private String language;
    private String dispatchStatus;
    private OffsetDateTime sentAt;
    private String dispatchChannel;
    private String sourceSystem;
    private String sourceId;
    private OffsetDateTime syncedAt;
    private Long deptId;

    @TableLogic
    private OffsetDateTime deletedAt;
}
