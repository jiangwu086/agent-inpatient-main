package cn.chocwell.inpatient.knowledge.entity;

import cn.chocwell.inpatient.common.entity.BaseEntity;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import lombok.EqualsAndHashCode;

@Data
@EqualsAndHashCode(callSuper = true)
@TableName("knowledge_base")
public class KnowledgeBase extends BaseEntity {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long tenantId;
    private String code;
    private String name;
    private String description;
    private String visibility;          // private / department / public
    private Long ownerId;
    private Integer documentCount;
    private Integer totalChunks;
    private String embeddingModel;       // V8 默认列：bge-m3

    // V22 扩展
    private String category;
    private String chunkStrategy;        // fixed / semantic / heading
    private Integer vectorDim;
    private Long totalSizeBytes;
    private String embedModel;           // V22 新列
}
