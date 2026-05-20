package cn.chocwell.inpatient.knowledge.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

import java.util.List;

@Data
public class KnowledgeSearchRequest {
    @NotBlank
    private String query;
    private List<Long> kbIds;
    private Integer topK;
}
