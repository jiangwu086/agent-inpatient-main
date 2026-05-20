package cn.chocwell.inpatient.report.service;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.report.dto.ReportReferenceDto;
import cn.chocwell.inpatient.report.entity.ReportReference;
import cn.chocwell.inpatient.report.mapper.ReportReferenceMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class ReportReferenceService {

    private final ReportReferenceMapper mapper;

    public ReportReferenceService(ReportReferenceMapper mapper) {
        this.mapper = mapper;
    }

    public List<ReportReferenceDto> list(Long reportId) {
        return mapper.listByReport(reportId).stream().map(this::toDto).collect(Collectors.toList());
    }

    @Transactional
    public ReportReferenceDto add(Long reportId, ReportReferenceDto dto) {
        if (dto.getName() == null) throw new BusinessException(ErrorCode.VALIDATION, "name 必填");
        ReportReference r = new ReportReference();
        r.setReportId(reportId);
        r.setRefType(dto.getRefType() == null ? "custom" : dto.getRefType());
        r.setName(dto.getName());
        r.setDetail(dto.getDetail());
        r.setUrl(dto.getUrl());
        r.setSortOrder(dto.getSortOrder() == null ? 0 : dto.getSortOrder());
        r.setCreatedAt(OffsetDateTime.now());
        r.setOrgId(1L);
        mapper.insert(r);
        return toDto(r);
    }

    @Transactional
    public void delete(Long reportId, Long refId) {
        QueryWrapper<ReportReference> q = new QueryWrapper<>();
        q.eq("report_id", reportId).eq("id", refId);
        if (mapper.delete(q) == 0) throw new BusinessException(ErrorCode.NOT_FOUND);
    }

    private ReportReferenceDto toDto(ReportReference r) {
        ReportReferenceDto d = new ReportReferenceDto();
        d.setId(r.getId());
        d.setRefType(r.getRefType());
        d.setName(r.getName());
        d.setDetail(r.getDetail());
        d.setUrl(r.getUrl());
        d.setSortOrder(r.getSortOrder());
        return d;
    }
}
