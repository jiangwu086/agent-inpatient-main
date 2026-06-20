package cn.chocwell.inpatient.connector.runtime;

import com.fasterxml.jackson.databind.JsonNode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

/**
 * CDR 写入器。Patient 有专门的 source_system 列；其余资源把 sourceSystem 编码到
 * source_id 列中（"his-pumch:E12345"），靠 source_id 全局唯一来支撑 UPSERT。
 *
 * 不存在外键级联，所有关联通过 patient_id 解析；如果患者还没拉到则跳过当条记录
 * （避免 partial-graph 引入悬挂引用）。
 */
@Component
public class CdrWriter {
    private static final Logger log = LoggerFactory.getLogger(CdrWriter.class);
    private final JdbcTemplate jdbc;

    public CdrWriter(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // ============================= Patient =============================

    public int upsertPatient(String sourceSystem, String sourceId, JsonNode patientNode) {
        if (sourceSystem == null || sourceId == null) {
            throw new IllegalArgumentException("sourceSystem + sourceId required");
        }
        String name      = readText(patientNode, "name");
        String gender    = readText(patientNode, "gender");
        String birthDate = readText(patientNode, "birthDate");
        Long existingId = jdbc.query(
            "SELECT id FROM cdr_patient WHERE source_system = ? AND source_id = ? AND deleted_at IS NULL LIMIT 1",
            ps -> { ps.setString(1, sourceSystem); ps.setString(2, sourceId); },
            rs -> rs.next() ? rs.getLong(1) : null
        );
        OffsetDateTime now = OffsetDateTime.now();
        Long pid;
        int result;
        if (existingId != null) {
            int n = jdbc.update(
                "UPDATE cdr_patient SET name = COALESCE(?, name), gender = COALESCE(?, gender), " +
                "birth_date = COALESCE(?::date, birth_date), synced_at = ?, version = version + 1, updated_at = ? " +
                "WHERE id = ?",
                name, gender, birthDate, now, now, existingId
            );
            pid = existingId;
            result = n > 0 ? 2 : 0;
        } else {
            long newId = newId();
            String mrn = sourceSystem + ":" + sourceId;
            int n = jdbc.update(
                "INSERT INTO cdr_patient (id, tenant_id, mrn, source_id, source_system, name, gender, birth_date, synced_at, created_at, updated_at) " +
                "VALUES (?, 1, ?, ?, ?, COALESCE(?, '未知'), COALESCE(?, 'unknown'), ?::date, ?, ?, ?)",
                newId, mrn, sourceId, sourceSystem, name, gender, birthDate, now, now, now
            );
            pid = newId;
            result = n > 0 ? 1 : 0;
        }
        // 同步 cdr_patient_ext — 患者档案详情页所需的"医保 / 紧急联系 / 职业 / 婚姻 / 血型 / 地址"字段
        upsertPatientExt(pid, patientNode);
        return result;
    }

    /** 把 patientNode 里能映射到 ext 表的字段 UPSERT 到 cdr_patient_ext。 */
    private void upsertPatientExt(Long patientId, JsonNode node) {
        if (patientId == null || node == null) return;
        String marriage  = readText(node, "marriage");
        String bloodType = readText(node, "bloodType");
        String occupation = readText(node, "occupation");
        String address   = readText(node, "address");
        String ecName    = readText(node, "emergencyContactName");
        String ecRel     = readText(node, "emergencyContactRelation");
        String ecPhone   = readText(node, "emergencyContactPhone");
        String insurance = readText(node, "insuranceType");
        String bloodTransfusion = readText(node, "bloodTransfusion");
        if (marriage == null && bloodType == null && occupation == null
            && address == null && ecName == null && ecPhone == null && insurance == null
            && bloodTransfusion == null) {
            return; // 无 ext 字段，跳
        }
        // INSERT ... ON CONFLICT DO UPDATE — primary key 在 cdr_patient_ext 是 patient_id
        jdbc.update(
            "INSERT INTO cdr_patient_ext (patient_id, marriage, blood_type, occupation, address, " +
            "emergency_contact_name, emergency_contact_relation, emergency_contact_phone, insurance_type, " +
            "blood_transfusion, updated_at) " +
            "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, now()) " +
            "ON CONFLICT (patient_id) DO UPDATE SET " +
            "  marriage = COALESCE(EXCLUDED.marriage, cdr_patient_ext.marriage), " +
            "  blood_type = COALESCE(EXCLUDED.blood_type, cdr_patient_ext.blood_type), " +
            "  occupation = COALESCE(EXCLUDED.occupation, cdr_patient_ext.occupation), " +
            "  address = COALESCE(EXCLUDED.address, cdr_patient_ext.address), " +
            "  emergency_contact_name = COALESCE(EXCLUDED.emergency_contact_name, cdr_patient_ext.emergency_contact_name), " +
            "  emergency_contact_relation = COALESCE(EXCLUDED.emergency_contact_relation, cdr_patient_ext.emergency_contact_relation), " +
            "  emergency_contact_phone = COALESCE(EXCLUDED.emergency_contact_phone, cdr_patient_ext.emergency_contact_phone), " +
            "  insurance_type = COALESCE(EXCLUDED.insurance_type, cdr_patient_ext.insurance_type), " +
            "  blood_transfusion = COALESCE(EXCLUDED.blood_transfusion, cdr_patient_ext.blood_transfusion), " +
            "  updated_at = now()",
            patientId, marriage, bloodType, occupation, address,
            ecName, ecRel, ecPhone, insurance, bloodTransfusion
        );
    }

    /** 写病史类字段（来自 encounter 维度的 admission，落到 ext 表方便患者档案页统一展示）。 */
    public void upsertPatientHistoryFromEncounter(Long patientId, JsonNode node) {
        if (patientId == null || node == null) return;
        String present = readText(node, "presentIllness");
        String past    = readText(node, "pastHistory");
        String family  = readText(node, "familyHistory");
        String surgery = readText(node, "surgicalHistory");
        if (present == null && past == null && family == null && surgery == null) return;
        jdbc.update(
            "INSERT INTO cdr_patient_ext (patient_id, present_illness, past_history, family_history, surgical_history, updated_at) " +
            "VALUES (?, ?, ?, ?, ?, now()) " +
            "ON CONFLICT (patient_id) DO UPDATE SET " +
            "  present_illness = COALESCE(EXCLUDED.present_illness, cdr_patient_ext.present_illness), " +
            "  past_history = COALESCE(EXCLUDED.past_history, cdr_patient_ext.past_history), " +
            "  family_history = COALESCE(EXCLUDED.family_history, cdr_patient_ext.family_history), " +
            "  surgical_history = COALESCE(EXCLUDED.surgical_history, cdr_patient_ext.surgical_history), " +
            "  updated_at = now()",
            patientId, present, past, family, surgery
        );
    }

    // ============================= Encounter =============================

    public int upsertEncounter(String sourceSystem, String sourceId, JsonNode node) {
        String key = sourceSystem + ":" + sourceId;
        Long patientId = resolvePatientId(sourceSystem, readText(node, "patientSourceId"));
        if (patientId == null) {
            log.debug("[cdr] encounter {} 关联患者未找到，跳过", key);
            return 0;
        }
        String klass         = nz(readText(node, "class"),  "inpatient");
        String status        = nz(readText(node, "status"), "in_progress");
        String bedNo         = readText(node, "bedNo");
        OffsetDateTime admitted   = readTime(node, "admittedAt");
        OffsetDateTime discharged = readTime(node, "dischargedAt");
        String chief         = readText(node, "chiefComplaint");
        String deptName      = readText(node, "deptName");
        String admitRoute    = readText(node, "admitRoute");
        String hzNo          = readText(node, "hospitalizationNo");
        String attendingDoc  = readText(node, "attendingPhysicianName");
        String residentDoc   = readText(node, "residentPhysicianName");
        String admitDiagnosis= readText(node, "admitDiagnosis");

        Long existingId = jdbc.query(
            "SELECT id FROM cdr_encounter WHERE source_id = ? AND deleted_at IS NULL LIMIT 1",
            ps -> ps.setString(1, key),
            rs -> rs.next() ? rs.getLong(1) : null
        );
        int result;
        if (existingId != null) {
            int n = jdbc.update(
                "UPDATE cdr_encounter SET class = COALESCE(?, class), status = COALESCE(?, status), " +
                "bed_no = COALESCE(?, bed_no), admitted_at = COALESCE(?, admitted_at), " +
                "discharged_at = COALESCE(?, discharged_at), chief_complaint = COALESCE(?, chief_complaint), " +
                "dept_name = COALESCE(?, dept_name), admit_route = COALESCE(?, admit_route), " +
                "hospitalization_no = COALESCE(?, hospitalization_no), " +
                "attending_physician_name = COALESCE(?, attending_physician_name), " +
                "resident_physician_name = COALESCE(?, resident_physician_name), " +
                "admit_diagnosis = COALESCE(?, admit_diagnosis), " +
                "updated_at = now(), version = version + 1 WHERE id = ?",
                klass, status, bedNo, admitted, discharged, chief,
                deptName, admitRoute, hzNo, attendingDoc, residentDoc, admitDiagnosis, existingId
            );
            result = n > 0 ? 2 : 0;
        } else {
            long id = newId();
            int n = jdbc.update(
                "INSERT INTO cdr_encounter (id, patient_id, source_id, class, status, bed_no, " +
                "admitted_at, discharged_at, chief_complaint, dept_name, admit_route, " +
                "hospitalization_no, attending_physician_name, resident_physician_name, admit_diagnosis) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                id, patientId, key, klass, status, bedNo, admitted, discharged, chief,
                deptName, admitRoute, hzNo, attendingDoc, residentDoc, admitDiagnosis
            );
            result = n > 0 ? 1 : 0;
        }
        // 把"现病史 / 既往史 / 家族史"这类入院级病史回填到 cdr_patient_ext（最新入院覆盖旧值）
        upsertPatientHistoryFromEncounter(patientId, node);
        return result;
    }

    // ============================= Observation =============================

    public int upsertObservation(String sourceSystem, String sourceId, JsonNode node) {
        String key = sourceSystem + ":" + sourceId;
        Long patientId = resolvePatientId(sourceSystem, readText(node, "patientSourceId"));
        if (patientId == null) {
            log.debug("[cdr] observation {} 关联患者未找到，跳过", key);
            return 0;
        }
        Long encounterId = resolveEncounterId(sourceSystem, readText(node, "encounterSourceId"));
        String code      = readText(node, "code");
        if (code == null || code.isBlank()) {
            log.debug("[cdr] observation {} 缺 code 字段，跳过", key);
            return 0;
        }
        String label     = readText(node, "label");
        String category  = nz(readText(node, "category"), "lab");
        BigDecimal value = readDecimal(node, "valueQuantity");
        String unit      = readText(node, "valueUnit");
        String valStr    = readText(node, "valueString");
        BigDecimal lo    = readDecimal(node, "referenceRangeLow");
        BigDecimal hi    = readDecimal(node, "referenceRangeHigh");
        String flag      = readText(node, "abnormalFlag");
        OffsetDateTime observedAt = readTime(node, "observedAt");
        if (observedAt == null) observedAt = OffsetDateTime.now();
        // 化验明细 → 关联到所属 lab_report
        Long labReportId = resolveLabReportId(sourceSystem, readText(node, "labReportSourceId"));

        Long existingId = jdbc.query(
            "SELECT id FROM cdr_observation WHERE source_id = ? AND deleted_at IS NULL LIMIT 1",
            ps -> ps.setString(1, key),
            rs -> rs.next() ? rs.getLong(1) : null
        );
        if (existingId != null) {
            int n = jdbc.update(
                "UPDATE cdr_observation SET value_quantity = COALESCE(?, value_quantity), " +
                "value_unit = COALESCE(?, value_unit), value_string = COALESCE(?, value_string), " +
                "reference_range_low = COALESCE(?, reference_range_low), " +
                "reference_range_high = COALESCE(?, reference_range_high), " +
                "abnormal_flag = COALESCE(?, abnormal_flag), observed_at = COALESCE(?, observed_at), " +
                "lab_report_id = COALESCE(?, lab_report_id) " +
                "WHERE id = ?",
                value, unit, valStr, lo, hi, flag, observedAt, labReportId, existingId
            );
            return n > 0 ? 2 : 0;
        }
        long id = newId();
        int n = jdbc.update(
            "INSERT INTO cdr_observation (id, patient_id, encounter_id, code, label, category, " +
            "value_quantity, value_unit, value_string, reference_range_low, reference_range_high, " +
            "abnormal_flag, observed_at, source_id, source_system, lab_report_id) " +
            "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            id, patientId, encounterId, code, label, category,
            value, unit, valStr, lo, hi, flag, observedAt, key, sourceSystem, labReportId
        );
        return n > 0 ? 1 : 0;
    }

    private Long resolveLabReportId(String sourceSystem, String srcId) {
        if (srcId == null || srcId.isBlank()) return null;
        String key = sourceSystem + ":" + srcId;
        return jdbc.query(
            "SELECT id FROM cdr_lab_report WHERE source_id = ? AND deleted_at IS NULL LIMIT 1",
            ps -> ps.setString(1, key),
            rs -> rs.next() ? rs.getLong(1) : null
        );
    }

    // ============================= Condition (diagnosis) =============================

    public int upsertCondition(String sourceSystem, String sourceId, JsonNode node) {
        String key = sourceSystem + ":" + sourceId;
        Long patientId = resolvePatientId(sourceSystem, readText(node, "patientSourceId"));
        if (patientId == null) {
            log.debug("[cdr] condition {} 关联患者未找到，跳过", key);
            return 0;
        }
        Long encounterId = resolveEncounterId(sourceSystem, readText(node, "encounterSourceId"));
        String icdCode   = readText(node, "icd10Code");
        String icdLabel  = readText(node, "icd10Label");
        String srcCode   = readText(node, "sourceCode");
        String srcLabel  = readText(node, "sourceLabel");
        // 至少 source_label 或 icd10_label 必须有
        if ((icdLabel == null || icdLabel.isBlank()) && (srcLabel == null || srcLabel.isBlank())) {
            log.debug("[cdr] condition {} 缺诊断名称，跳过", key);
            return 0;
        }
        String category  = nz(readText(node, "category"), "secondary");
        String status    = nz(readText(node, "status"), "active");
        String onsetStr  = readText(node, "onsetDate");

        Long existingId = jdbc.query(
            "SELECT id FROM cdr_condition WHERE source_id = ? AND deleted_at IS NULL LIMIT 1",
            ps -> ps.setString(1, key),
            rs -> rs.next() ? rs.getLong(1) : null
        );
        if (existingId != null) {
            int n = jdbc.update(
                "UPDATE cdr_condition SET icd10_code = COALESCE(?, icd10_code), " +
                "icd10_label = COALESCE(?, icd10_label), source_code = COALESCE(?, source_code), " +
                "source_label = COALESCE(?, source_label), category = COALESCE(?, category), " +
                "status = COALESCE(?, status), onset_date = COALESCE(?::date, onset_date), " +
                "updated_at = now() WHERE id = ?",
                icdCode, icdLabel, srcCode, srcLabel, category, status, onsetStr, existingId
            );
            return n > 0 ? 2 : 0;
        }
        long id = newId();
        int n = jdbc.update(
            "INSERT INTO cdr_condition (id, patient_id, encounter_id, icd10_code, icd10_label, " +
            "source_code, source_label, category, status, onset_date, source_id, source_system) " +
            "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?::date, ?, ?)",
            id, patientId, encounterId, icdCode, icdLabel, srcCode, srcLabel,
            category, status, onsetStr, key, sourceSystem
        );
        return n > 0 ? 1 : 0;
    }

    // ============================= LabReport (panel level) =============================

    public int upsertLabReport(String sourceSystem, String sourceId, JsonNode node) {
        String key = sourceSystem + ":" + sourceId;
        Long patientId = resolvePatientId(sourceSystem, readText(node, "patientSourceId"));
        if (patientId == null) {
            log.debug("[cdr] labReport {} 关联患者未找到，跳过", key);
            return 0;
        }
        Long encounterId = resolveEncounterId(sourceSystem, readText(node, "encounterSourceId"));
        String panelCode = readText(node, "panelCode");
        String panelName = readText(node, "panelName");
        if (panelName == null || panelName.isBlank()) {
            log.debug("[cdr] labReport {} 缺 panelName，跳过", key);
            return 0;
        }
        OffsetDateTime orderedAt   = readTime(node, "orderedAt");
        OffsetDateTime collectedAt = readTime(node, "collectedAt");
        OffsetDateTime reportedAt  = readTime(node, "reportedAt");
        String specimen  = readText(node, "specimenType");
        String status    = nz(readText(node, "status"), "final");
        Boolean critical = readBool(node, "hasCritical");
        String note      = readText(node, "note");

        Long existingId = jdbc.query(
            "SELECT id FROM cdr_lab_report WHERE source_id = ? AND deleted_at IS NULL LIMIT 1",
            ps -> ps.setString(1, key),
            rs -> rs.next() ? rs.getLong(1) : null
        );
        if (existingId != null) {
            int n = jdbc.update(
                "UPDATE cdr_lab_report SET panel_code = COALESCE(?, panel_code), " +
                "panel_name = COALESCE(?, panel_name), ordered_at = COALESCE(?, ordered_at), " +
                "collected_at = COALESCE(?, collected_at), reported_at = COALESCE(?, reported_at), " +
                "specimen_type = COALESCE(?, specimen_type), status = COALESCE(?, status), " +
                "has_critical = COALESCE(?, has_critical), note = COALESCE(?, note), " +
                "updated_at = now() WHERE id = ?",
                panelCode, panelName, orderedAt, collectedAt, reportedAt,
                specimen, status, critical, note, existingId
            );
            return n > 0 ? 2 : 0;
        }
        long id = newId();
        int n = jdbc.update(
            "INSERT INTO cdr_lab_report (id, patient_id, encounter_id, panel_code, panel_name, " +
            "ordered_at, collected_at, reported_at, specimen_type, status, has_critical, note, " +
            "source_id, source_system) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            id, patientId, encounterId, panelCode, panelName,
            orderedAt, collectedAt, reportedAt, specimen, status,
            critical != null ? critical : false, note, key, sourceSystem
        );
        return n > 0 ? 1 : 0;
    }

    // ============================= DiagnosticReport (exam) =============================

    public int upsertDiagnosticReport(String sourceSystem, String sourceId, JsonNode node) {
        String key = sourceSystem + ":" + sourceId;
        Long patientId = resolvePatientId(sourceSystem, readText(node, "patientSourceId"));
        if (patientId == null) {
            log.debug("[cdr] diagnosticReport {} 关联患者未找到，跳过", key);
            return 0;
        }
        Long encounterId = resolveEncounterId(sourceSystem, readText(node, "encounterSourceId"));
        String code      = readText(node, "code");
        String category  = readText(node, "category");
        String text      = readText(node, "reportText");
        String concl     = readText(node, "conclusion");
        OffsetDateTime issued = readTime(node, "issuedAt");

        Long existingId = jdbc.query(
            "SELECT id FROM cdr_diagnostic_report WHERE source_id = ? AND deleted_at IS NULL LIMIT 1",
            ps -> ps.setString(1, key),
            rs -> rs.next() ? rs.getLong(1) : null
        );
        if (existingId != null) {
            int n = jdbc.update(
                "UPDATE cdr_diagnostic_report SET code = COALESCE(?, code), " +
                "category = COALESCE(?, category), report_text = COALESCE(?, report_text), " +
                "conclusion = COALESCE(?, conclusion), issued_at = COALESCE(?, issued_at) " +
                "WHERE id = ?",
                code, category, text, concl, issued, existingId
            );
            return n > 0 ? 2 : 0;
        }
        long id = newId();
        int n = jdbc.update(
            "INSERT INTO cdr_diagnostic_report (id, patient_id, encounter_id, code, category, " +
            "report_text, conclusion, issued_at, source_id, source_system) " +
            "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            id, patientId, encounterId, code, category, text, concl, issued, key, sourceSystem
        );
        return n > 0 ? 1 : 0;
    }

    // ============================= ProgressNote =============================

    public int upsertProgressNote(String sourceSystem, String sourceId, JsonNode node) {
        String key = sourceSystem + ":" + sourceId;
        Long patientId = resolvePatientId(sourceSystem, readText(node, "patientSourceId"));
        if (patientId == null) {
            log.debug("[cdr] progressNote {} 关联患者未找到，跳过", key);
            return 0;
        }
        Long encounterId = resolveEncounterId(sourceSystem, readText(node, "encounterSourceId"));
        OffsetDateTime recordedAt = readTime(node, "recordedAt");
        if (recordedAt == null) recordedAt = OffsetDateTime.now();
        String category  = readText(node, "category");
        String title     = readText(node, "title");
        String content   = readText(node, "content");
        String author    = readText(node, "authorName");
        if (content == null || content.isBlank()) {
            log.debug("[cdr] progressNote {} 缺 content，跳过", key);
            return 0;
        }

        Long existingId = jdbc.query(
            "SELECT id FROM cdr_progress_note WHERE source_id = ? AND deleted_at IS NULL LIMIT 1",
            ps -> ps.setString(1, key),
            rs -> rs.next() ? rs.getLong(1) : null
        );
        if (existingId != null) {
            int n = jdbc.update(
                "UPDATE cdr_progress_note SET category = COALESCE(?, category), " +
                "title = COALESCE(?, title), content = COALESCE(?, content), " +
                "author_name = COALESCE(?, author_name), recorded_at = COALESCE(?, recorded_at) " +
                "WHERE id = ?",
                category, title, content, author, recordedAt, existingId
            );
            return n > 0 ? 2 : 0;
        }
        long id = newId();
        int n = jdbc.update(
            "INSERT INTO cdr_progress_note (id, patient_id, encounter_id, recorded_at, " +
            "category, title, content, author_name, source_id, source_system) " +
            "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            id, patientId, encounterId, recordedAt, category, title, content, author, key, sourceSystem
        );
        return n > 0 ? 1 : 0;
    }

    // ============================= MedicationRequest =============================

    public int upsertMedicationRequest(String sourceSystem, String sourceId, JsonNode node) {
        String key = sourceSystem + ":" + sourceId;
        Long patientId = resolvePatientId(sourceSystem, readText(node, "patientSourceId"));
        if (patientId == null) {
            log.debug("[cdr] medicationRequest {} 关联患者未找到，跳过", key);
            return 0;
        }
        Long encounterId = resolveEncounterId(sourceSystem, readText(node, "encounterSourceId"));
        String drugCode  = readText(node, "drugCode");
        String drugName  = readText(node, "drugName");
        if (drugName == null || drugName.isBlank()) {
            log.debug("[cdr] medicationRequest {} 缺 drugName，跳过", key);
            return 0;
        }
        String atc       = readText(node, "atcCode");
        BigDecimal dosage = readDecimal(node, "dosage");
        String dosageUnit = readText(node, "dosageUnit");
        String freq      = readText(node, "frequency");
        String route     = readText(node, "route");
        OffsetDateTime startAt = readTime(node, "startAt");
        OffsetDateTime endAt   = readTime(node, "endAt");
        String status    = nz(readText(node, "status"), "active");
        String prescriberName = readText(node, "prescriberName");
        String note      = readText(node, "note");

        Long existingId = jdbc.query(
            "SELECT id FROM cdr_medication_request WHERE source_id = ? AND deleted_at IS NULL LIMIT 1",
            ps -> ps.setString(1, key),
            rs -> rs.next() ? rs.getLong(1) : null
        );
        if (existingId != null) {
            int n = jdbc.update(
                "UPDATE cdr_medication_request SET drug_code = COALESCE(?, drug_code), " +
                "drug_name = COALESCE(?, drug_name), atc_code = COALESCE(?, atc_code), " +
                "dosage = COALESCE(?, dosage), dosage_unit = COALESCE(?, dosage_unit), " +
                "frequency = COALESCE(?, frequency), route = COALESCE(?, route), " +
                "start_at = COALESCE(?, start_at), end_at = COALESCE(?, end_at), " +
                "status = COALESCE(?, status), prescriber_name = COALESCE(?, prescriber_name), " +
                "note = COALESCE(NULLIF(?, ''), note), " +
                "updated_at = now(), version = version + 1 WHERE id = ?",
                drugCode, drugName, atc, dosage, dosageUnit, freq, route,
                startAt, endAt, status, prescriberName, note, existingId
            );
            return n > 0 ? 2 : 0;
        }
        long id = newId();
        int n = jdbc.update(
            "INSERT INTO cdr_medication_request (id, patient_id, encounter_id, source_id, " +
            "drug_code, drug_name, atc_code, dosage, dosage_unit, frequency, route, " +
            "start_at, end_at, status, prescriber_name, note) " +
            "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULLIF(?, ''))",
            id, patientId, encounterId, key,
            drugCode, drugName, atc, dosage, dosageUnit, freq, route,
            startAt, endAt, status, prescriberName, note
        );
        return n > 0 ? 1 : 0;
    }

    // ============================= helpers =============================

    private Long resolvePatientId(String sourceSystem, String srcId) {
        if (srcId == null || srcId.isBlank()) return null;
        return jdbc.query(
            "SELECT id FROM cdr_patient WHERE source_system = ? AND source_id = ? AND deleted_at IS NULL LIMIT 1",
            ps -> { ps.setString(1, sourceSystem); ps.setString(2, srcId); },
            rs -> rs.next() ? rs.getLong(1) : null
        );
    }

    private Long resolveEncounterId(String sourceSystem, String srcId) {
        if (srcId == null || srcId.isBlank()) return null;
        String key = sourceSystem + ":" + srcId;
        return jdbc.query(
            "SELECT id FROM cdr_encounter WHERE source_id = ? AND deleted_at IS NULL LIMIT 1",
            ps -> ps.setString(1, key),
            rs -> rs.next() ? rs.getLong(1) : null
        );
    }

    private String readText(JsonNode node, String field) {
        if (node == null) return null;
        JsonNode v = node.get(field);
        return v == null || v.isNull() ? null : v.asText();
    }

    private Boolean readBool(JsonNode node, String field) {
        if (node == null) return null;
        JsonNode v = node.get(field);
        if (v == null || v.isNull()) return null;
        if (v.isBoolean()) return v.asBoolean();
        String s = v.asText().trim().toLowerCase();
        if (s.equals("true") || s.equals("t") || s.equals("1") || s.equals("y") || s.equals("yes")) return true;
        if (s.equals("false")|| s.equals("f") || s.equals("0") || s.equals("n") || s.equals("no"))  return false;
        return null;
    }

    private BigDecimal readDecimal(JsonNode node, String field) {
        if (node == null) return null;
        JsonNode v = node.get(field);
        if (v == null || v.isNull()) return null;
        try { return new BigDecimal(v.asText()); } catch (Exception e) { return null; }
    }

    private OffsetDateTime readTime(JsonNode node, String field) {
        String s = readText(node, field);
        if (s == null || s.isBlank()) return null;
        try { return OffsetDateTime.parse(s); } catch (Exception e) {
            try { return OffsetDateTime.parse(s + "Z"); } catch (Exception e2) { return null; }
        }
    }

    private String nz(String s, String def) { return (s == null || s.isBlank()) ? def : s; }

    private long newId() {
        return System.currentTimeMillis() * 1000L + (long) (Math.random() * 1000);
    }
}
