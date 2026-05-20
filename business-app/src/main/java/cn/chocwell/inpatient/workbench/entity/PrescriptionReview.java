package cn.chocwell.inpatient.workbench.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableLogic;
import com.baomidou.mybatisplus.annotation.TableName;
import com.baomidou.mybatisplus.annotation.Version;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("prescription_review")
public class PrescriptionReview {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long tenantId;
    private Long medicationRequestId;
    private Long patientId;
    private Long encounterId;
    private Long deptId;
    private Long agentExecutionId;
    private String aiRiskLevel;

    @TableField(exist = false)
    private String aiFindingsJson;

    private String aiSuggestion;
    private OffsetDateTime aiGeneratedAt;
    private String reviewStatus;
    private Long reviewerId;
    private OffsetDateTime reviewedAt;
    private String reviewerNote;
    private String decision;
    private Boolean notifyPrescriber;
    private OffsetDateTime slaDueAt;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
    @Version
    private Integer version;

    // V18 扩展
    private String sourceSystem;
    private String sourceId;
    private OffsetDateTime syncedAt;
    private Long aiAgentId;
    private String aiAgentVersion;
    private OffsetDateTime decidedAt;

    @TableField(exist = false)
    private String extensionJson;

    @TableLogic
    private OffsetDateTime deletedAt;
}
