package cn.chocwell.inpatient.knowledge.dto;

import lombok.Data;

import java.util.List;

@Data
public class KnowledgeSearchResponse {
    private String query;
    private List<Passage> passages;
    private Long latencyMs;

    @Data
    public static class Passage {
        private Long documentId;
        private String documentTitle;
        private Integer chunkIndex;
        private String content;
        private Double score;
    }
}
