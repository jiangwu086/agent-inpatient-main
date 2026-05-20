package cn.chocwell.inpatient.workbench.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableLogic;
import com.baomidou.mybatisplus.annotation.TableName;
import com.baomidou.mybatisplus.annotation.Version;
import lombok.Data;

import java.time.OffsetDateTime;

/**
 * 抗菌药特殊使用级审批：申请 → 上级医师 → 药学审批。
 */
@Data
@TableName("wb_antibiotic_special_approval")
public class AntibioticSpecialApproval {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long medicationRequestId;
    private Long patientId;
    private Long encounterId;
    private String drugName;
    private String atcCode;

    // 申请
    private Long applicantId;
    private String applicantName;
    private String applicantReason;
    private OffsetDateTime appliedAt;

    // 上级医师
    private Long seniorPhysicianId;
    private String seniorPhysicianName;
    private OffsetDateTime seniorApprovedAt;
    private String seniorComment;

    // 药师
    private Long pharmacistId;
    private String pharmacistName;
    private OffsetDateTime pharmacyApprovedAt;
    private String pharmacyComment;

    private String status;
    private String rejectedReason;
    private OffsetDateTime expiresAt;

    @TableField(exist = false)
    private String approvalChainJson;

    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
    @TableLogic
    private OffsetDateTime deletedAt;
    @Version
    private Integer version;
    private Long orgId;
}
