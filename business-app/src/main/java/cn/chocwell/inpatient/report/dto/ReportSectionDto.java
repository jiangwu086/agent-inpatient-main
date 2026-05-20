package cn.chocwell.inpatient.report.dto;

import lombok.Data;

@Data
public class ReportSectionDto {
    private Long id;
    private Integer sortOrder;
    private String title;
    private Object content;   // 任意 JSON 结构
}
