package cn.chocwell.inpatient.cdr.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableLogic;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

/**
 * 化验单（panel 维度），cdr_observation 通过 lab_report_id 挂接。
 */
@Data
@TableName("cdr_lab_report")
public class LabReport {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long patientId;
    private Long encounterId;
    private String panelCode;
    private String panelName;
    private OffsetDateTime orderedAt;
    private OffsetDateTime collectedAt;
    private OffsetDateTime reportedAt;
    private Long orderingPhysicianId;
    private Long reportingPhysicianId;
    private String specimenType;
    private String status;
    private Boolean hasAbnormal;
    private Boolean hasCritical;
    private String note;
    private String sourceSystem;
    private String sourceId;
    private OffsetDateTime syncedAt;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
    @TableLogic
    private OffsetDateTime deletedAt;
    private Long orgId;
}
