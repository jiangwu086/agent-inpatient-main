package cn.chocwell.inpatient.report.service;

import cn.chocwell.inpatient.common.web.CurrentUserHolder;
import cn.chocwell.inpatient.report.dto.ReportAuditEventDto;
import cn.chocwell.inpatient.report.entity.ReportAuditEvent;
import cn.chocwell.inpatient.report.mapper.ReportAuditEventMapper;
import org.springframework.stereotype.Service;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class ReportAuditService {

    private final ReportAuditEventMapper mapper;

    public ReportAuditService(ReportAuditEventMapper mapper) {
        this.mapper = mapper;
    }

    public ReportAuditEvent record(Long reportId, String action, String comment) {
        ReportAuditEvent e = new ReportAuditEvent();
        e.setReportId(reportId);
        e.setAction(action);
        e.setAt(OffsetDateTime.now());
        e.setComment(comment);
        var u = CurrentUserHolder.get();
        if (u != null) {
            e.setByUserId(u.getId());
            e.setByUserName(u.getDisplayName());
        }
        e.setOrgId(1L);
        mapper.insertEvent(e);
        return e;
    }

    public List<ReportAuditEventDto> list(Long reportId) {
        return mapper.listByReport(reportId).stream().map(this::toDto).collect(Collectors.toList());
    }

    private ReportAuditEventDto toDto(ReportAuditEvent e) {
        ReportAuditEventDto d = new ReportAuditEventDto();
        d.setId(e.getId());
        d.setAction(e.getAction());
        d.setByUserId(e.getByUserId());
        d.setByUserName(e.getByUserName());
        d.setAt(e.getAt());
        d.setComment(e.getComment());
        return d;
    }
}
