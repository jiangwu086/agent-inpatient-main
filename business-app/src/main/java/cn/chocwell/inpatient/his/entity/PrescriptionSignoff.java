package cn.chocwell.inpatient.his.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableLogic;
import com.baomidou.mybatisplus.annotation.TableName;
import com.baomidou.mybatisplus.annotation.Version;
import lombok.Data;

import java.time.OffsetDateTime;

/**
 * 审方三方签字：AI / 药师 / 医生 + 状态机。
 * 详见 docs/data-model.md §2.3.2、§0.5。
 */
@Data
@TableName("prescription_signoff")
public class PrescriptionSignoff {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long prescriptionReviewId;

    // AI 阶段
    private OffsetDateTime aiFlaggedAt;
    private Long aiAgentId;
    private String aiAgentVersion;

    /** JSONB 用 String 接，写入时 XML CAST AS JSONB */
    @TableField(exist = false)
    private String aiFindingJson;

    private String aiSignHash;

    // 药师阶段
    private OffsetDateTime pharmacistDecidedAt;
    private Long pharmacistId;
    private String pharmacistName;
    private String pharmacistDecision;     // accept / amend / reject
    private String pharmacistComment;
    private String pharmacistSsoTicketEnc;
    private String pharmacistSignHash;

    // 医生阶段
    private OffsetDateTime physicianRepliedAt;
    private Long physicianId;
    private String physicianName;
    private String physicianResponse;      // accept / disagree
    private String physicianReason;
    private String physicianSsoTicketEnc;
    private String physicianSignHash;

    // 状态机
    private String status;                 // 7 个枚举
    private OffsetDateTime statusUpdatedAt;

    // 链路
    private Long billingChargeId;
    private Long writebackProgressNoteId;

    // 元数据
    private Long patientId;
    private Long encounterId;
    private Long deptId;
    private Long medicationRequestId;

    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
    @TableLogic
    private OffsetDateTime deletedAt;
    @Version
    private Integer version;
    private Long orgId;
}
