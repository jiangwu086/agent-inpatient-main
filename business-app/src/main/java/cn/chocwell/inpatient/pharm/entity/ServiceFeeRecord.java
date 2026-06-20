package cn.chocwell.inpatient.pharm.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

@Data
@TableName("service_fee_record")
public class ServiceFeeRecord {
    private Long id;
    private Long orgId;
    private Long recommendationId;
    private Long adoptionId;
    private Long pharmacistUserId;
    private Long pharmacistDeptId;
    private String feeType;
    private BigDecimal feeAmount;
    private String billingPeriod;
    private OffsetDateTime generatedAt;
    private String evidenceChainHeadHash;
    private Integer evidenceChainLength;
    private String status;
    private OffsetDateTime voidedAt;
    private String voidedReason;
}
