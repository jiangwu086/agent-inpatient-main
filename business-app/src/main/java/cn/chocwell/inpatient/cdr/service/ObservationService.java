package cn.chocwell.inpatient.cdr.service;

import cn.chocwell.inpatient.cdr.dto.ImagingDto;
import cn.chocwell.inpatient.cdr.dto.LabItemDto;
import cn.chocwell.inpatient.cdr.dto.VitalSignsDto;
import cn.chocwell.inpatient.cdr.entity.DiagnosticReport;
import cn.chocwell.inpatient.cdr.entity.Observation;
import cn.chocwell.inpatient.cdr.mapper.DiagnosticReportMapper;
import cn.chocwell.inpatient.cdr.mapper.ObservationMapper;
import org.springframework.stereotype.Service;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class ObservationService {

    private final ObservationMapper observationMapper;
    private final DiagnosticReportMapper diagReportMapper;

    public ObservationService(ObservationMapper observationMapper,
                              DiagnosticReportMapper diagReportMapper) {
        this.observationMapper = observationMapper;
        this.diagReportMapper = diagReportMapper;
    }

    public List<VitalSignsDto> listVitals(Long patientId, String code, OffsetDateTime from, OffsetDateTime to) {
        List<Observation> rs = observationMapper.selectByPatientWindow(
                patientId, "vital_sign", code, from, to, 500);
        return rs.stream().map(this::toVital).collect(Collectors.toList());
    }

    public List<LabItemDto> listLabs(Long patientId, String code, OffsetDateTime from, OffsetDateTime to) {
        List<Observation> rs = observationMapper.selectByPatientWindow(
                patientId, "lab", code, from, to, 1000);
        return rs.stream().map(this::toLab).collect(Collectors.toList());
    }

    public List<ImagingDto> listImaging(Long patientId, OffsetDateTime from, OffsetDateTime to) {
        List<DiagnosticReport> rs = diagReportMapper.selectByPatientWindow(patientId, "imaging", from, to);
        return rs.stream().map(this::toImaging).collect(Collectors.toList());
    }

    private VitalSignsDto toVital(Observation o) {
        VitalSignsDto d = new VitalSignsDto();
        d.setCode(o.getCode());
        d.setLabel(o.getLabel());
        d.setValue(o.getValueQuantity());
        d.setUnit(o.getValueUnit());
        d.setObservedAt(o.getObservedAt());
        d.setAbnormalFlag(o.getAbnormalFlag());
        return d;
    }

    private LabItemDto toLab(Observation o) {
        LabItemDto d = new LabItemDto();
        d.setCode(o.getCode());
        d.setName(o.getLabel());
        d.setShortName(o.getCode());
        d.setValue(o.getValueQuantity() != null ? o.getValueQuantity() : o.getValueString());
        d.setUnit(o.getValueUnit());
        d.setRefLow(o.getReferenceRangeLow());
        d.setRefHigh(o.getReferenceRangeHigh());
        d.setFlag(o.getAbnormalFlag());
        d.setMeasuredAt(o.getObservedAt());
        d.setPanel(o.getCategory());
        return d;
    }

    private ImagingDto toImaging(DiagnosticReport r) {
        ImagingDto d = new ImagingDto();
        d.setId(r.getId());
        d.setType(r.getCode());
        d.setFinding(r.getReportText());
        d.setConclusion(r.getConclusion());
        d.setExaminedAt(r.getIssuedAt());
        d.setAttachedDocUrl(r.getAttachedDocUrl());
        return d;
    }
}
