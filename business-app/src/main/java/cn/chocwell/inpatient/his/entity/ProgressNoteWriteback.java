package cn.chocwell.inpatient.his.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableLogic;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

/**
 * 病程回写记录。
 */
@Data
@TableName("progress_note_writeback")
public class ProgressNoteWriteback {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long encounterId;
    private Long patientId;
    private String sourceType;             // prescription_review / pharmacy_round / consultation / ...
    private Long sourceId;

    private String noteTitle;
    private String noteContent;
    private String noteTemplateCode;

    private Long signedByPharmacist;
    private OffsetDateTime signedAt;
    private String signHash;

    private String hisDocId;
    private OffsetDateTime hisWritebackAt;
    private String hisWritebackStatus;     // pending / sent / acked / failed / dead
    private String hisWritebackError;
    private Integer retryCount;

    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
    @TableLogic
    private OffsetDateTime deletedAt;
    private Long orgId;
}
