package cn.chocwell.inpatient.cdr.service;

import cn.chocwell.inpatient.cdr.dto.DiagnosisDto;
import cn.chocwell.inpatient.cdr.entity.Condition;
import cn.chocwell.inpatient.cdr.mapper.ConditionMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class DiagnosisService {

    private final ConditionMapper mapper;

    public DiagnosisService(ConditionMapper mapper) {
        this.mapper = mapper;
    }

    public List<DiagnosisDto> listByPatient(Long patientId, String category) {
        QueryWrapper<Condition> q = new QueryWrapper<Condition>()
                .eq("patient_id", patientId)
                .isNull("deleted_at");
        if (category != null && !category.isBlank()) q.eq("category", category);
        q.orderByDesc("recorded_at");
        return mapper.selectList(q).stream().map(this::toDto).collect(Collectors.toList());
    }

    private DiagnosisDto toDto(Condition c) {
        DiagnosisDto d = new DiagnosisDto();
        d.setId(c.getId());
        d.setCode(c.getIcd10Code());
        d.setName(c.getIcd10Label() != null ? c.getIcd10Label() : c.getSourceLabel());
        d.setCategory(c.getCategory());
        d.setStatus(c.getStatus());
        d.setPrimary("primary".equalsIgnoreCase(c.getCategory()));
        d.setAddedAt(c.getRecordedAt());
        return d;
    }
}
