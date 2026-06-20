package cn.chocwell.inpatient.cdr.service;

import cn.chocwell.inpatient.cdr.dto.PatientDetailDto;
import cn.chocwell.inpatient.cdr.dto.PatientListItemDto;
import cn.chocwell.inpatient.cdr.mapper.PatientMapper;
import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.api.PageResult;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import org.springframework.jdbc.core.JdbcTemplate;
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
    private final JdbcTemplate jdbc;

    public PatientService(PatientMapper patientMapper, JdbcTemplate jdbc) {
        this.patientMapper = patientMapper;
        this.jdbc = jdbc;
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
        PatientDetailDto d = toDetail(row);
        fillDiagnosesSummary(d, id);
        fillVitalsSnapshot(d, id);
        fillSubResources(d, id);
        return d;
    }

    /** 把化验 observations 按 lab_report 分组成 panel 列表（frontend 期望 panel.items 结构）。 */
    private List<Map<String, Object>> buildLabPanels(Long patientId) {
        List<Map<String, Object>> obs = jdbc.queryForList(
            "SELECT o.id, o.code, o.label, o.value_quantity AS value, o.value_unit AS unit, " +
            "       o.value_string AS \"valueText\", o.reference_range_low AS \"refLow\", " +
            "       o.reference_range_high AS \"refHigh\", " +
            "       CASE o.abnormal_flag " +
            "         WHEN 'critical_high' THEN 'critical' WHEN 'critical_low' THEN 'critical' " +
            "         WHEN 'high' THEN 'high' WHEN 'low' THEN 'low' ELSE 'normal' END AS flag, " +
            "       o.observed_at AS \"measuredAt\", o.lab_report_id AS \"labReportId\", " +
            "       r.panel_name AS \"panelName\", r.specimen_type AS \"sampleType\" " +
            "  FROM cdr_observation o " +
            "  LEFT JOIN cdr_lab_report r ON r.id = o.lab_report_id " +
            " WHERE o.patient_id = ? AND o.category = 'lab' AND o.deleted_at IS NULL " +
            " ORDER BY o.observed_at DESC LIMIT 300",
            patientId);
        java.util.LinkedHashMap<Object, Map<String, Object>> panels = new java.util.LinkedHashMap<>();
        for (Map<String, Object> r : obs) {
            Object key = r.get("labReportId");
            if (key == null) key = "ob:" + r.get("id");
            Map<String, Object> panel = panels.computeIfAbsent(key, k -> {
                Map<String, Object> p = new java.util.LinkedHashMap<>();
                p.put("panel", r.get("panelName") != null ? r.get("panelName") : "化验");
                p.put("measuredAt", r.get("measuredAt"));
                p.put("sampleType", r.get("sampleType"));
                p.put("items", new java.util.ArrayList<Map<String, Object>>());
                return p;
            });
            Map<String, Object> item = new java.util.LinkedHashMap<>();
            item.put("name", r.get("label") != null ? r.get("label") : r.get("code"));
            item.put("shortName", r.get("code"));
            // value 优先数值，无则文本
            Object v = r.get("value");
            item.put("value", v != null ? v : r.get("valueText"));
            item.put("unit", r.get("unit"));
            item.put("refLow", r.get("refLow"));
            item.put("refHigh", r.get("refHigh"));
            item.put("flag", r.get("flag"));
            @SuppressWarnings("unchecked")
            List<Map<String, Object>> items = (List<Map<String, Object>>) panel.get("items");
            items.add(item);
        }
        return new java.util.ArrayList<>(panels.values());
    }

    /** 把最近一次体征拍照到 vitals snapshot（t/p/r/bpSys/bpDia/spo2）。 */
    private void fillVitalsSnapshot(PatientDetailDto d, Long patientId) {
        // 取每个 code 的最新一条（pivot）
        List<Map<String, Object>> rows = jdbc.queryForList(
            "SELECT code, value_quantity AS value FROM ( " +
            "  SELECT code, value_quantity, ROW_NUMBER() OVER (PARTITION BY code ORDER BY observed_at DESC) rn " +
            "    FROM cdr_observation " +
            "   WHERE patient_id = ? AND category = 'vital_sign' AND deleted_at IS NULL " +
            ") s WHERE rn = 1",
            patientId);
        if (rows.isEmpty()) return;
        PatientDetailDto.VitalsSnapshot v = new PatientDetailDto.VitalsSnapshot();
        for (Map<String, Object> r : rows) {
            String code = (String) r.get("code");
            Object val = r.get("value");
            if (val == null) continue;
            java.math.BigDecimal bd = val instanceof java.math.BigDecimal b ? b : new java.math.BigDecimal(val.toString());
            switch (code) {
                case "8310-5": v.setT(bd); break;       // 体温
                case "8867-4": v.setP(bd); break;       // 脉搏
                case "9279-1": v.setR(bd); break;       // 呼吸
                case "8480-6": v.setBpSys(bd); break;   // 收缩压
                case "8462-4": v.setBpDia(bd); break;   // 舒张压
                case "59408-5": v.setSpo2(bd); break;   // 血氧
                default: break;
            }
        }
        v.setHeightCm(d.getHeightCm());
        v.setWeightKg(d.getWeightKg());
        v.setBmi(d.getBmi());
        d.setVitals(v);
    }

    /** 跨 encounter 聚合患者全部子资源 — 右栏摘要 "在用医嘱/异常化验/影像" 等都要用。 */
    private void fillSubResources(PatientDetailDto d, Long patientId) {
        // 当前医嘱（status=active）跨 encounter 显示 — frontend 期望 drug/dose/freq/route/startedAt/stoppedAt
        d.setMedications(jdbc.queryForList(
            "SELECT id, drug_name AS drug, drug_code AS \"drugCode\", " +
            "       (COALESCE(dosage::text,'') || COALESCE(' ' || dosage_unit, '')) AS dose, " +
            "       frequency AS freq, route, " +
            "       start_at AS \"startedAt\", end_at AS \"stoppedAt\", status, " +
            "       prescriber_name AS \"prescriberName\", " +
            "       (atc_code LIKE 'J01%' OR atc_code LIKE 'J02%') AS \"isAntibiotic\", " +
            "       false AS \"isHighRisk\", " +
            "       note AS purpose " +
            "  FROM cdr_medication_request " +
            " WHERE patient_id = ? AND deleted_at IS NULL " +
            " ORDER BY start_at DESC NULLS LAST LIMIT 200",
            patientId));
        // 化验：按 lab_report_id 分组成 panel，每个 panel 内是该报告的 items
        // 没有 lab_report_id 的 observation 单独成 panel（保险）
        d.setLabResults(buildLabPanels(patientId));
        // 影像 / 超声等 diagnostic report — frontend 期望 img.type / img.site / img.finding / img.conclusion
        d.setImagings(jdbc.queryForList(
            "SELECT id, COALESCE(category, '影像') AS type, " +
            "       COALESCE(code, '') AS site, " +
            "       report_text AS finding, conclusion, " +
            "       issued_at AS \"examinedAt\" " +
            "  FROM cdr_diagnostic_report " +
            " WHERE patient_id = ? AND deleted_at IS NULL " +
            " ORDER BY issued_at DESC NULLS LAST LIMIT 50",
            patientId));
        // 病程记录 — frontend 期望 n.date / n.type / n.by / n.note
        d.setProgressNotes(jdbc.queryForList(
            "SELECT id, TO_CHAR(recorded_at, 'YYYY-MM-DD HH24:MI') AS date, " +
            "       COALESCE(title, category) AS type, " +
            "       content AS note, author_name AS by " +
            "  FROM cdr_progress_note " +
            " WHERE patient_id = ? AND deleted_at IS NULL " +
            " ORDER BY recorded_at DESC LIMIT 100",
            patientId));
        // 出入量 — frontend 期望 io.date (ISO YYYY-MM-DD，方便日期过滤) / intake / output / urine
        d.setIntakeOutput(jdbc.queryForList(
            "SELECT id, TO_CHAR(date, 'YYYY-MM-DD') AS date, " +
            "       intake_total_ml AS intake, output_total_ml AS output, " +
            "       output_urine_ml AS urine, crrt_volume_ml AS crrt, balance_ml AS balance " +
            "  FROM cdr_intake_output " +
            " WHERE patient_id = ? " +
            " ORDER BY date DESC LIMIT 30",
            patientId));
        // 微生物报告（如有）— frontend 期望 specimen / method / collectedAt / organism / sensitivity 字段
        try {
            d.setMicrobiology(jdbc.queryForList(
                "SELECT id, specimen_type AS specimen, " +
                "       COALESCE(method, '常规培养') AS method, " +
                "       collected_at AS \"collectedAt\", " +
                "       organism, sensitivity_json AS sensitivity " +
                "  FROM cdr_microbiology " +
                " WHERE patient_id = ? AND deleted_at IS NULL " +
                " ORDER BY collected_at DESC LIMIT 50",
                patientId));
        } catch (Exception ignore) { d.setMicrobiology(java.util.Collections.emptyList()); }
        // 手术（如有）— 表名 cdr_surgery
        try {
            d.setSurgeries(jdbc.queryForList(
                "SELECT id, name, surgery_at AS \"surgeryAt\", surgeon_name AS surgeon, status " +
                "  FROM cdr_surgery " +
                " WHERE patient_id = ? AND deleted_at IS NULL " +
                " ORDER BY surgery_at DESC NULLS LAST LIMIT 20",
                patientId));
        } catch (Exception ignore) { d.setSurgeries(java.util.Collections.emptyList()); }
        // 过敏 / vitals 已有专门字段；若 allergyDetails 为空，从 cdr_allergy_intolerance 拉
        if (d.getAllergyDetails() == null || d.getAllergyDetails().isEmpty()) {
            List<Map<String, Object>> rows = jdbc.queryForList(
                "SELECT substance_label, severity, reaction " +
                "  FROM cdr_allergy_intolerance " +
                " WHERE patient_id = ? AND deleted_at IS NULL " +
                " ORDER BY recorded_at DESC LIMIT 20",
                patientId);
            List<cn.chocwell.inpatient.cdr.dto.AllergyDetailDto> ads = new java.util.ArrayList<>();
            for (Map<String, Object> r : rows) {
                cn.chocwell.inpatient.cdr.dto.AllergyDetailDto a = new cn.chocwell.inpatient.cdr.dto.AllergyDetailDto();
                a.setSubstance((String) r.get("substance_label"));
                a.setSeverity((String) r.get("severity"));
                a.setReaction((String) r.get("reaction"));
                ads.add(a);
            }
            d.setAllergyDetails(ads);
        }
    }

    /** 从 cdr_condition 聚合 admission / current / discharge 诊断列表 — 患者档案"档案摘要"用。
     *  当前住院诊断按当前 encounter_id 过滤，避免 1005 这种二次入院显示出 1 次住院的旧诊断。
     */
    private void fillDiagnosesSummary(PatientDetailDto d, Long patientId) {
        Long currentEnc = d.getCurrentEncounterId();
        List<Map<String, Object>> rows = jdbc.queryForList(
            "SELECT id, COALESCE(icd10_code, source_code) AS code, " +
            "       COALESCE(icd10_label, source_label) AS name, category, status, recorded_at, " +
            "       encounter_id AS \"encounterId\" " +
            "  FROM cdr_condition WHERE patient_id = ? AND deleted_at IS NULL " +
            " ORDER BY recorded_at DESC",
            patientId);
        List<cn.chocwell.inpatient.cdr.dto.DiagnosisDto> adm = new java.util.ArrayList<>();
        List<cn.chocwell.inpatient.cdr.dto.DiagnosisDto> cur = new java.util.ArrayList<>();
        List<cn.chocwell.inpatient.cdr.dto.DiagnosisDto> dis = new java.util.ArrayList<>();
        for (Map<String, Object> r : rows) {
            cn.chocwell.inpatient.cdr.dto.DiagnosisDto dto = new cn.chocwell.inpatient.cdr.dto.DiagnosisDto();
            dto.setId(asLong(r.get("id")));
            dto.setCode((String) r.get("code"));
            dto.setName((String) r.get("name"));
            String cat = (String) r.get("category");
            dto.setCategory(cat);
            dto.setStatus((String) r.get("status"));
            dto.setPrimary("primary".equals(cat));
            Object t = r.get("recorded_at");
            if (t instanceof OffsetDateTime od) dto.setAddedAt(od);
            else if (t instanceof java.sql.Timestamp ts) dto.setAddedAt(ts.toInstant().atOffset(java.time.ZoneOffset.UTC));
            Long enc = r.get("encounterId") == null ? null : asLong(r.get("encounterId"));
            boolean isCurrent = currentEnc != null && enc != null && enc.equals(currentEnc);
            if ("admit".equals(cat) || "primary".equals(cat)) adm.add(dto);
            if ("discharge".equals(cat)) dis.add(dto);
            // 当前住院诊断 = 当前 encounter 上的所有非 discharge；其他历史诊断不混进 current
            if (isCurrent && !"discharge".equals(cat)) cur.add(dto);
            // 没有 encounter_id 的旧数据兜底：也归 current（避免空）
            else if (enc == null && !"discharge".equals(cat)) cur.add(dto);
        }
        d.setAdmissionDiagnoses(adm);
        d.setCurrentDiagnoses(cur);
        d.setDischargeDiagnoses(dis);
    }

    // ────────────────────── 转换 ──────────────────────

    // DTO 兜底默认值：DB 数据缺失时给"合理空"，保证前端结构完整。
    // 字符串 → "—"，年龄 → 0，住院天数 → 0，riskLevel → "normal"，集合 → 空。
    private PatientListItemDto toListItem(Map<String, Object> row) {
        PatientListItemDto d = new PatientListItemDto();
        d.setId(asLong(row.get("id")));
        d.setMrn(strOr(row.get("mrn"), "—"));
        d.setHzNo(strOr(row.get("hospitalizationNo"), "—"));
        d.setName(strOr(row.get("name"), "—"));
        d.setGender(strOr(row.get("gender"), "unknown"));
        d.setBedNo(strOr(row.get("bedNo"), "—"));
        d.setDeptName(strOr(row.get("deptName"), "—"));
        LocalDate ld = asLocalDate(row.get("birthDate"));
        if (ld != null) {
            d.setBirthDate(ld);
            d.setAge(calcAge(ld));
        } else {
            d.setAge(0);
        }
        OffsetDateTime ad = asOdt(row.get("admittedAt"));
        OffsetDateTime di = asOdt(row.get("dischargedAt"));
        if (ad != null) {
            d.setAdmittedAt(ad);
            d.setLengthOfStayDays(calcLos(ad, di));
        } else {
            d.setAdmittedAt(OffsetDateTime.now());
            d.setLengthOfStayDays(0);
        }
        d.setPrimaryDiagnosis(strOr(row.get("admitDiagnosis"), "—"));
        d.setDiagnosesText(strOr(row.get("diagnosesText"), ""));
        d.setRiskLevel(strOr(row.get("riskLevel"), "normal"));
        d.setHeightCm(asBigDecimal(row.get("heightCm")));
        d.setWeightKg(asBigDecimal(row.get("weightKg")));
        d.setAdmissionRoute(strOr(row.get("admissionRoute"), "—"));
        d.setInsuranceType(strOr(row.get("insuranceType"), "—"));
        d.setTags(Collections.emptyList());
        d.setAiAlerts(0);
        return d;
    }

    /** JDBC 驱动可能返回 Timestamp / OffsetDateTime / String 的统一时间转换。 */
    private static OffsetDateTime asOdt(Object v) {
        if (v == null) return null;
        if (v instanceof OffsetDateTime o) return o;
        if (v instanceof java.sql.Timestamp t) return t.toInstant().atOffset(java.time.ZoneOffset.UTC);
        if (v instanceof java.util.Date dd) return dd.toInstant().atOffset(java.time.ZoneOffset.UTC);
        if (v instanceof java.time.LocalDateTime ldt) return ldt.atOffset(java.time.ZoneOffset.UTC);
        return null;
    }

    private PatientDetailDto toDetail(Map<String, Object> row) {
        PatientDetailDto d = new PatientDetailDto();
        d.setId(asLong(row.get("id")));
        d.setMrn(strOr(row.get("mrn"), "—"));
        d.setHzNo(strOr(row.get("hospitalizationNo"), "—"));
        d.setName(strOr(row.get("name"), "—"));
        d.setGender(strOr(row.get("gender"), "unknown"));
        LocalDate ld2 = asLocalDate(row.get("birthDate"));
        if (ld2 != null) {
            d.setBirthDate(ld2);
            d.setAge(calcAge(ld2));
            d.setAgeUnit("year");
        } else {
            d.setAge(0);
            d.setAgeUnit("year");
        }
        d.setPhone(strOr(row.get("phone"), "—"));
        d.setHeightCm(asBigDecimal(row.get("heightCm")));
        d.setWeightKg(asBigDecimal(row.get("weightKg")));
        if (d.getHeightCm() != null && d.getWeightKg() != null
                && d.getHeightCm().signum() > 0) {
            BigDecimal m = d.getHeightCm().divide(new BigDecimal("100"), 4, RoundingMode.HALF_UP);
            d.setBmi(d.getWeightKg().divide(m.multiply(m), 1, RoundingMode.HALF_UP));
        }

        d.setBedNo(strOr(row.get("bedNo"), "—"));
        d.setDeptName(strOr(row.get("deptName"), "—"));
        d.setAttendingPhysician(strOr(row.get("attendingPhysician"), null));
        d.setResident(strOr(row.get("resident"), null));
        d.setAdmissionRoute(strOr(row.get("admissionRoute"), "—"));
        Object cdid = row.get("currentDeptId");
        if (cdid != null) d.setCurrentDeptId(asLong(cdid));
        Object eid = row.get("encounterId");
        if (eid != null) d.setCurrentEncounterId(asLong(eid));
        OffsetDateTime ad2 = asOdt(row.get("admittedAt"));
        OffsetDateTime di2 = asOdt(row.get("dischargedAt"));
        if (ad2 != null) {
            d.setAdmittedAt(ad2);
            d.setLengthOfStayDays(calcLos(ad2, di2));
        } else {
            d.setAdmittedAt(OffsetDateTime.now());
            d.setLengthOfStayDays(0);
        }

        d.setPrimaryDiagnosis(strOr(row.get("admitDiagnosis"), "—"));
        d.setChiefComplaint(strOr(row.get("chiefComplaint"), "—"));
        d.setPresentIllness(strOr(row.get("presentIllness"), "—"));

        // 紧急联系人
        String ecName = (String) row.get("emergencyContactName");
        if (ecName != null) {
            Map<String, String> ec = new LinkedHashMap<>();
            ec.put("name", ecName);
            ec.put("relation", (String) row.getOrDefault("emergencyContactRelation", ""));
            ec.put("phone", (String) row.getOrDefault("emergencyContactPhone", ""));
            d.setEmergencyContact(ec);
        }
        d.setInsuranceType(strOr(row.get("insuranceType"), "—"));
        d.setAdmissionRoute(strOr(row.get("admissionRoute"), "—"));
        d.setRiskLevel(strOr(row.get("riskLevel"), "normal"));
        d.setAiAlerts(0);
        d.setTags(Collections.emptyList());

        // 病史拆分为 list（按换行 / 顿号 拆）
        d.setPastHistory(splitMulti((String) row.get("pastHistory")));
        d.setSurgicalHistory(splitMulti((String) row.get("surgicalHistory")));
        d.setBloodTransfusion(strOr(row.get("bloodTransfusion"), "—"));
        d.setFamilyHistory(strOr(row.get("familyHistory"), "—"));
        d.setMarriageHistory(strOr(row.get("marriageHistory"), "—"));
        return d;
    }

    private static String strOr(Object o, String fallback) {
        if (o == null) return fallback;
        String s = o.toString();
        return s.isEmpty() ? fallback : s;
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

    /** JDBC 对 date 列返回 java.sql.Date；对 LocalDate 才是 java.time.LocalDate。统一转 LocalDate。 */
    private static LocalDate asLocalDate(Object v) {
        if (v == null) return null;
        if (v instanceof LocalDate ld) return ld;
        if (v instanceof java.sql.Date sd) return sd.toLocalDate();
        if (v instanceof java.util.Date jd) return new java.sql.Date(jd.getTime()).toLocalDate();
        try { return LocalDate.parse(v.toString()); } catch (Exception e) { return null; }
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
