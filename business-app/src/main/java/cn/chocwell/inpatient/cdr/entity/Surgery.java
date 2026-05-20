package cn.chocwell.inpatient.cdr.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableLogic;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("cdr_surgery")
public class Surgery {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long encounterId;
    private Long patientId;
    private OffsetDateTime surgeryDate;
    private String surgeryName;
    private String surgeryCode;
    private Long surgeonId;
    private String surgeonName;
    private String anesthesiaType;
    private String asaGrade;
    private Integer durationMin;
    private String findings;
    private String sourceSystem;
    private String sourceId;
    private OffsetDateTime syncedAt;
    private String syncVersion;
    private OffsetDateTime createdAt;
    private Long orgId;
    @TableLogic
    private OffsetDateTime deletedAt;
}
