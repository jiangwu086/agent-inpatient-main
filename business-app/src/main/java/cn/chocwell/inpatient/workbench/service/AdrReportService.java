package cn.chocwell.inpatient.workbench.service;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.util.IdGenerator;
import cn.chocwell.inpatient.common.web.CurrentUserHolder;
import cn.chocwell.inpatient.workbench.dto.AdrReportDto;
import cn.chocwell.inpatient.workbench.entity.AdrReport;
import cn.chocwell.inpatient.workbench.mapper.AdrReportMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class AdrReportService {

    private final AdrReportMapper mapper;
    private final IdGenerator idGen;

    public AdrReportService(AdrReportMapper mapper, IdGenerator idGen) {
        this.mapper = mapper;
        this.idGen = idGen;
    }

    public PageResult<AdrReportDto> page(long page, long size, String status, String severity, Long deptId) {
        QueryWrapper<AdrReport> q = new QueryWrapper<AdrReport>().isNull("deleted_at");
        if (status != null && !status.isBlank()) q.eq("status", status);
        if (severity != null && !severity.isBlank()) q.eq("severity", severity);
        if (deptId != null) q.eq("dept_id", deptId);
        q.orderByDesc("reported_at");
        Page<AdrReport> p = new Page<>(page, Math.min(200, size));
        var res = mapper.selectPage(p, q);
        List<AdrReportDto> items = res.getRecords().stream().map(this::toDto).collect(Collectors.toList());
        return PageResult.of(items, res.getTotal(), res.getCurrent(), res.getSize());
    }

    public AdrReportDto detail(Long id) {
        AdrReport r = mapper.selectById(id);
        if (r == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        return toDto(r);
    }

    @Transactional
    public AdrReportDto create(AdrReportDto req) {
        AdrReport r = new AdrReport();
        r.setId(idGen.nextId());
        r.setTenantId(1L);
        r.setPatientId(req.getPatientId());
        r.setMedicationRequestId(req.getMedicationRequestId());
        r.setSuspectedDrug(req.getSuspectedDrug() == null ? req.getDrugName() : req.getSuspectedDrug());
        r.setDrugId(req.getDrugId());
        r.setDrugName(req.getDrugName());
        r.setReactionDesc(req.getReactionDesc());
        r.setReactionType(req.getReactionType());
        r.setReactionOnsetAt(req.getReactionOnsetAt());
        r.setSeverity(req.getSeverity());
        r.setCausality(req.getCausality());
        r.setAssociation(req.getAssociation());
        r.setNaranjoScore(req.getNaranjoScore());
        r.setDeptId(req.getDeptId());
        r.setReportedAt(OffsetDateTime.now());
        var cu = CurrentUserHolder.get();
        if (cu != null) r.setReporterId(cu.getId());
        r.setStatus(req.getStatus() == null ? "draft" : req.getStatus());
        r.setFollowUpRequired(Boolean.TRUE.equals(req.getFollowUpRequired()));
        r.setNationalSubmitted(false);
        mapper.insert(r);
        return detail(r.getId());
    }

    private AdrReportDto toDto(AdrReport r) {
        AdrReportDto d = new AdrReportDto();
        d.setId(r.getId());
        d.setPatientId(r.getPatientId());
        d.setMedicationRequestId(r.getMedicationRequestId());
        d.setDrugId(r.getDrugId());
        d.setDrugName(r.getDrugName());
        d.setSuspectedDrug(r.getSuspectedDrug());
        d.setReactionDesc(r.getReactionDesc());
        d.setReactionType(r.getReactionType());
        d.setReactionOnsetAt(r.getReactionOnsetAt());
        d.setSeverity(r.getSeverity());
        d.setCausality(r.getCausality());
        d.setAssociation(r.getAssociation());
        d.setNaranjoScore(r.getNaranjoScore());
        d.setReporterId(r.getReporterId());
        d.setReportedAt(r.getReportedAt());
        d.setStatus(r.getStatus());
        d.setFollowUpRequired(r.getFollowUpRequired());
        d.setDeptId(r.getDeptId());
        return d;
    }
}
