package cn.chocwell.inpatient.report.dto;

import lombok.Data;

import java.util.List;

@Data
public class ReportSectionSetRequest {
    private List<ReportSectionDto> sections;
}
