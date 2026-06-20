package cn.chocwell.inpatient.cohort.service;

import cn.chocwell.inpatient.cohort.dto.*;
import cn.chocwell.inpatient.cohort.entity.Cohort;
import cn.chocwell.inpatient.cohort.entity.CohortRuleCondition;
import cn.chocwell.inpatient.cohort.entity.CohortSubscription;
import cn.chocwell.inpatient.cohort.mapper.*;
import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.util.IdGenerator;
import cn.chocwell.inpatient.common.web.CurrentUserHolder;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class CohortService {

    private final CohortMapper mapper;
    private final CohortRuleConditionMapper ruleMapper;
    private final CohortSubscriptionMapper subMapper;
    private final CohortMemberMapper memberMapper;
    private final CohortSnapshotMapper snapshotMapper;
    private final CohortSnapshotService snapshotService;
    private final IdGenerator idGen;
    private final ObjectMapper json = new ObjectMapper();
    private final org.springframework.jdbc.core.JdbcTemplate jdbc;

    public CohortService(CohortMapper mapper,
                         CohortRuleConditionMapper ruleMapper,
                         CohortSubscriptionMapper subMapper,
                         CohortMemberMapper memberMapper,
                         CohortSnapshotMapper snapshotMapper,
                         CohortSnapshotService snapshotService,
                         IdGenerator idGen,
                         org.springframework.jdbc.core.JdbcTemplate jdbc) {
        this.mapper = mapper;
        this.ruleMapper = ruleMapper;
        this.subMapper = subMapper;
        this.memberMapper = memberMapper;
        this.snapshotMapper = snapshotMapper;
        this.snapshotService = snapshotService;
        this.idGen = idGen;
        this.jdbc = jdbc;
    }

    /**
     * 群组统计分析 — 含 Top 5 智能体执行频次 + Top 5 预警类型
     * 频次 = cohort_run × agent_id 聚合
     * 预警类型 = agent_execution.output_json->summary.categories 聚合（仅本群组成员的执行）
     */
    public Map<String, Object> stats(Long cohortId) {
        if (mapper.selectById(cohortId) == null) throw new BusinessException(ErrorCode.NOT_FOUND);

        // Top 5 智能体执行频次
        List<Map<String, Object>> agentFreq = jdbc.queryForList(
            "SELECT cr.agent_id AS \"agentId\", " +
            "       COALESCE(a.name, '智能体#' || cr.agent_id) AS \"agentName\", " +
            "       a.category AS \"agentCategory\", " +
            "       COUNT(*) AS \"count\" " +
            "FROM cohort_run cr " +
            "LEFT JOIN agent a ON a.id = cr.agent_id " +
            "WHERE cr.cohort_id = ? " +
            "GROUP BY cr.agent_id, a.name, a.category " +
            "ORDER BY COUNT(*) DESC LIMIT 5",
            cohortId);

        // Top 5 预警类型 — 从所有成员的 agent_execution.output_json.summary.categories[] 数 词频
        // 注意：Postgres `?` 是 JSONB 的"键存在"运算符，但 Spring JDBC 把 `?` 看成参数占位符 → 冲突
        // 改用 `(jsonb -> 'summary') IS NOT NULL` 等价检查
        List<Map<String, Object>> alertTypes = jdbc.queryForList(
            "SELECT cat AS \"category\", COUNT(*) AS \"count\" " +
            "FROM (" +
            "  SELECT jsonb_array_elements_text(e.output_json->'summary'->'categories') AS cat " +
            "  FROM agent_execution e " +
            "  WHERE e.deleted_at IS NULL " +
            "    AND e.patient_id IN (SELECT patient_id FROM cohort_member WHERE cohort_id = ? AND removed_at IS NULL)" +
            "    AND (e.output_json -> 'summary') IS NOT NULL" +
            ") t " +
            "GROUP BY cat " +
            "ORDER BY COUNT(*) DESC LIMIT 5",
            cohortId);

        // 历史成员变化趋势 — 30 天每日 cohort_snapshot.member_count（用最近 30 天每天一条快照）
        List<Map<String, Object>> memberTrend = jdbc.queryForList(
            "SELECT DATE(snapshot_at) AS \"date\", MAX(member_count) AS \"count\" " +
            "FROM cohort_snapshot " +
            "WHERE cohort_id = ? AND snapshot_at >= NOW() - INTERVAL '30 days' " +
            "GROUP BY DATE(snapshot_at) ORDER BY DATE(snapshot_at)",
            cohortId);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("agentFreqTop5", agentFreq);
        out.put("alertTypeTop5", alertTypes);
        out.put("memberTrend30d", memberTrend);
        return out;
    }

    /** 群组订阅者列表（含用户名/角色信息）*/
    public List<Map<String, Object>> listSubscribers(Long cohortId) {
        return jdbc.queryForList(
            "SELECT s.id, s.user_id AS \"userId\", s.subscribed_at AS \"subscribedAt\", " +
            "       COALESCE(u.display_name, u.username, '用户#' || s.user_id) AS \"name\", " +
            "       u.username, u.email " +
            "FROM cohort_subscription s " +
            "LEFT JOIN iam_user u ON u.id = s.user_id " +
            "WHERE s.cohort_id = ? " +
            "ORDER BY s.subscribed_at DESC",
            cohortId);
    }

    // ── 定时任务（cohort_schedule） ────────────────────────────
    public List<Map<String, Object>> listSchedules(Long cohortId) {
        // agent_ids 是 bigint[] —— Jackson 不会直接序列化 java.sql.Array，
        // 用 SELECT … as text 后手动拆成 List<Long>
        List<Map<String, Object>> rows = jdbc.queryForList(
            "SELECT id, name, cron, " +
            "       array_to_string(agent_ids, ',') AS \"agentIdsCsv\", " +
            "       enabled, " +
            "       last_run_at AS \"lastRunAt\", created_at AS \"createdAt\" " +
            "FROM cohort_schedule WHERE cohort_id = ? AND deleted_at IS NULL ORDER BY id DESC",
            cohortId);
        for (Map<String, Object> r : rows) {
            String csv = (String) r.remove("agentIdsCsv");
            List<Long> ids = (csv == null || csv.isBlank())
                ? List.of()
                : Arrays.stream(csv.split(",")).map(String::trim).filter(s -> !s.isEmpty()).map(Long::valueOf).toList();
            r.put("agentIds", ids);
        }
        return rows;
    }

    @Transactional
    public Map<String, Object> createSchedule(Long cohortId, Map<String, Object> req) {
        if (mapper.selectById(cohortId) == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        String name = (String) req.get("name");
        String cron = (String) req.get("cron");
        Object aidsObj = req.get("agentIds");
        if (name == null || cron == null || !(aidsObj instanceof List<?> ai) || ai.isEmpty()) {
            throw new BusinessException(ErrorCode.VALIDATION, "name / cron / agentIds 必填");
        }
        Long[] aids = ai.stream().map(o -> ((Number) o).longValue()).toArray(Long[]::new);
        var u = cn.chocwell.inpatient.common.web.CurrentUserHolder.get();
        Long uid = u == null ? null : u.getId();

        Long newId = jdbc.queryForObject(
            "INSERT INTO cohort_schedule (cohort_id, name, cron, agent_ids, enabled, created_by, updated_by) " +
            "VALUES (?, ?, ?, ?, true, ?, ?) RETURNING id",
            Long.class, cohortId, name, cron, aids, uid, uid);
        return Map.of("id", newId, "cohortId", cohortId, "name", name, "cron", cron,
                      "agentIds", Arrays.asList(aids), "enabled", true);
    }

    @Transactional
    public void deleteSchedule(Long cohortId, Long sid) {
        jdbc.update("UPDATE cohort_schedule SET deleted_at = now() WHERE id = ? AND cohort_id = ?", sid, cohortId);
    }

    @Transactional
    public void toggleSchedule(Long cohortId, Long sid, boolean enabled) {
        jdbc.update("UPDATE cohort_schedule SET enabled = ? WHERE id = ? AND cohort_id = ?", enabled, sid, cohortId);
    }

    public PageResult<CohortDto> page(long page, long size, String type, String visibility, Long ownerId, String q) {
        Page<LinkedHashMap<String, Object>> p = new Page<>(page, Math.min(200, size));
        var res = mapper.selectCohortPage(p, type, visibility, ownerId, q);
        List<CohortDto> items = res.getRecords().stream().map(this::rowToDto).collect(Collectors.toList());
        // 标记当前用户订阅
        var u = CurrentUserHolder.get();
        if (u != null && !items.isEmpty()) {
            Set<Long> ids = items.stream().map(CohortDto::getId).collect(Collectors.toSet());
            QueryWrapper<CohortSubscription> qw = new QueryWrapper<>();
            qw.in("cohort_id", ids).eq("user_id", u.getId());
            Set<Long> subed = subMapper.selectList(qw).stream()
                    .map(CohortSubscription::getCohortId).collect(Collectors.toSet());
            for (CohortDto d : items) {
                d.setIsSubscribed(subed.contains(d.getId()));
            }
        }
        return PageResult.of(items, res.getTotal(), res.getCurrent(), res.getSize());
    }

    public CohortDetailDto detail(Long id) {
        var row = mapper.selectCohortDetail(id);
        if (row == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        CohortDetailDto d = new CohortDetailDto();
        copyBase(row, d);
        d.setConditions(ruleMapper.listByCohort(id).stream().map(this::condToDto).collect(Collectors.toList()));
        var snaps = snapshotMapper.listByCohort(id, 1);
        if (!snaps.isEmpty()) {
            d.setLatestSnapshot(snapshotToDto(snaps.get(0)));
        }
        return d;
    }

    @Transactional
    public CohortDetailDto create(CohortCreateRequest req) {
        if (req == null || req.getName() == null) {
            throw new BusinessException(ErrorCode.VALIDATION, "name 不能为空");
        }
        Cohort c = new Cohort();
        c.setId(idGen.nextId());
        c.setCode(req.getCode());
        c.setName(req.getName());
        c.setDescription(req.getDescription());
        c.setType(req.getType() == null ? "dynamic" : req.getType());
        c.setVisibility(req.getVisibility() == null ? "private" : req.getVisibility());
        c.setRefreshCron(req.getRefreshCron());
        c.setMemberCount(0);
        c.setFilterJson("{}");
        c.setRiskDistributionJson("{}");
        var u = CurrentUserHolder.get();
        if (u != null) {
            c.setOwnerId(u.getId());
            c.setOwnerUserId(u.getId());
            c.setCreatedBy(u.getId());
            c.setUpdatedBy(u.getId());
        } else {
            c.setOwnerId(0L);
            c.setOwnerUserId(0L);
        }
        c.setTenantId(1L);
        c.setOrgId(1L);
        mapper.insertCohortWithJson(c);

        // 写规则条件
        if (req.getConditions() != null) {
            int order = 0;
            for (CohortRuleConditionDto d : req.getConditions()) {
                CohortRuleCondition e = condFromDto(c.getId(), d, order++);
                ruleMapper.insertCondition(e);
            }
        }
        return detail(c.getId());
    }

    @Transactional
    public CohortDetailDto update(Long id, CohortUpdateRequest req) {
        Cohort c = mapper.selectById(id);
        if (c == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        if (req.getName() != null) c.setName(req.getName());
        if (req.getDescription() != null) c.setDescription(req.getDescription());
        if (req.getVisibility() != null) c.setVisibility(req.getVisibility());
        if (req.getRefreshCron() != null) c.setRefreshCron(req.getRefreshCron());
        var u = CurrentUserHolder.get();
        if (u != null) c.setUpdatedBy(u.getId());
        c.setUpdatedAt(OffsetDateTime.now());
        mapper.updateById(c);
        return detail(id);
    }

    @Transactional
    public void delete(Long id) {
        if (mapper.selectById(id) == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        mapper.deleteById(id);
    }

    @Transactional
    public void setRules(Long cohortId, CohortRuleSetRequest req) {
        if (mapper.selectById(cohortId) == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        ruleMapper.deleteByCohort(cohortId);
        if (req != null && req.getConditions() != null) {
            int order = 0;
            for (CohortRuleConditionDto d : req.getConditions()) {
                ruleMapper.insertCondition(condFromDto(cohortId, d, order++));
            }
        }
    }

    @Transactional
    public CohortSnapshotDto refresh(Long cohortId) {
        if (mapper.selectById(cohortId) == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        var s = snapshotService.refresh(cohortId);
        return snapshotToDto(s);
    }

    @Transactional
    public boolean subscribe(Long cohortId) {
        var u = CurrentUserHolder.require();
        if (mapper.selectById(cohortId) == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        QueryWrapper<CohortSubscription> qw = new QueryWrapper<>();
        qw.eq("cohort_id", cohortId).eq("user_id", u.getId());
        if (subMapper.selectCount(qw) > 0) return false;
        CohortSubscription sub = new CohortSubscription();
        sub.setId(idGen.nextId());
        sub.setCohortId(cohortId);
        sub.setUserId(u.getId());
        sub.setNotifyOnChange(true);
        sub.setSubscribedAt(OffsetDateTime.now());
        sub.setOrgId(1L);
        subMapper.insert(sub);
        mapper.incrementSubscriberCount(cohortId, 1);
        return true;
    }

    @Transactional
    public boolean unsubscribe(Long cohortId) {
        var u = CurrentUserHolder.require();
        QueryWrapper<CohortSubscription> qw = new QueryWrapper<>();
        qw.eq("cohort_id", cohortId).eq("user_id", u.getId());
        int n = subMapper.delete(qw);
        if (n > 0) mapper.incrementSubscriberCount(cohortId, -1);
        return n > 0;
    }

    public PageResult<Map<String, Object>> members(Long cohortId, long page, long size) {
        if (mapper.selectById(cohortId) == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        Page<LinkedHashMap<String, Object>> p = new Page<>(page, Math.min(200, size));
        var res = memberMapper.selectMemberPage(p, cohortId);
        List<Map<String, Object>> items = new ArrayList<>(res.getRecords());
        return PageResult.of(items, res.getTotal(), res.getCurrent(), res.getSize());
    }

    public List<CohortSnapshotDto> snapshots(Long cohortId, int limit) {
        if (mapper.selectById(cohortId) == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        return snapshotMapper.listByCohort(cohortId, Math.min(200, Math.max(1, limit)))
                .stream().map(this::snapshotToDto).collect(Collectors.toList());
    }

    // ---- helpers ----

    private CohortDto rowToDto(LinkedHashMap<String, Object> row) {
        CohortDto d = new CohortDto();
        copyBase(row, d);
        return d;
    }

    @SuppressWarnings("unchecked")
    private void copyBase(LinkedHashMap<String, Object> row, CohortDto d) {
        d.setId(asLong(row.get("id")));
        d.setCode((String) row.get("code"));
        d.setName((String) row.get("name"));
        d.setDescription((String) row.get("description"));
        d.setType((String) row.get("type"));
        d.setRefreshInterval((String) row.get("refreshCron"));
        d.setMemberCount(asInt(row.get("memberCount")));
        d.setOwnerName((String) row.get("ownerName"));
        d.setOwnerUserId(asLong(row.get("ownerUserId")));
        d.setVisibility((String) row.get("visibility"));
        d.setSubscriberCount(asInt(row.get("subscriberCount")));
        d.setAgentRunCount(asInt(row.get("agentRunCount")));
        d.setAlertCount(asInt(row.get("alertCount")));
        d.setLastRefreshedAt(asOdt(row.get("lastRefreshedAt")));
        d.setCreatedAt(asOdt(row.get("createdAt")));
        Object rd = row.get("riskDistributionJson");
        if (rd != null) {
            try {
                d.setRiskDistribution(json.readValue(rd.toString(), new TypeReference<Map<String, Object>>() {}));
            } catch (Exception e) {
                d.setRiskDistribution(Collections.emptyMap());
            }
        }
    }

    private CohortRuleConditionDto condToDto(CohortRuleCondition c) {
        CohortRuleConditionDto d = new CohortRuleConditionDto();
        d.setId(c.getId());
        d.setField(c.getField());
        d.setFieldDetail(c.getFieldDetail());
        d.setOperator(c.getOperator());
        d.setLogicOp(c.getLogicOp());
        d.setSortOrder(c.getSortOrder());
        try {
            if (c.getValueJson() != null) {
                d.setValue(json.readValue(c.getValueJson(), Object.class));
            }
        } catch (Exception ignore) {
            d.setValue(c.getValueJson());
        }
        return d;
    }

    private CohortRuleCondition condFromDto(Long cohortId, CohortRuleConditionDto d, int order) {
        CohortRuleCondition e = new CohortRuleCondition();
        e.setCohortId(cohortId);
        e.setField(d.getField());
        e.setFieldDetail(d.getFieldDetail());
        e.setOperator(d.getOperator() == null ? "=" : d.getOperator());
        e.setLogicOp(d.getLogicOp() == null ? "AND" : d.getLogicOp());
        e.setSortOrder(d.getSortOrder() == null ? order : d.getSortOrder());
        try {
            e.setValueJson(json.writeValueAsString(d.getValue()));
        } catch (Exception ex) {
            e.setValueJson("null");
        }
        e.setOrgId(1L);
        return e;
    }

    private CohortSnapshotDto snapshotToDto(cn.chocwell.inpatient.cohort.entity.CohortSnapshot s) {
        CohortSnapshotDto d = new CohortSnapshotDto();
        d.setId(s.getId());
        d.setCohortId(s.getCohortId());
        d.setSnapshotAt(s.getSnapshotAt());
        d.setMemberCount(s.getMemberCount());
        d.setRiskHigh(s.getRiskHigh());
        d.setRiskMedium(s.getRiskMedium());
        d.setRiskLow(s.getRiskLow());
        d.setRiskUnknown(s.getRiskUnknown());
        return d;
    }

    private static Long asLong(Object o) { return o == null ? null : ((Number) o).longValue(); }
    private static Integer asInt(Object o) { return o == null ? null : ((Number) o).intValue(); }
    private static OffsetDateTime asOdt(Object o) {
        if (o == null) return null;
        if (o instanceof OffsetDateTime t) return t;
        if (o instanceof java.sql.Timestamp ts) return ts.toInstant().atOffset(java.time.ZoneOffset.UTC);
        if (o instanceof java.util.Date d) return d.toInstant().atOffset(java.time.ZoneOffset.UTC);
        return null;
    }
}
