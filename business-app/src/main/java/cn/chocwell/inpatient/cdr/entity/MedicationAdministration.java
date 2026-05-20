package cn.chocwell.inpatient.cdr.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableLogic;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

@Data
@TableName("cdr_medication_administration")
public class MedicationAdministration {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long medicationRequestId;
    private Long patientId;
    private Long encounterId;
    private BigDecimal actualDosage;
    private String actualUnit;
    private OffsetDateTime administeredAt;
    private Long administeredBy;
    private String status;
    private String note;

    private String sourceSystem;
    private String sourceId;
    private OffsetDateTime syncedAt;
    private String syncVersion;

    private OffsetDateTime createdAt;
    @TableLogic
    private OffsetDateTime deletedAt;
}
