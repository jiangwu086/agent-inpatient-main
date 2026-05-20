package cn.chocwell.inpatient.cdr.service;

import cn.chocwell.inpatient.cdr.dto.PatientDetailDto;
import cn.chocwell.inpatient.cdr.dto.PatientListItemDto;
import cn.chocwell.inpatient.cdr.mapper.PatientMapper;
import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.api.PageResult;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.Period;
import java.time.ZoneOffset;
import java.util.*;
import java.util.stream.Collectors;

/**
 * 患者主服务：列表 / 360 视图。
 * <p>注意：CDR 是镜像层，本 Service 只暴露 read API。写入留给 connector pipeline。
 */
@Service
public class PatientService {

    private final PatientMapper patientMapper;

    public PatientService(PatientMapper patientMapper) {
        this.patientMapper = patientMapper;
    }

    public PageResult<PatientListItemDto> page(long page, long size, String q,
                                               Long deptId, String ward, String risk, String tag) {
        Page<Map<String, Object>> p = new Page<>(page, Math.min(200, size));
        var res = patientMapper.selectPatientPage(p, q, deptId, ward, risk, tag);
        List<PatientListItemDto> items = res.getRecords().stream()
                .map(this::toListItem).collect(Collectors.toList());
        return PageResult.of(items, res.getTotal(), res.getCurrent(), res.getSize());
    }

    public PatientDetailDto detail(Long id) {
        Map<String, Object> row = patientMapper.selectPatientCard(id);
        if (row == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        return toDetail(row);
    }

    // ────────────────────── 转换 ──────────────────────

    private PatientListItemDto toListItem(Map<String, Object> row) {
        PatientListItemDto d = new PatientListItemDto();
        d.setId(asLong(row.get("id")));
        d.setMrn((String) row.get("mrn"));
        d.setHzNo((String) row.get("hospitalizationNo"));
        d.setName((String) row.get("name"));
        d.setGender((String) row.get("gender"));
        d.setBedNo((String) row.get("bedNo"));
        d.setDeptName((String) row.get("deptName"));
        Object birth = row.get("birthDate");
        if (birth instanceof LocalDate ld) {
            d.setBirthDate(ld);
            d.setAge(calcAge(ld));
        }
        Object admitted = row.get("admittedAt");
        if (admitted instanceof OffsetDateTime ad) {
            d.setAdmittedAt(ad);
            d.setLengthOfStayDays(calcLos(ad, (OffsetDateTime) row.get("dischargedAt")));
        }
        d.setPrimaryDiagnosis((String) row.get("admitDiagnosis"));
        d.setRiskLevel((String) row.get("riskLevel"));
        d.setHeightCm(asBigDecimal(row.get("heightCm")));
        d.setWeightKg(asBigDecimal(row.get("weightKg")));
        d.setAdmissionRoute((String) row.get("admissionRoute"));
        d.setInsuranceType((String) row.get("insuranceType"));
        d.setTags(Collections.emptyList());
        d.setAiAlerts(0);
        return d;
    }

    private PatientDetailDto toDetail(Map<String, Object> row) {
        PatientDetailDto d = new PatientDetailDto();
        d.setId(asLong(row.get("id")));
        d.setMrn((String) row.get("mrn"));
        d.setHzNo((String) row.get("hospitalizationNo"));
        d.setName((String) row.get("name"));
        d.setGender((String) row.get("gender"));
        Object birth = row.get("birthDate");
        if (birth instanceof LocalDate ld) {
            d.setBirthDate(ld);
            d.setAge(calcAge(ld));
            d.setAgeUnit("year");
        }
        d.setPhone((String) row.get("phone"));
        d.setHeightCm(asBigDecimal(row.get("heightCm")));
        d.setWeightKg(asBigDecimal(row.get("weightKg")));
        if (d.getHeightCm() != null && d.getWeightKg() != null
                && d.getHeightCm().signum() > 0) {
            BigDecimal m = d.getHeightCm().divide(new BigDecimal("100"), 4, RoundingMode.HALF_UP);
            d.setBmi(d.getWeightKg().divide(m.multiply(m), 1, RoundingMode.HALF_UP));
        }

        d.setBedNo((String) row.get("bedNo"));
        d.setDeptName((String) row.get("deptName"));
        Object cdid = row.get("currentDeptId");
        if (cdid != null) d.setCurrentDeptId(asLong(cdid));
        Object eid = row.get("encounterId");
        if (eid != null) d.setCurrentEncounterId(asLong(eid));
        Object admitted = row.get("admittedAt");
        if (admitted instanceof OffsetDateTime ad) {
            d.setAdmittedAt(ad);
            d.setLengthOfStayDays(calcLos(ad, (OffsetDateTime) row.get("dischargedAt")));
        }

        d.setPrimaryDiagnosis((String) row.get("admitDiagnosis"));
        d.setChiefComplaint((String) row.get("chiefComplaint"));
        d.setPresentIllness((String) row.get("presentIllness"));

        // 紧急联系人
        String ecName = (String) row.get("emergencyContactName");
        if (ecName != null) {
            Map<String, String> ec = new LinkedHashMap<>();
            ec.put("name", ecName);
            ec.put("relation", (String) row.getOrDefault("emergencyContactRelation", ""));
            ec.put("phone", (String) row.getOrDefault("emergencyContactPhone", ""));
            d.setEmergencyContact(ec);
        }
        d.setInsuranceType((String) row.get("insuranceType"));
        d.setAdmissionRoute((String) row.get("admissionRoute"));
        d.setRiskLevel((String) row.get("riskLevel"));
        d.setAiAlerts(0);
        d.setTags(Collections.emptyList());

        // 病史拆分为 list（按换行 / 顿号 拆）
        d.setPastHistory(splitMulti((String) row.get("pastHistory")));
        d.setSurgicalHistory(splitMulti((String) row.get("surgicalHistory")));
        d.setBloodTransfusion((String) row.get("bloodTransfusion"));
        d.setFamilyHistory((String) row.get("familyHistory"));
        d.setMarriageHistory((String) row.get("marriageHistory"));
        return d;
    }

    private static List<String> splitMulti(String s) {
        if (s == null || s.isBlank()) return Collections.emptyList();
        return Arrays.stream(s.split("[\\n;；、]+"))
                .map(String::trim).filter(x -> !x.isEmpty()).collect(Collectors.toList());
    }

    public static Integer calcAge(LocalDate birth) {
        if (birth == null) return null;
        return Period.between(birth, LocalDate.now(ZoneOffset.UTC)).getYears();
    }

    public static Integer calcLos(OffsetDateTime admitted, OffsetDateTime discharged) {
        if (admitted == null) return null;
        OffsetDateTime end = discharged == null ? OffsetDateTime.now() : discharged;
        long sec = end.toEpochSecond() - admitted.toEpochSecond();
        return (int) Math.max(0, sec / 86400);
    }

    private static Long asLong(Object o) {
        return o == null ? null : ((Number) o).longValue();
    }

    private static BigDecimal asBigDecimal(Object o) {
        if (o == null) return null;
        if (o instanceof BigDecimal b) return b;
        if (o instanceof Number n) return new BigDecimal(n.toString());
        return null;
    }
}
