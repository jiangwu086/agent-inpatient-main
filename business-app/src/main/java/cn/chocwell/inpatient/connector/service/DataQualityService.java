package cn.chocwell.inpatient.connector.service;

import cn.chocwell.inpatient.connector.dto.DataQualitySummaryDto;
import cn.chocwell.inpatient.connector.entity.ConnectorSource;
import cn.chocwell.inpatient.connector.mapper.ConnectorSourceMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;

/**
 * DataQuality 聚合服务：只展示来自连接器日志、raw_event、字典和 CDR 表的实时统计。
 */
@Service
public class DataQualityService {
    private final ConnectorSourceMapper sourceMapper;
    private final JdbcTemplate jdbc;

    public DataQualityService(ConnectorSourceMapper sourceMapper, JdbcTemplate jdbc) {
        this.sourceMapper = sourceMapper;
        this.jdbc = jdbc;
    }

    public DataQualitySummaryDto summary() {
        DataQualitySummaryDto d = new DataQualitySummaryDto();
        d.setFieldCoverage(metric(cdrFieldCoverage(null), 0.0, 0.95));
        d.setDictMatchRate(metric(dictionaryMatchRate(), 0.0, 0.95));
        d.setParseFailureRate(metric(rawParseFailureRate(null), 0.0, 0.01));
        d.setRawStorageGb(rawStorageGb());

        List<DataQualitySummaryDto.SourceQuality> sqs = new ArrayList<>();
        QueryWrapper<ConnectorSource> qw = new QueryWrapper<ConnectorSource>().isNull("deleted_at");
        for (ConnectorSource s : sourceMapper.selectList(qw)) {
            DataQualitySummaryDto.SourceQuality sq = new DataQualitySummaryDto.SourceQuality();
            sq.setCode(s.getCode());
            sq.setName(s.getName());
            sq.setCoverage(cdrFieldCoverage(s.getCode()));
            sq.setMatchRate(dictionaryMatchRate());
            sq.setParseRate(1.0 - rawParseFailureRate(s.getId()));
            sq.setTodayCount(todayRawEvents(s.getId()));
            sq.setStatus(s.getStatus());
            sqs.add(sq);
        }
        d.setSources(sqs);
        d.setTopIssueFields(topIssueFields());
        return d;
    }

    public List<DataQualitySummaryDto.SourceQuality> coverage() {
        return summary().getSources();
    }

    public List<DataQualitySummaryDto.IssueField> anomalies() {
        return summary().getTopIssueFields();
    }

    private static DataQualitySummaryDto.Metric metric(double v, double trend, double baseline) {
        DataQualitySummaryDto.Metric m = new DataQualitySummaryDto.Metric();
        m.setValue(clamp01(v)); m.setTrend(trend); m.setBaseline(baseline);
        return m;
    }

    private static DataQualitySummaryDto.IssueField issue(String field, double v, String reason) {
        DataQualitySummaryDto.IssueField i = new DataQualitySummaryDto.IssueField();
        i.setField(field); i.setValue(v); i.setReason(reason);
        return i;
    }

    private double cdrFieldCoverage(String sourceCode) {
        long present = 0;
        long total = 0;
        for (Coverage c : List.of(
                coverage("cdr_patient", "mrn", sourceCode),
                coverage("cdr_patient", "name", sourceCode),
                coverage("cdr_patient", "gender", sourceCode),
                coverage("cdr_patient", "birth_date", sourceCode),
                coverage("cdr_encounter", "source_id", sourceCode),
                coverage("cdr_encounter", "patient_id", sourceCode),
                coverage("cdr_encounter", "bed_no", sourceCode),
                coverage("cdr_encounter", "admitted_at", sourceCode),
                coverage("cdr_medication_request", "drug_code", sourceCode),
                coverage("cdr_medication_request", "drug_name", sourceCode),
                coverage("cdr_medication_request", "dosage", sourceCode),
                coverage("cdr_medication_request", "frequency", sourceCode),
                coverage("cdr_medication_request", "route", sourceCode),
                coverage("cdr_medication_request", "start_at", sourceCode),
                coverage("cdr_observation", "code", sourceCode),
                coverage("cdr_observation", "observed_at", sourceCode),
                observationValueCoverage(sourceCode)
        )) {
            present += c.present();
            total += c.total();
        }
        if (total == 0) return 0.0;
        return clamp01((double) present / total);
    }

    private Coverage coverage(String table, String column, String sourceCode) {
        String filter = sourceCode == null ? "" : " AND source_system = ?";
        String sql = "SELECT COUNT(*)::bigint AS total, " +
                "SUM(CASE WHEN " + column + " IS NOT NULL " +
                ("gender".equals(column) ? "AND " + column + " <> 'unknown' " : "") +
                "THEN 1 ELSE 0 END)::bigint AS present " +
                "FROM " + table + " WHERE deleted_at IS NULL" + filter;
        return queryCoverage(sql, sourceCode);
    }

    private Coverage observationValueCoverage(String sourceCode) {
        String filter = sourceCode == null ? "" : " AND source_system = ?";
        String sql = "SELECT COUNT(*)::bigint AS total, " +
                "SUM(CASE WHEN value_quantity IS NOT NULL OR NULLIF(value_string, '') IS NOT NULL THEN 1 ELSE 0 END)::bigint AS present " +
                "FROM cdr_observation WHERE deleted_at IS NULL" + filter;
        return queryCoverage(sql, sourceCode);
    }

    private Coverage queryCoverage(String sql, String sourceCode) {
        try {
            return jdbc.query(sql,
                    sourceCode == null ? ps -> {} : ps -> ps.setString(1, sourceCode),
                    rs -> rs.next() ? new Coverage(rs.getLong("present"), rs.getLong("total")) : new Coverage(0, 0));
        } catch (Exception e) {
            return new Coverage(0, 0);
        }
    }

    private double dictionaryMatchRate() {
        return ratio(
                "SELECT COUNT(*) FROM connector_dictionary_entry",
                "SELECT COUNT(*) FROM connector_dictionary_entry WHERE match_status IN ('auto','human_confirmed')"
        );
    }

    private double rawParseFailureRate(Long sourceId) {
        String filter = sourceId == null ? "" : " AND source_id = ?";
        long total = queryLong("SELECT COUNT(*) FROM raw_event WHERE received_at >= now() - interval '7 days'" + filter, sourceId);
        if (total == 0) return 0.0;
        long failed = queryLong("SELECT COUNT(*) FROM raw_event WHERE received_at >= now() - interval '7 days' " +
                "AND process_status = 'failed'" + filter, sourceId);
        return clamp01((double) failed / total);
    }

    private long todayRawEvents(Long sourceId) {
        return queryLong("SELECT COUNT(*) FROM raw_event WHERE source_id = ? AND received_at >= CURRENT_DATE", sourceId);
    }

    private double rawStorageGb() {
        long bytes = queryLong("SELECT COALESCE(pg_total_relation_size('raw_event'), 0)", null);
        return Math.round((bytes / 1024.0 / 1024.0 / 1024.0) * 1000.0) / 1000.0;
    }

    private List<DataQualitySummaryDto.IssueField> topIssueFields() {
        List<DataQualitySummaryDto.IssueField> out = new ArrayList<>();
        addIssue(out, "Patient.birth_date", coverage("cdr_patient", "birth_date", null));
        addIssue(out, "Patient.gender", coverage("cdr_patient", "gender", null));
        addIssue(out, "Encounter.bed_no", coverage("cdr_encounter", "bed_no", null));
        addIssue(out, "Encounter.admitted_at", coverage("cdr_encounter", "admitted_at", null));
        addIssue(out, "Medication.drug_code", coverage("cdr_medication_request", "drug_code", null));
        addIssue(out, "Medication.dosage", coverage("cdr_medication_request", "dosage", null));
        addIssue(out, "Medication.frequency", coverage("cdr_medication_request", "frequency", null));
        addIssue(out, "Observation.value", observationValueCoverage(null));
        out.sort((a, b) -> Double.compare(a.getValue(), b.getValue()));
        return out.stream().limit(6).toList();
    }

    private void addIssue(List<DataQualitySummaryDto.IssueField> out, String field, Coverage c) {
        if (c.total() == 0) return;
        double rate = clamp01((double) c.present() / c.total());
        long missing = c.total() - c.present();
        if (missing > 0) {
            out.add(issue(field, rate, "CDR 关键字段缺失 " + missing + "/" + c.total()));
        }
    }

    private double ratio(String totalSql, String hitSql) {
        long total = queryLong(totalSql, null);
        if (total == 0) return 0.0;
        return clamp01((double) queryLong(hitSql, null) / total);
    }

    private long queryLong(String sql, Long arg) {
        try {
            Long v = arg == null
                    ? jdbc.queryForObject(sql, Long.class)
                    : jdbc.queryForObject(sql, Long.class, arg);
            return v == null ? 0 : v;
        } catch (Exception e) {
            return 0;
        }
    }

    private static double clamp01(double v) {
        if (Double.isNaN(v) || Double.isInfinite(v)) return 0.0;
        return Math.max(0.0, Math.min(1.0, v));
    }

    private record Coverage(long present, long total) {}
}
