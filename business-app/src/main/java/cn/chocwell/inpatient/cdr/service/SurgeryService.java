package cn.chocwell.inpatient.cdr.service;

import cn.chocwell.inpatient.cdr.dto.SurgeryDto;
import cn.chocwell.inpatient.cdr.entity.Surgery;
import cn.chocwell.inpatient.cdr.mapper.SurgeryMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class SurgeryService {

    private final SurgeryMapper mapper;

    public SurgeryService(SurgeryMapper mapper) {
        this.mapper = mapper;
    }

    public List<SurgeryDto> listByPatient(Long patientId) {
        QueryWrapper<Surgery> q = new QueryWrapper<Surgery>()
                .eq("patient_id", patientId)
                .isNull("deleted_at")
                .orderByDesc("surgery_date");
        return mapper.selectList(q).stream().map(this::toDto).collect(Collectors.toList());
    }

    private SurgeryDto toDto(Surgery s) {
        SurgeryDto d = new SurgeryDto();
        d.setId(s.getId());
        d.setName(s.getSurgeryName());
        d.setPerformedAt(s.getSurgeryDate());
        d.setSurgeon(s.getSurgeonName());
        d.setAnesthesia(s.getAnesthesiaType());
        d.setAsaGrade(s.getAsaGrade());
        d.setDurationMin(s.getDurationMin());
        d.setFindings(s.getFindings());
        return d;
    }
}
