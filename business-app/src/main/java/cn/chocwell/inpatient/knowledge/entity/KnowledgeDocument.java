package cn.chocwell.inpatient.knowledge.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableLogic;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("knowledge_document")
public class KnowledgeDocument {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long kbId;
    private String title;
    private String sourceType;       // file / url / manual
    private String fileUrl;
    private String mimeType;
    private Long fileSize;
    private String ingestStatus;     // pending / processing / done / failed
    private Integer chunkCount;
    private OffsetDateTime ingestedAt;
    private String errorMessage;

    @TableField(exist = false)
    private String metadataJson;

    private OffsetDateTime createdAt;
    private Long createdBy;
    @TableLogic
    private OffsetDateTime deletedAt;

    // V22 扩展
    private String docType;
    @TableField(exist = false)
    private String tagsJson;
    private Long uploadedBy;
}
