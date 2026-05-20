package cn.chocwell.inpatient.his.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableLogic;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("adr_external_submission")
public class AdrExternalSubmission {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long adrReportId;
    private String targetSystem;           // nmpa_national / prov_drug_admin / hospital_internal

    @TableField(exist = false)
    private String submissionPayload;      // JSONB

    private OffsetDateTime submissionAt;

    private String externalRefNo;
    private String ackStatus;              // submitted / reviewing / accepted / rejected
    private OffsetDateTime ackAt;
    private String ackMessage;

    @TableField(exist = false)
    private String ackPayload;             // JSONB

    private Integer retryCount;
    private OffsetDateTime withdrawnAt;
    private String withdrawnReason;

    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
    @TableLogic
    private OffsetDateTime deletedAt;
    private Long orgId;
}
