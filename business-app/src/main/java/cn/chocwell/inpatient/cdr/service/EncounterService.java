package cn.chocwell.inpatient.cdr.service;

import cn.chocwell.inpatient.cdr.dto.EncounterDto;
import cn.chocwell.inpatient.cdr.entity.Encounter;
import cn.chocwell.inpatient.cdr.mapper.EncounterMapper;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class EncounterService {

    private final EncounterMapper encounterMapper;

    public EncounterService(EncounterMapper encounterMapper) {
        this.encounterMapper = encounterMapper;
    }

    public List<EncounterDto> listByPatient(Long patientId) {
        return encounterMapper.selectByPatient(patientId).stream()
                .map(this::toDto).collect(Collectors.toList());
    }

    public EncounterDto currentByPatient(Long patientId) {
        Encounter e = encounterMapper.selectCurrentByPatient(patientId);
        return e == null ? null : toDto(e);
    }

    private EncounterDto toDto(Encounter e) {
        EncounterDto d = new EncounterDto();
        d.setId(e.getId());
        d.setPatientId(e.getPatientId());
        d.setEncounterClass(e.getEncounterClass());
        d.setStatus(e.getStatus());
        d.setAdmitDeptId(e.getAdmitDeptId());
        d.setCurrentDeptId(e.getCurrentDeptId());
        d.setBedNo(e.getBedNo());
        d.setHospitalizationNo(e.getHospitalizationNo());
        d.setAdmittedAt(e.getAdmittedAt());
        d.setDischargedAt(e.getDischargedAt());
        d.setLengthOfStayDays(e.getLengthOfStayDays());
        d.setAdmitDiagnosis(e.getAdmitDiagnosis());
        d.setChiefComplaint(e.getChiefComplaint());
        d.setDischargeSummary(e.getDischargeSummary());
        return d;
    }
}
