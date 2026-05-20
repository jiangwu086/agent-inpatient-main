package cn.chocwell.inpatient.cockpit.service;

import cn.chocwell.inpatient.cockpit.dto.*;
import cn.chocwell.inpatient.cockpit.mapper.CockpitDirectorMapper;
import cn.chocwell.inpatient.cockpit.mapper.CockpitHospitalMapper;
import cn.chocwell.inpatient.cockpit.mapper.CockpitOperationsMapper;
import cn.chocwell.inpatient.settings.service.SysConfigService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.*;

/**
 * 驾驶舱聚合服务（B7）。
 *
 * <p>设计：mv 提供主体字段；service 层补充实时算的二级对象，并加 Redis 60s 缓存（合同 ADR D17）。
 */
@Service
public class CockpitService {

    private static final String CACHE_PREFIX = "cockpit:";
    private static final Duration CACHE_TTL = Duration.ofSeconds(60);
    private static final long DEFAULT_ORG = 1L;

    private final CockpitDirectorMapper directorMapper;
    private final CockpitHospitalMapper hospitalMapper;
    private final CockpitOperationsMapper operationsMapper;
    private final SysConfigService configService;
    private final ObjectMapper om;
    private final StringRedisTemplate redis;

    public CockpitService(CockpitDirectorMapper directorMapper,
                          CockpitHospitalMapper hospitalMapper,
                          CockpitOperationsMapper operationsMapper,
                          SysConfigService configService,
                          ObjectMapper om,
                          @Autowired(required = false) StringRedisTemplate redis) {
        this.directorMapper = directorMapper;
        this.hospitalMapper = hospitalMapper;
        this.operationsMapper = operationsMapper;
        this.configService = configService;
        this.om = om;
        this.redis = redis;
    }

    public CockpitEnvelope<CockpitDirectorDataDto> director() {
        return cached("director", CockpitDirectorDataDto.class, this::buildDirector);
    }

    public CockpitEnvelope<CockpitHospitalDataDto> hospital() {
        return cached("hospital", CockpitHospitalDataDto.class, this::buildHospital);
    }

    public CockpitEnvelope<CockpitOperationsDataDto> operations() {
        return cached("operations", CockpitOperationsDataDto.class, this::buildOperations);
    }

    public void invalidateCache() {
        if (redis == null) return;
        try {
            redis.delete(List.of(CACHE_PREFIX + "director", CACHE_PREFIX + "hospital", CACHE_PREFIX + "operations"));
        } catch (Exception ignored) { /* 降级 */ }
    }

    // ─── Director ─────────────────────────────────────────────────────
    CockpitEnvelope<CockpitDirectorDataDto> buildDirector() {
        Map<String, Object> mv = safeMapSelect(() -> directorMapper.selectByOrg(DEFAULT_ORG));
        CockpitDirectorDataDto d = new CockpitDirectorDataDto();
        d.setHospital(systemConfigStr("product_name", "院内 AI 药师工作平台"));
        d.setDepartment("药剂科");
        LocalDate asOf = toLocalDate(mv.get("as_of"));
        d.setAsOf(asOf.toString());

        long todayReview = asLong(mv.get("today_review"));
        long todayIntercept = asLong(mv.get("today_intercepted"));
        long monthReview = asLong(mv.get("month_review"));
        long monthApproved = asLong(mv.get("month_approved"));
        long monthAdr = asLong(mv.get("month_adr"));
        long todayAgentCalls = asLong(mv.get("today_agent_calls"));
        long savedCostYuan = asLong(mv.get("saved_cost_yuan"));
        long highRisk = asLong(mv.get("high_risk_patients"));
        long mediumRisk = asLong(mv.get("medium_risk_patients"));

        // workload
        CockpitDirectorDataDto.Workload w = new CockpitDirectorDataDto.Workload();
        w.setTodayReview(todayReview);
        w.setMonthReview(monthReview);
        d.setWorkload(w);

        // intervention
        long perInterceptYuan = configService.getLong("business_rule", "average_intercept_save_yuan", 85L);
        long monthIntercepted = Math.max(0, monthReview - monthApproved);
        CockpitDirectorDataDto.Intervention iv = new CockpitDirectorDataDto.Intervention();
        iv.setMonthCount(monthIntercepted);
        iv.setAcceptRate(monthReview > 0 ? (double) monthApproved / monthReview : 0d);
        iv.setHighRiskBlocked(highRisk);
        iv.setSavedCostYuan(monthIntercepted * perInterceptYuan);
        d.setIntervention(iv);

        // agents
        CockpitDirectorDataDto.Agents ag = new CockpitDirectorDataDto.Agents();
        ag.setMonthCalls(todayAgentCalls);
        ag.setOverallAcceptRate(0d);
        List<CockpitDirectorDataDto.AgentTopRow> top5 = new ArrayList<>();
        try {
            for (Map<String, Object> row : directorMapper.top5Agents()) {
                CockpitDirectorDataDto.AgentTopRow r = new CockpitDirectorDataDto.AgentTopRow();
                r.setName(str(row.get("name")));
                r.setCalls(asLong(row.get("calls")));
                r.setAcceptRate(asDouble(row.get("accept_rate")));
                top5.add(r);
            }
        } catch (Exception ignored) { /* 表为空时返回空 */ }
        ag.setTop5(top5);
        d.setAgents(ag);

        // quality
        CockpitDirectorDataDto.Quality q = new CockpitDirectorDataDto.Quality();
        q.setIrrationalRx(monthIntercepted);
        q.setAdrReports(monthAdr);
        q.setCriticalValueAvgMin(0d);
        d.setQuality(q);

        // 今日审方风险分布
        CockpitDirectorDataDto.TodayReview tr = new CockpitDirectorDataDto.TodayReview();
        tr.setTotal(todayReview);
        tr.setIntercepted(todayIntercept);
        tr.setInterceptRate(todayReview > 0 ? (double) todayIntercept / todayReview : 0d);
        List<CockpitDirectorDataDto.ByRiskRow> byRisk = new ArrayList<>();
        try {
            for (Map<String, Object> row : directorMapper.todayReviewByRisk()) {
                CockpitDirectorDataDto.ByRiskRow br = new CockpitDirectorDataDto.ByRiskRow();
                br.setLevel(translateRisk(str(row.get("level"))));
                br.setCount(asLong(row.get("cnt")));
                byRisk.add(br);
            }
        } catch (Exception ignored) {}
        tr.setByRisk(byRisk);
        d.setTodayReview(tr);

        // severe adr timeline
        List<CockpitDirectorDataDto.SevereAdrTimeline> adrLine = new ArrayList<>();
        try {
            for (Map<String, Object> row : directorMapper.severeAdr30d()) {
                CockpitDirectorDataDto.SevereAdrTimeline s = new CockpitDirectorDataDto.SevereAdrTimeline();
                s.setDate(str(row.get("date")));
                s.setPatient(str(row.get("patient_id")));
                s.setDrug(str(row.get("drug")));
                Object g = row.get("grade");
                if (g instanceof Number n) s.setGrade(n.intValue());
                s.setOutcome(str(row.get("outcome")));
                adrLine.add(s);
            }
        } catch (Exception ignored) {}
        d.setSevereAdrTimeline(adrLine);

        OffsetDateTime gen = toOffsetDateTime(mv.get("generated_at"));
        return CockpitEnvelope.of(asOf, gen, d);
    }

    // ─── Hospital ────────────────────────────────────────────────────
    CockpitEnvelope<CockpitHospitalDataDto> buildHospital() {
        Map<String, Object> mv = safeMapSelect(() -> hospitalMapper.selectByOrg(DEFAULT_ORG));
        CockpitHospitalDataDto h = new CockpitHospitalDataDto();
        h.setHospital(systemConfigStr("product_name", "院内 AI 药师工作平台"));
        LocalDate asOf = toLocalDate(mv.get("as_of"));
        h.setAsOf(asOf.toString());

        CockpitHospitalDataDto.Ops ops = new CockpitHospitalDataDto.Ops();
        ops.setInHouse(asLong(mv.get("in_patients")));
        ops.setTodayAdmission(asLong(mv.get("admission_today")));
        ops.setTodayDischarge(asLong(mv.get("discharge_today")));
        ops.setBedUseRate(asDouble(mv.get("bed_occupancy_pct")));
        ops.setAvgLosDays(asDouble(mv.get("avg_los_day")));
        ops.setCriticalCount(asLong(mv.get("icu_patients")));
        h.setOps(ops);

        CockpitHospitalDataDto.DrugSafety ds = new CockpitHospitalDataDto.DrugSafety();
        ds.setTodayAdr(asLong(mv.get("today_adr")));
        h.setDrugSafety(ds);

        CockpitHospitalDataDto.AiValue av = new CockpitHospitalDataDto.AiValue();
        av.setMonthAgentCalls(asLong(mv.get("month_ai_calls")));
        long monthAcc = asLong(mv.get("month_ai_accepted"));
        long monthCalls = av.getMonthAgentCalls();
        av.setMonthSavedYuan(0d);
        av.setMonthSavedHours(0d);
        av.setSystemSla(monthCalls > 0 ? (double) monthAcc / monthCalls : 0d);
        h.setAiValue(av);

        // Today extra
        CockpitHospitalDataDto.TodayExtra te = new CockpitHospitalDataDto.TodayExtra();
        te.setSurgery(asLong(mv.get("surgery_today")));
        te.setEmergency(asLong(mv.get("er_today")));
        te.setOutpatient(asLong(mv.get("clinic_today")));
        h.setTodayExtra(te);

        // finance
        CockpitHospitalDataDto.Finance finance = new CockpitHospitalDataDto.Finance();
        finance.setMonthDrugRevenueWan(asLong(mv.get("month_drug_revenue_cents")) / 100.0 / 10000.0);
        finance.setDrugRatioPct(asDouble(mv.get("drug_ratio_pct")));
        h.setFinance(finance);

        // ward heat
        List<CockpitHospitalDataDto.WardBedHeat> heat = new ArrayList<>();
        try {
            for (Map<String, Object> row : hospitalMapper.wardHeat()) {
                CockpitHospitalDataDto.WardBedHeat r = new CockpitHospitalDataDto.WardBedHeat();
                r.setWard(str(row.get("ward")));
                r.setTotal(asLong(row.get("total")));
                r.setUsed(asLong(row.get("used")));
                double rate = asDouble(row.get("rate"));
                r.setRate(rate);
                r.setTone(rate >= 0.95 ? "danger" : rate >= 0.85 ? "warn" : "ok");
                heat.add(r);
            }
        } catch (Exception ignored) {}
        h.setWardBedHeat(heat);

        // ops 30d trend
        CockpitHospitalDataDto.Ops30dTrend trend = new CockpitHospitalDataDto.Ops30dTrend();
        trend.setDates(new ArrayList<>());
        trend.setAdmission(new ArrayList<>());
        trend.setDischarge(new ArrayList<>());
        trend.setBedRate(new ArrayList<>());
        try {
            for (Map<String, Object> row : hospitalMapper.ops30dTrend()) {
                trend.getDates().add(str(row.get("date")));
                trend.getAdmission().add(asLong(row.get("admissions")));
                trend.getDischarge().add(asLong(row.get("discharges")));
                trend.getBedRate().add(asDouble(row.get("bed_rate")));
            }
        } catch (Exception ignored) {}
        h.setOps30dTrend(trend);

        // connector health
        List<CockpitHospitalDataDto.ConnectorHealth> chs = new ArrayList<>();
        try {
            for (Map<String, Object> row : hospitalMapper.connectorHealth()) {
                CockpitHospitalDataDto.ConnectorHealth c = new CockpitHospitalDataDto.ConnectorHealth();
                c.setCode(str(row.get("code")));
                c.setName(str(row.get("name")));
                c.setStatus(str(row.get("status")));
                c.setRate(asDouble(row.get("success_rate")));
                chs.add(c);
            }
        } catch (Exception ignored) {}
        CockpitHospitalDataDto.Health health = new CockpitHospitalDataDto.Health();
        health.setConnectors(chs);
        h.setHealth(health);

        // security events
        List<CockpitHospitalDataDto.SecurityEvent> sec = new ArrayList<>();
        try {
            for (Map<String, Object> row : hospitalMapper.securityEvents30d()) {
                CockpitHospitalDataDto.SecurityEvent s = new CockpitHospitalDataDto.SecurityEvent();
                s.setType(str(row.get("type")));
                s.setCount(asLong(row.get("cnt")));
                String sev = str(row.get("severity"));
                s.setTone("critical".equals(sev) ? "danger" : "warning".equals(sev) ? "warn" : "ok");
                sec.add(s);
            }
        } catch (Exception ignored) {}
        h.setSecurityEvents(sec);

        OffsetDateTime gen = toOffsetDateTime(mv.get("generated_at"));
        return CockpitEnvelope.of(asOf, gen, h);
    }

    // ─── Operations ──────────────────────────────────────────────────
    CockpitEnvelope<CockpitOperationsDataDto> buildOperations() {
        Map<String, Object> mv = safeMapSelect(() -> operationsMapper.selectByOrg(DEFAULT_ORG));
        CockpitOperationsDataDto o = new CockpitOperationsDataDto();
        o.setHospital(systemConfigStr("product_name", "院内 AI 药师工作平台"));
        LocalDate asOf = toLocalDate(mv.get("as_of"));
        o.setAsOf(asOf.toString());

        CockpitOperationsDataDto.Token tk = new CockpitOperationsDataDto.Token();
        tk.setMonthInput(asLong(mv.get("month_tokens_in")));
        tk.setMonthOutput(asLong(mv.get("month_tokens_out")));
        tk.setTrend7d(new ArrayList<>());
        try {
            for (Map<String, Object> row : operationsMapper.tokenTrend7d()) {
                tk.getTrend7d().add(asLong(row.get("tin")) + asLong(row.get("tout")));
            }
        } catch (Exception ignored) {}
        if (!tk.getTrend7d().isEmpty()) {
            long sum = 0; for (Long l : tk.getTrend7d()) sum += l;
            tk.setDailyAvg(sum / tk.getTrend7d().size());
        }
        o.setToken(tk);

        CockpitOperationsDataDto.Alerts al = new CockpitOperationsDataDto.Alerts();
        al.setP0(asLong(mv.get("active_p0_alerts")));
        al.setP1(asLong(mv.get("active_p1_alerts")));
        o.setAlerts(al);

        // agent accept
        List<CockpitOperationsDataDto.AgentAcceptRow> accept = new ArrayList<>();
        try {
            for (Map<String, Object> row : operationsMapper.agentAccept()) {
                CockpitOperationsDataDto.AgentAcceptRow r = new CockpitOperationsDataDto.AgentAcceptRow();
                r.setName(str(row.get("name")));
                r.setCalls(asLong(row.get("calls")));
                r.setAcceptRate(asDouble(row.get("accept_rate")));
                accept.add(r);
            }
        } catch (Exception ignored) {}
        o.setAgentAccept(accept);

        // skill top
        List<CockpitOperationsDataDto.SkillTopRow> skills = new ArrayList<>();
        try {
            for (Map<String, Object> row : operationsMapper.skillTop()) {
                CockpitOperationsDataDto.SkillTopRow r = new CockpitOperationsDataDto.SkillTopRow();
                r.setName(str(row.get("name")));
                r.setCalls(asLong(row.get("calls")));
                r.setErrorRate(asDouble(row.get("error_rate")));
                skills.add(r);
            }
        } catch (Exception ignored) {}
        o.setSkillTop(skills);

        // connectors
        List<CockpitOperationsDataDto.ConnectorSeries> conns = new ArrayList<>();
        try {
            for (Map<String, Object> row : operationsMapper.connectors()) {
                CockpitOperationsDataDto.ConnectorSeries c = new CockpitOperationsDataDto.ConnectorSeries();
                c.setCode(str(row.get("code")));
                c.setName(str(row.get("name")));
                c.setRatePerHour(asDouble(row.get("success_rate")));
                c.setSeries(new ArrayList<>());
                conns.add(c);
            }
        } catch (Exception ignored) {}
        o.setConnectors(conns);

        // call trend 30d → group dates
        CockpitOperationsDataDto.CallTrend30d ct = new CockpitOperationsDataDto.CallTrend30d();
        ct.setDates(new ArrayList<>());
        ct.setSeries(new ArrayList<>());
        o.setCallTrend30d(ct);

        OffsetDateTime gen = toOffsetDateTime(mv.get("generated_at"));
        return CockpitEnvelope.of(asOf, gen, o);
    }

    // ─── helpers ─────────────────────────────────────────────────────
    @FunctionalInterface
    interface Builder<T> { CockpitEnvelope<T> build(); }

    @SuppressWarnings("unchecked")
    <T> CockpitEnvelope<T> cached(String key, Class<T> dataClass, Builder<T> builder) {
        String cacheKey = CACHE_PREFIX + key;
        if (redis != null) {
            try {
                String cached = redis.opsForValue().get(cacheKey);
                if (cached != null) {
                    return om.readValue(cached, om.getTypeFactory().constructParametricType(CockpitEnvelope.class, dataClass));
                }
            } catch (Exception ignored) {}
        }
        CockpitEnvelope<T> env = builder.build();
        if (redis != null) {
            try {
                redis.opsForValue().set(cacheKey, om.writeValueAsString(env), CACHE_TTL);
            } catch (Exception ignored) {}
        }
        return env;
    }

    private Map<String, Object> safeMapSelect(java.util.function.Supplier<Map<String, Object>> s) {
        try {
            Map<String, Object> m = s.get();
            return m == null ? new HashMap<>() : m;
        } catch (Exception e) {
            return new HashMap<>();
        }
    }

    private String systemConfigStr(String key, String def) {
        try {
            Object v = configService.getValue("system", key);
            return v == null ? def : v.toString();
        } catch (Exception e) {
            return def;
        }
    }

    private static long asLong(Object o) {
        if (o == null) return 0L;
        if (o instanceof Number n) return n.longValue();
        try { return Long.parseLong(o.toString()); } catch (Exception e) { return 0L; }
    }

    private static double asDouble(Object o) {
        if (o == null) return 0d;
        if (o instanceof Number n) return n.doubleValue();
        try { return Double.parseDouble(o.toString()); } catch (Exception e) { return 0d; }
    }

    private static String str(Object o) { return o == null ? null : o.toString(); }

    private static LocalDate toLocalDate(Object o) {
        if (o == null) return LocalDate.now();
        if (o instanceof LocalDate ld) return ld;
        if (o instanceof java.sql.Date d) return d.toLocalDate();
        if (o instanceof java.util.Date d) return d.toInstant().atZone(java.time.ZoneId.systemDefault()).toLocalDate();
        if (o instanceof CharSequence s) return LocalDate.parse(s.toString().substring(0, Math.min(10, s.length())));
        return LocalDate.now();
    }

    private static OffsetDateTime toOffsetDateTime(Object o) {
        if (o == null) return OffsetDateTime.now();
        if (o instanceof OffsetDateTime odt) return odt;
        if (o instanceof java.sql.Timestamp ts) return ts.toInstant().atOffset(java.time.ZoneOffset.UTC);
        if (o instanceof java.time.Instant ins) return ins.atOffset(java.time.ZoneOffset.UTC);
        if (o instanceof java.util.Date d) return d.toInstant().atOffset(java.time.ZoneOffset.UTC);
        if (o instanceof CharSequence s) {
            try { return OffsetDateTime.parse(s.toString()); } catch (Exception e) { return OffsetDateTime.now(); }
        }
        return OffsetDateTime.now();
    }

    private static String translateRisk(String level) {
        if (level == null) return "提示";
        return switch (level) {
            case "high" -> "高危";
            case "medium" -> "中危";
            case "low" -> "低危";
            default -> "提示";
        };
    }
}
