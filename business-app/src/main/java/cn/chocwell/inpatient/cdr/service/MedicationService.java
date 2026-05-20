package cn.chocwell.inpatient.cdr.service;

import cn.chocwell.inpatient.cdr.dto.PatientMedicationDto;
import cn.chocwell.inpatient.cdr.mapper.MedicationRequestMapper;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class MedicationService {

    private final MedicationRequestMapper mapper;
    private final ObjectMapper json = new ObjectMapper();

    public MedicationService(MedicationRequestMapper mapper) {
        this.mapper = mapper;
    }

    public List<PatientMedicationDto> listByPatient(Long patientId, OffsetDateTime from, OffsetDateTime to,
                                                    Boolean isActive, Boolean isAntibiotic, Boolean isHighRisk) {
        return mapper.selectByPatient(patientId, from, to, isActive, isAntibiotic, isHighRisk).stream()
                .map(this::toDto).collect(Collectors.toList());
    }

    private PatientMedicationDto toDto(Map<String, Object> row) {
        PatientMedicationDto d = new PatientMedicationDto();
        d.setId(asLong(row.get("id")));
        d.setDrug((String) row.get("drugName"));
        d.setDrugCode((String) row.get("drugCode"));
        d.setAtcCode((String) row.get("atcCode"));
        BigDecimal dosage = asDecimal(row.get("dosage"));
        d.setDosage(dosage);
        d.setDosageUnit((String) row.get("dosageUnit"));
        if (dosage != null) {
            d.setDose(dosage.stripTrailingZeros().toPlainString()
                    + (row.get("dosageUnit") == null ? "" : row.get("dosageUnit")));
        }
        d.setFreq((String) row.get("frequency"));
        d.setRoute((String) row.get("route"));
        d.setStartedAt(asTs(row.get("startAt")));
        d.setStoppedAt(asTs(row.get("endAt")));
        d.setPrescriber((String) row.get("prescriberName"));
        d.setStatus((String) row.get("status"));
        d.setReviewStatus((String) row.get("reviewStatus"));
        d.setPurpose((String) row.get("note"));

        // 抗菌药物粗判：ATC J 类
        String atc = d.getAtcCode();
        if (atc != null && (atc.startsWith("J01") || atc.startsWith("J02") || atc.startsWith("J04"))) {
            d.setIsAntibiotic(true);
        }

        // 解析 extension_json 拿 aiFlag / aiNote / isHighRisk / type
        Object ext = row.get("extensionJson");
        if (ext != null) {
            try {
                JsonNode n = json.readTree(ext.toString());
                if (n.hasNonNull("aiFlag")) d.setAiFlag(n.get("aiFlag").asText());
                if (n.hasNonNull("aiNote")) d.setAiNote(n.get("aiNote").asText());
                if (n.hasNonNull("isHighRisk")) d.setIsHighRisk(n.get("isHighRisk").asBoolean());
                if (n.hasNonNull("isAnticoagulant")) d.setIsAnticoagulant(n.get("isAnticoagulant").asBoolean());
                if (n.hasNonNull("type")) d.setType(n.get("type").asText());
                if (n.hasNonNull("spec")) d.setSpec(n.get("spec").asText());
            } catch (Exception ignored) {
            }
        }
        if (d.getType() == null) {
            // 默认按 status 推：active 长期，否则临时
            d.setType("active".equals(d.getStatus()) ? "long_term" : "temp");
        }
        return d;
    }

    private static Long asLong(Object o) {
        return o == null ? null : ((Number) o).longValue();
    }

    private static BigDecimal asDecimal(Object o) {
        if (o == null) return null;
        if (o instanceof BigDecimal b) return b;
        if (o instanceof Number n) return new BigDecimal(n.toString());
        return null;
    }

    private static OffsetDateTime asTs(Object o) {
        return o instanceof OffsetDateTime t ? t : null;
    }
}
