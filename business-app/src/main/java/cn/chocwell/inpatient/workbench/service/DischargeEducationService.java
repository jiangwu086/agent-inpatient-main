package cn.chocwell.inpatient.workbench.service;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.util.IdGenerator;
import cn.chocwell.inpatient.workbench.dto.DischargeEducationDto;
import cn.chocwell.inpatient.workbench.entity.DischargeEducation;
import cn.chocwell.inpatient.workbench.mapper.DischargeEducationMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class DischargeEducationService {

    private final DischargeEducationMapper mapper;
    private final IdGenerator idGen;

    public DischargeEducationService(DischargeEducationMapper mapper, IdGenerator idGen) {
        this.mapper = mapper;
        this.idGen = idGen;
    }

    public PageResult<DischargeEducationDto> page(long page, long size, String status, Long patientId, Long deptId) {
        QueryWrapper<DischargeEducation> q = new QueryWrapper<DischargeEducation>().isNull("deleted_at");
        if (status != null && !status.isBlank()) q.eq("dispatch_status", status);
        if (patientId != null) q.eq("patient_id", patientId);
        if (deptId != null) q.eq("dept_id", deptId);
        q.orderByDesc("created_at");
        Page<DischargeEducation> p = new Page<>(page, Math.min(200, size));
        var res = mapper.selectPage(p, q);
        List<DischargeEducationDto> items = res.getRecords().stream().map(this::toDto).collect(Collectors.toList());
        return PageResult.of(items, res.getTotal(), res.getCurrent(), res.getSize());
    }

    public DischargeEducationDto detail(Long id) {
        DischargeEducation e = mapper.selectById(id);
        if (e == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        return toDto(e);
    }

    @Transactional
    public DischargeEducationDto generate(Long patientId, Long encounterId, String level, String language) {
        DischargeEducation e = new DischargeEducation();
        e.setId(idGen.nextId());
        e.setTenantId(1L);
        e.setPatientId(patientId);
        e.setEncounterId(encounterId);
        e.setTargetEducationLevel(level == null ? "intermediate" : level);
        e.setLanguageLevel(level == null ? "intermediate" : level);
        e.setLanguage(language == null ? "zh-CN" : language);
        e.setDispatchStatus("generating");
        // TODO: B5 call ai-engine to generate content
        mapper.insert(e);
        return detail(e.getId());
    }

    @Transactional
    public DischargeEducationDto send(Long id, String channel) {
        DischargeEducation e = mapper.selectById(id);
        if (e == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        e.setDispatchStatus("sent");
        e.setDispatchChannel(channel);
        e.setSentAt(OffsetDateTime.now());
        mapper.updateById(e);
        return detail(id);
    }

    private DischargeEducationDto toDto(DischargeEducation e) {
        DischargeEducationDto d = new DischargeEducationDto();
        d.setId(e.getId());
        d.setPatientId(e.getPatientId());
        d.setEncounterId(e.getEncounterId());
        d.setTargetEducationLevel(e.getTargetEducationLevel() != null ? e.getTargetEducationLevel() : e.getLanguageLevel());
        d.setLanguage(e.getLanguage());
        d.setDispatchStatus(e.getDispatchStatus());
        d.setDispatchChannel(e.getDispatchChannel());
        d.setSentAt(e.getSentAt());
        d.setCreatedAt(e.getCreatedAt());
        d.setUpdatedAt(e.getUpdatedAt());
        d.setPatientAcknowledged(e.getPatientAcknowledged());
        return d;
    }
}
