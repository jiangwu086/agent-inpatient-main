package cn.chocwell.inpatient.his.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableLogic;
import com.baomidou.mybatisplus.annotation.TableName;
import com.baomidou.mybatisplus.annotation.Version;
import lombok.Data;

import java.time.LocalDate;
import java.time.OffsetDateTime;

/**
 * 15 元加收记录。UNIQUE(encounter_id, charge_date, charge_type) 保证幂等。
 */
@Data
@TableName("billing_charge")
public class BillingCharge {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long encounterId;
    private Long patientId;
    private LocalDate chargeDate;
    private String chargeType;             // pharmacy_service_15
    private Long amountCents;              // 1500 = 15.00 元

    private Long signoffId;

    private String hisChargeNo;
    private OffsetDateTime hisWritebackAt;
    private String hisWritebackStatus;     // pending / sent / acked / failed / dead
    private String hisWritebackError;
    private Integer retryCount;

    private Long monthlyAccumulatedCents;
    private String ruleCheckStatus;        // within_cap / exceeded / waived
    private String ruleCapReason;

    private String evidenceBundleUri;
    private OffsetDateTime evidenceArchivedAt;

    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
    @TableLogic
    private OffsetDateTime deletedAt;
    @Version
    private Integer version;
    private Long orgId;
}
