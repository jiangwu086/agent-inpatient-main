package cn.chocwell.inpatient.knowledge.dto;

import lombok.Data;

import java.time.OffsetDateTime;
import java.util.List;

@Data
public class KnowledgeDocumentDto {
    private Long id;
    private String filename;
    private Long size;                  // bytes
    private String type;                // pdf / docx / txt / md / html
    private OffsetDateTime uploadedAt;
    private String uploadedBy;
    private Integer chunks;
    private String status;              // processing / ready(=done) / failed
    private List<String> tags;
}
