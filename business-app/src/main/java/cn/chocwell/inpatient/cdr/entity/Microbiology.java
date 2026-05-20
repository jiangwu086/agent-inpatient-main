package cn.chocwell.inpatient.cdr.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableLogic;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("cdr_microbiology")
public class Microbiology {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long patientId;
    private Long encounterId;
    private String specimenType;
    private OffsetDateTime collectedAt;
    private OffsetDateTime reportedAt;
    private String method;
    private String organism;
    private String colonyCount;

    private String sensitivityJson;

    private String interpretation;
    private String sourceSystem;
    private String sourceId;
    private OffsetDateTime syncedAt;
    private String syncVersion;
    private OffsetDateTime createdAt;
    private Long orgId;
    @TableLogic
    private OffsetDateTime deletedAt;
}
