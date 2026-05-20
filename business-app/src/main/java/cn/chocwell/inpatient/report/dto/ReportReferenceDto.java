package cn.chocwell.inpatient.report.dto;

import lombok.Data;

@Data
public class ReportReferenceDto {
    private Long id;
    private String refType;       // guideline / literature / ai_model / data_source / knowledge_base / custom
    private String name;
    private String detail;
    private String url;
    private Integer sortOrder;
}
