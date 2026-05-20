package cn.chocwell.inpatient.knowledge.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("knowledge_chunk")
public class KnowledgeChunk {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long documentId;
    private Integer chunkIndex;
    private String content;

    // 向量字段不在普通 Mapper 中读写（vector(1024)，由 ai-engine 通过 SQL 直写）
    @TableField(exist = false)
    private String contentVec;

    @TableField(exist = false)
    private String metadataJson;

    private OffsetDateTime createdAt;
}
