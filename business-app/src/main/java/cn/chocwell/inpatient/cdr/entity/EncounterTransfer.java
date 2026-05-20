package cn.chocwell.inpatient.cdr.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

/**
 * 就诊期内转科 / 转床 / 进出 ICU 历史。
 */
@Data
@TableName("cdr_encounter_transfer")
public class EncounterTransfer {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long encounterId;
    private Long patientId;
    private Long fromDeptId;
    private String fromDeptName;
    private Long toDeptId;
    private String toDeptName;
    private String fromBedNo;
    private String toBedNo;
    private String transferType;
    private OffsetDateTime transferredAt;
    private String reason;
    private Long transferredBy;
    private String sourceSystem;
    private String sourceId;
    private OffsetDateTime syncedAt;
    private Long orgId;
}
