package cn.chocwell.inpatient.workbench.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableLogic;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("adr_report")
public class AdrReport {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long tenantId;
    private Long patientId;
    private Long medicationRequestId;
    private String suspectedDrug;
    private String reactionDesc;
    private String severity;
    private String causality;
    private Long reporterId;
    private OffsetDateTime reportedAt;
    private String status;
    private Boolean followUpRequired;
    private OffsetDateTime followUpAt;
    private Boolean nationalSubmitted;

    @TableField(exist = false)
    private String extensionJson;

    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
    @TableLogic
    private OffsetDateTime deletedAt;

    // V18 扩展
    private Integer naranjoScore;
    private String association;
    private Long drugId;
    private String drugName;
    private String reactionType;
    private OffsetDateTime reactionOnsetAt;
    private String sourceSystem;
    private String sourceId;
    private OffsetDateTime syncedAt;
    private Long deptId;
}
