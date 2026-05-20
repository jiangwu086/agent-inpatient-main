package cn.chocwell.inpatient.cdr.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

/**
 * 医嘱修改历史（start / modify / hold / resume / stop 全留痕）。
 * snapshot_json 为 JSONB，沿用项目约定：用 String 接，XML 层 CAST AS JSONB。
 */
@Data
@TableName(value = "cdr_medication_request_history", autoResultMap = true)
public class MedicationRequestHistory {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long medicationRequestId;
    private Long patientId;
    private Long encounterId;

    @TableField(exist = false)
    private String snapshotJson;

    private String changeType;
    private String changeReason;
    private OffsetDateTime changedAt;
    private Long changedBy;
    private String changedByName;
    private String sourceSystem;
    private String sourceId;
    private OffsetDateTime syncedAt;
    private Long orgId;
}
