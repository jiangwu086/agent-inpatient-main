package cn.chocwell.inpatient.report.service;

import cn.chocwell.inpatient.report.dto.ReportSectionDto;
import cn.chocwell.inpatient.report.entity.ReportSection;
import cn.chocwell.inpatient.report.mapper.ReportSectionMapper;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class ReportSectionService {

    private final ReportSectionMapper mapper;
    private final ObjectMapper json = new ObjectMapper();

    public ReportSectionService(ReportSectionMapper mapper) {
        this.mapper = mapper;
    }

    public List<ReportSectionDto> list(Long reportId) {
        return mapper.listByReport(reportId).stream().map(this::toDto).collect(Collectors.toList());
    }

    @Transactional
    public void replace(Long reportId, List<ReportSectionDto> sections) {
        mapper.deleteByReport(reportId);
        if (sections == null) return;
        int order = 0;
        for (ReportSectionDto d : sections) {
            ReportSection s = new ReportSection();
            s.setReportId(reportId);
            s.setSortOrder(d.getSortOrder() == null ? order++ : d.getSortOrder());
            s.setTitle(d.getTitle());
            try {
                s.setContentJson(json.writeValueAsString(d.getContent() == null ? java.util.Map.of() : d.getContent()));
            } catch (Exception e) {
                s.setContentJson("{}");
            }
            s.setOrgId(1L);
            mapper.insertSection(s);
        }
    }

    private ReportSectionDto toDto(ReportSection s) {
        ReportSectionDto d = new ReportSectionDto();
        d.setId(s.getId());
        d.setSortOrder(s.getSortOrder());
        d.setTitle(s.getTitle());
        try {
            if (s.getContentJson() != null) {
                d.setContent(json.readValue(s.getContentJson(), Object.class));
            }
        } catch (Exception ignore) {
            d.setContent(s.getContentJson());
        }
        return d;
    }
}
