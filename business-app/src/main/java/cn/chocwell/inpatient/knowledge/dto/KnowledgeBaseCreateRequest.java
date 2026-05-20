package cn.chocwell.inpatient.knowledge.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class KnowledgeBaseCreateRequest {
    @NotBlank
    private String code;
    @NotBlank
    private String name;
    private String description;
    private String category;
    private String visibility;       // private / department / public
    private String embedModel;
    private Integer vectorDim;
    private String chunkStrategy;    // fixed / semantic / heading
}
