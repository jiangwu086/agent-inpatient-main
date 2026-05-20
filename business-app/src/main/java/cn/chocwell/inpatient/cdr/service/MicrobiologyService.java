package cn.chocwell.inpatient.cdr.service;

import cn.chocwell.inpatient.cdr.dto.MicrobiologyResultDto;
import cn.chocwell.inpatient.cdr.entity.Microbiology;
import cn.chocwell.inpatient.cdr.mapper.MicrobiologyMapper;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;

import java.time.OffsetDateTime;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class MicrobiologyService {

    private final MicrobiologyMapper mapper;
    private final ObjectMapper json = new ObjectMapper();

    public MicrobiologyService(MicrobiologyMapper mapper) {
        this.mapper = mapper;
    }

    public List<MicrobiologyResultDto> listByPatient(Long patientId, OffsetDateTime from, OffsetDateTime to) {
        return mapper.selectByPatientWindow(patientId, from, to).stream()
                .map(this::toDto).collect(Collectors.toList());
    }

    private MicrobiologyResultDto toDto(Microbiology m) {
        MicrobiologyResultDto d = new MicrobiologyResultDto();
        d.setId(m.getId());
        d.setSample(m.getSpecimenType());
        d.setCollectedAt(m.getCollectedAt());
        d.setReportedAt(m.getReportedAt());
        d.setMethod(m.getMethod());
        d.setOrganism(m.getOrganism());
        d.setColonyCount(m.getColonyCount());
        d.setInterpretation(m.getInterpretation());
        d.setResult(m.getOrganism() == null ? null : m.getOrganism()
                + (m.getColonyCount() == null ? "" : " " + m.getColonyCount()));
        if (m.getSensitivityJson() != null && !m.getSensitivityJson().isBlank()) {
            try {
                d.setSensitivity(json.readValue(m.getSensitivityJson(),
                        new TypeReference<List<Map<String, String>>>() {}));
            } catch (Exception e) {
                d.setSensitivity(Collections.emptyList());
            }
        } else {
            d.setSensitivity(Collections.emptyList());
        }
        return d;
    }
}
