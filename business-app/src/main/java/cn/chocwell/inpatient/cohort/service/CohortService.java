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

    public CohortService(CohortMapper mapper,
                         CohortRuleConditionMapper ruleMapper,
                         CohortSubscriptionMapper subMapper,
                         CohortMemberMapper memberMapper,
                         CohortSnapshotMapper snapshotMapper,
                         CohortSnapshotService snapshotService,
                         IdGenerator idGen) {
        this.mapper = mapper;
        this.ruleMapper = ruleMapper;
        this.subMapper = subMapper;
        this.memberMapper = memberMapper;
        this.snapshotMapper = snapshotMapper;
        this.snapshotService = snapshotService;
        this.idGen = idGen;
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
        if (row.get("lastRefreshedAt") instanceof OffsetDateTime t) d.setLastRefreshedAt(t);
        if (row.get("createdAt") instanceof OffsetDateTime t) d.setCreatedAt(t);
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
}
