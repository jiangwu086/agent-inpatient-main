package cn.chocwell.inpatient.cdr.service;

import cn.chocwell.inpatient.cdr.dto.ProgressNoteDto;
import cn.chocwell.inpatient.cdr.entity.ProgressNote;
import cn.chocwell.inpatient.cdr.mapper.ProgressNoteMapper;
import org.springframework.stereotype.Service;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class ProgressNoteService {

    private static final Map<String, String> CATEGORY_LABEL = Map.of(
            "first_record", "首次病程",
            "daily", "日常病程",
            "consultation", "会诊记录",
            "superior_round", "上级查房",
            "rescue", "抢救记录",
            "discharge_summary", "出院小结",
            "transfer", "转科记录"
    );

    private final ProgressNoteMapper mapper;

    public ProgressNoteService(ProgressNoteMapper mapper) {
        this.mapper = mapper;
    }

    public List<ProgressNoteDto> listByPatient(Long patientId, String category,
                                               OffsetDateTime from, OffsetDateTime to) {
        return mapper.selectByPatientWindow(patientId, category, from, to).stream()
                .map(this::toDto).collect(Collectors.toList());
    }

    private ProgressNoteDto toDto(ProgressNote p) {
        ProgressNoteDto d = new ProgressNoteDto();
        d.setId(p.getId());
        d.setDate(p.getRecordedAt());
        d.setType(CATEGORY_LABEL.getOrDefault(p.getCategory(), p.getCategory()));
        d.setTitle(p.getTitle());
        d.setNote(p.getContent());
        d.setBy(p.getAuthorName());
        return d;
    }
}
