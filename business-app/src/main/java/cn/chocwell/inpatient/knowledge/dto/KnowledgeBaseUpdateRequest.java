package cn.chocwell.inpatient.knowledge.dto;

import lombok.Data;

@Data
public class KnowledgeBaseUpdateRequest {
    private String name;
    private String description;
    private String category;
    private String visibility;
    private String embedModel;
    private Integer vectorDim;
    private String chunkStrategy;
}
