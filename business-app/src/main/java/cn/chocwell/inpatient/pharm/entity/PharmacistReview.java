package cn.chocwell.inpatient.pharm.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("pharmacist_review")
public class PharmacistReview {
    private Long id;
    private Long recommendationId;
    private Long reviewerUserId;
    private Long reviewerDeptId;
    private String reviewerTitle;
    private String action;
    private String modifiedPayload;
    private String rationale;
    private OffsetDateTime signedAt;
    private String signatureHash;
    private String ipHash;
    private String userAgentHash;
}
