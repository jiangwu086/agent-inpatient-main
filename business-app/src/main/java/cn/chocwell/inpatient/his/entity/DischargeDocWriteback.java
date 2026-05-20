package cn.chocwell.inpatient.his.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("discharge_doc_writeback")
public class DischargeDocWriteback {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long encounterId;
    private Long patientId;
    private Long dischargeEducationId;

    private String docTitle;
    private String docContent;

    private String hisDocId;
    private OffsetDateTime hisWritebackAt;
    private String hisWritebackStatus;
    private Integer retryCount;

    private OffsetDateTime createdAt;
    private Long orgId;
}
