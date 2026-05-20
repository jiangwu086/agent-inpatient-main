package cn.chocwell.inpatient.cdr.service;

import cn.chocwell.inpatient.cdr.dto.AllergyDetailDto;
import cn.chocwell.inpatient.cdr.entity.AllergyIntolerance;
import cn.chocwell.inpatient.cdr.mapper.AllergyMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class AllergyService {

    private final AllergyMapper mapper;

    public AllergyService(AllergyMapper mapper) {
        this.mapper = mapper;
    }

    public List<AllergyDetailDto> listByPatient(Long patientId) {
        QueryWrapper<AllergyIntolerance> q = new QueryWrapper<AllergyIntolerance>()
                .eq("patient_id", patientId).isNull("deleted_at")
                .orderByDesc("recorded_at");
        return mapper.selectList(q).stream().map(this::toDto).collect(Collectors.toList());
    }

    private AllergyDetailDto toDto(AllergyIntolerance a) {
        AllergyDetailDto d = new AllergyDetailDto();
        d.setId(a.getId());
        d.setSubstance(a.getSubstanceLabel());
        d.setReaction(a.getReaction());
        d.setSeverity(a.getSeverity());
        d.setType(a.getType());
        return d;
    }
}
