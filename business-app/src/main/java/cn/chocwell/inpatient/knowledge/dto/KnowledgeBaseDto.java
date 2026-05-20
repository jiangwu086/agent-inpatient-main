package cn.chocwell.inpatient.knowledge.dto;

import lombok.Data;

import java.time.OffsetDateTime;
import java.util.List;

@Data
public class KnowledgeBaseDto {
    private Long id;
    private String name;
    private String code;
    private String description;
    private String category;
    private String ownerName;
    private String visibility;          // public / department / private
    private Integer docs;
    private Integer chunks;
    private Long totalSize;              // bytes（前端再换算 KB）
    private String embedModel;
    private Integer vectorDim;
    private String chunkStrategy;
    private OffsetDateTime createdAt;
    private OffsetDateTime lastUpdatedAt;
    private Long queryStats7d;
    private List<KnowledgeDocumentDto> documents;
}
