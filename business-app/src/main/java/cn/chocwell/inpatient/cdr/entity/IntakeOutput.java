package cn.chocwell.inpatient.cdr.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableLogic;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDate;
import java.time.OffsetDateTime;

@Data
@TableName("cdr_intake_output")
public class IntakeOutput {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long encounterId;
    private Long patientId;
    private LocalDate date;
    private Integer intakeOralMl;
    private Integer intakeIvMl;
    private Integer intakeTotalMl;
    private Integer outputUrineMl;
    private Integer outputDrainMl;
    private Integer outputTotalMl;
    private Integer balanceMl;
    private Integer crrtVolumeMl;
    private String sourceSystem;
    private String sourceId;
    private OffsetDateTime syncedAt;
    private String syncVersion;
    private OffsetDateTime createdAt;
    private Long orgId;
    @TableLogic
    private OffsetDateTime deletedAt;
}
