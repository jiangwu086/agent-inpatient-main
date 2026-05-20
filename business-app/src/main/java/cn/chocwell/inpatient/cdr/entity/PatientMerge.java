package cn.chocwell.inpatient.cdr.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

/**
 * 患者合并记录：survivor 保留，merged 透传。
 */
@Data
@TableName("cdr_patient_merge")
public class PatientMerge {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long survivorPatientId;
    private Long mergedPatientId;
    private String mergedMrn;
    private String reason;
    private OffsetDateTime mergedAt;
    private Long mergedBy;
    private String sourceSystem;
    private String sourceId;
    private Long orgId;
}
