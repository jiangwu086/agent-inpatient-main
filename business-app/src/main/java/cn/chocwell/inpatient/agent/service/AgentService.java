package cn.chocwell.inpatient.agent.service;

import cn.chocwell.inpatient.agent.dto.*;
import cn.chocwell.inpatient.agent.entity.Agent;
import cn.chocwell.inpatient.agent.entity.AgentSkillRef;
import cn.chocwell.inpatient.agent.entity.AgentTriggerRule;
import cn.chocwell.inpatient.agent.entity.AgentVersion;
import cn.chocwell.inpatient.agent.mapper.*;
import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.util.IdGenerator;
import cn.chocwell.inpatient.common.web.CurrentUser;
import cn.chocwell.inpatient.common.web.CurrentUserHolder;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.*;

@Service
public class AgentService {
    private final AgentMapper agentMapper;
    private final AgentVersionMapper versionMapper;
    private final AgentSkillRefMapper skillRefMapper;
    private final AgentTriggerRuleMapper triggerMapper;
    private final AgentDailyStatMapper dailyStatMapper;
    private final IdGenerator idGen;

    public AgentService(AgentMapper agentMapper, AgentVersionMapper versionMapper,
                        AgentSkillRefMapper skillRefMapper, AgentTriggerRuleMapper triggerMapper,
                        AgentDailyStatMapper dailyStatMapper, IdGenerator idGen) {
        this.agentMapper = agentMapper;
        this.versionMapper = versionMapper;
        this.skillRefMapper = skillRefMapper;
        this.triggerMapper = triggerMapper;
        this.dailyStatMapper = dailyStatMapper;
        this.idGen = idGen;
    }

    public PageResult<AgentDto> page(long page, long size, String q, String status,
                                     String businessCategory, Long ownerUserId, String stage) {
        Page<Map<String, Object>> p = new Page<>(page, Math.min(200L, size));
        var res = agentMapper.selectAgentPage(p, q, status, businessCategory, ownerUserId, stage);
        List<AgentDto> items = new ArrayList<>();
        for (Map<String, Object> row : res.getRecords()) {
            items.add(rowToDto(row));
        }
        return PageResult.of(items, res.getTotal(), res.getCurrent(), res.getSize());
    }

    public AgentDetailDto detail(Long id) {
        Map<String, Object> row = agentMapper.selectAgentDetail(id);
        if (row == null) throw new BusinessException(ErrorCode.NOT_FOUND, "智能体不存在");
        AgentDetailDto d = new AgentDetailDto();
        AgentDto base = rowToDto(row);
        copy(base, d);
        d.setSystemPrompt((String) row.get("promptInline"));
        d.setInputSchema((String) row.get("inputSchemaJson"));
        d.setOutputSchema((String) row.get("outputSchemaJson"));
        Object t = row.get("temperature");
        if (t instanceof java.math.BigDecimal bd) d.setTemperature(bd);
        Object mt = row.get("maxTokens");
        if (mt instanceof Number n) d.setMaxTokens(n.intValue());

        // version history
        d.setVersionHistory(loadVersionHistory(id));
        // skills
        d.setSkills(loadSkills(id));
        // triggers
        d.setTriggers(loadTriggers(id));
        // last 30 days stats
        var statsRows = dailyStatMapper.selectByAgentRange(id, LocalDate.now().minusDays(30), LocalDate.now());
        List<AgentDailyStatDto> stats = new ArrayList<>();
        for (Map<String, Object> r : statsRows) {
            AgentDailyStatDto s = new AgentDailyStatDto();
            Object sd = r.get("statDate");
            if (sd != null) s.setDate(sd.toString());
            s.setInvocations(num(r.get("invocations")));
            s.setAccepted(num(r.get("accepted")));
            s.setRejected(num(r.get("rejected")));
            Object ad = r.get("avgDurationMs");
            if (ad instanceof Number nb) s.setAvgDurationMs(nb.intValue());
            s.setTokenCost(numNullable(r.get("tokensInTotal")) + numNullable(r.get("tokensOutTotal")));
            stats.add(s);
        }
        d.setDailyStats(stats);
        return d;
    }

    @Transactional
    public AgentDetailDto create(AgentCreateRequest req) {
        QueryWrapper<Agent> qw = new QueryWrapper<Agent>().eq("code", req.getCode()).isNull("deleted_at");
        if (agentMapper.selectCount(qw) > 0) {
            throw new BusinessException(ErrorCode.CONFLICT, "智能体编码已存在");
        }
        Agent a = new Agent();
        a.setId(idGen.nextId());
        a.setTenantId(1L);
        a.setCode(req.getCode());
        a.setName(req.getName());
        a.setCategory(req.getCategory() == null ? "custom" : req.getCategory());
        a.setDescription(req.getDescription());
        a.setStatus("draft");
        a.setTriggerEvent(req.getTriggerEvent());
        a.setBusinessCategory(req.getBusinessCategory());
        a.setHighRisk(Boolean.TRUE.equals(req.getHighRisk()));
        a.setOwnerUserId(req.getOwnerUserId());
        a.setVersion(0);
        agentMapper.insert(a);
        return detail(a.getId());
    }

    @Transactional
    public AgentDetailDto update(Long id, AgentUpdateRequest req) {
        Agent a = agentMapper.selectById(id);
        if (a == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        if (req.getName() != null) a.setName(req.getName());
        if (req.getCategory() != null) a.setCategory(req.getCategory());
        if (req.getDescription() != null) a.setDescription(req.getDescription());
        if (req.getTriggerEvent() != null) a.setTriggerEvent(req.getTriggerEvent());
        if (req.getBusinessCategory() != null) a.setBusinessCategory(req.getBusinessCategory());
        if (req.getOwnerUserId() != null) a.setOwnerUserId(req.getOwnerUserId());
        if (req.getHighRisk() != null) a.setHighRisk(req.getHighRisk());
        agentMapper.updateById(a);
        return detail(id);
    }

    @Transactional
    public void delete(Long id) {
        if (agentMapper.selectById(id) == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        agentMapper.deleteById(id);
    }

    @Transactional
    public AgentDetailDto copy(Long id) {
        Agent a = agentMapper.selectById(id);
        if (a == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        Agent newA = new Agent();
        newA.setId(idGen.nextId());
        newA.setTenantId(a.getTenantId());
        newA.setCode(a.getCode() + "_copy_" + System.currentTimeMillis());
        newA.setName(a.getName() + "（副本）");
        newA.setCategory(a.getCategory());
        newA.setDescription(a.getDescription());
        newA.setStatus("draft");
        newA.setTriggerEvent(a.getTriggerEvent());
        newA.setBusinessCategory(a.getBusinessCategory());
        newA.setOwnerUserId(a.getOwnerUserId());
        newA.setHighRisk(a.getHighRisk());
        newA.setVersion(0);
        agentMapper.insert(newA);
        return detail(newA.getId());
    }

    @Transactional
    public void pause(Long id) { setStatus(id, "paused"); }

    @Transactional
    public void enable(Long id) { setStatus(id, "active"); }

    private void setStatus(Long id, String status) {
        Agent a = agentMapper.selectById(id);
        if (a == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        a.setStatus(status);
        agentMapper.updateById(a);
    }

    // ----- versions -----

    public List<AgentVersionDto> versionList(Long agentId) {
        return loadVersionHistory(agentId);
    }

    @Transactional
    public AgentVersionDto createVersion(Long agentId, AgentVersionCreateRequest req) {
        Agent a = agentMapper.selectById(agentId);
        if (a == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        Integer max = versionMapper.selectMaxVersion(agentId);
        int next = (max == null ? 0 : max) + 1;
        AgentVersion v = new AgentVersion();
        v.setId(idGen.nextId());
        v.setAgentId(agentId);
        v.setVersion(next);
        v.setPromptTemplateId(req.getPromptTemplateId());
        v.setPromptInline(req.getPromptInline());
        v.setInputSchemaJson(req.getInputSchemaJson());
        v.setOutputSchemaJson(req.getOutputSchemaJson());
        v.setToolsJson(req.getToolsJson());
        v.setModel(req.getModel() == null ? "Qwen2.5-32B-Instruct" : req.getModel());
        v.setTemperature(req.getTemperature() == null ? new java.math.BigDecimal("0.2") : req.getTemperature());
        v.setMaxTokens(req.getMaxTokens() == null ? 2000 : req.getMaxTokens());
        v.setCanaryPct(0);
        v.setChangeNote(req.getChangeNote());
        CurrentUser u = CurrentUserHolder.get();
        v.setCreatedBy(u == null ? null : u.getId());
        versionMapper.insertVersion(v);
        return versionToDto(versionMapper.selectVersionList(agentId).stream()
                .filter(m -> next == ((Number) m.get("version")).intValue()).findFirst()
                .orElseThrow(() -> new BusinessException(ErrorCode.SYSTEM)));
    }

    @Transactional
    public void publish(Long agentId, Integer ver) {
        Agent a = agentMapper.selectById(agentId);
        if (a == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        Long vid = findVersionId(agentId, ver);
        a.setCurrentVersionId(vid);
        a.setStatus("active");
        agentMapper.updateById(a);
        versionMapper.updatePublishedAt(vid);
        versionMapper.updateCanaryPct(vid, 0);
    }

    @Transactional
    public void canary(Long agentId, Integer ver, AgentCanaryRequest req) {
        Integer pct = req == null ? 10 : req.getCanaryPct() == null ? 10 : Math.max(0, Math.min(100, req.getCanaryPct()));
        Long vid = findVersionId(agentId, ver);
        versionMapper.updateCanaryPct(vid, pct);
        Agent a = agentMapper.selectById(agentId);
        a.setStatus("canary");
        agentMapper.updateById(a);
    }

    @Transactional
    public void cancelCanary(Long agentId, Integer ver) {
        Long vid = findVersionId(agentId, ver);
        versionMapper.updateCanaryPct(vid, 0);
        Agent a = agentMapper.selectById(agentId);
        if (a.getCurrentVersionId() != null && a.getCurrentVersionId().equals(vid)) {
            a.setStatus("active");
        } else {
            a.setStatus("draft");
        }
        agentMapper.updateById(a);
    }

    @Transactional
    public void rollback(Long agentId, Integer ver) {
        Long vid = findVersionId(agentId, ver);
        Agent a = agentMapper.selectById(agentId);
        if (a == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        a.setCurrentVersionId(vid);
        a.setStatus("active");
        agentMapper.updateById(a);
    }

    private Long findVersionId(Long agentId, Integer ver) {
        return versionMapper.selectVersionList(agentId).stream()
                .filter(m -> ver.equals(((Number) m.get("version")).intValue()))
                .findFirst()
                .map(m -> ((Number) m.get("id")).longValue())
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "版本不存在"));
    }

    // ----- triggers -----

    public List<AgentTriggerRuleDto> triggers(Long agentId) { return loadTriggers(agentId); }

    @Transactional
    public AgentTriggerRuleDto addTrigger(Long agentId, AgentTriggerRuleRequest req) {
        if (agentMapper.selectById(agentId) == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        AgentTriggerRule r = new AgentTriggerRule();
        r.setAgentId(agentId);
        r.setRuleType(req.getType() == null ? "manual" : req.getType());
        r.setTriggerEvent(req.getTriggerEvent());
        r.setCronExpr(req.getCronExpr());
        r.setConditionsJson(req.getConditionsJson());
        r.setEnabled(req.getEnabled() == null ? Boolean.TRUE : req.getEnabled());
        r.setPriority(req.getPriority() == null ? 100 : req.getPriority());
        r.setDescription(req.getDescription());
        r.setDetail(req.getDetail());
        triggerMapper.insertWithJson(r);
        return triggerRowToDto(triggerMapper.selectByAgent(agentId).stream()
                .filter(m -> ((Number) m.get("id")).longValue() == r.getId())
                .findFirst().orElseThrow(() -> new BusinessException(ErrorCode.SYSTEM)));
    }

    @Transactional
    public AgentTriggerRuleDto updateTrigger(Long agentId, Long ruleId, AgentTriggerRuleRequest req) {
        AgentTriggerRule r = triggerMapper.selectById(ruleId);
        if (r == null || !agentId.equals(r.getAgentId())) throw new BusinessException(ErrorCode.NOT_FOUND);
        if (req.getType() != null) r.setRuleType(req.getType());
        if (req.getTriggerEvent() != null) r.setTriggerEvent(req.getTriggerEvent());
        if (req.getCronExpr() != null) r.setCronExpr(req.getCronExpr());
        if (req.getConditionsJson() != null) r.setConditionsJson(req.getConditionsJson());
        if (req.getEnabled() != null) r.setEnabled(req.getEnabled());
        if (req.getPriority() != null) r.setPriority(req.getPriority());
        if (req.getDescription() != null) r.setDescription(req.getDescription());
        if (req.getDetail() != null) r.setDetail(req.getDetail());
        triggerMapper.updateWithJson(r);
        return triggerRowToDto(triggerMapper.selectByAgent(agentId).stream()
                .filter(m -> ((Number) m.get("id")).longValue() == ruleId)
                .findFirst().orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND)));
    }

    @Transactional
    public void deleteTrigger(Long agentId, Long ruleId) {
        AgentTriggerRule r = triggerMapper.selectById(ruleId);
        if (r == null || !agentId.equals(r.getAgentId())) throw new BusinessException(ErrorCode.NOT_FOUND);
        triggerMapper.deleteById(ruleId);
    }

    // ----- skills -----

    public List<AgentSkillDto> skills(Long agentId) { return loadSkills(agentId); }

    @Transactional
    public List<AgentSkillDto> replaceSkills(Long agentId, AgentSkillRequest req) {
        if (agentMapper.selectById(agentId) == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        skillRefMapper.deleteAllByAgent(agentId);
        if (req != null && req.getSkills() != null) {
            int i = 0;
            for (AgentSkillRequest.Item it : req.getSkills()) {
                AgentSkillRef ref = new AgentSkillRef();
                ref.setAgentId(agentId);
                ref.setSkillId(it.getSkillId());
                ref.setSkillType(it.getSkillType());
                ref.setRequired(it.getRequired() == null ? Boolean.TRUE : it.getRequired());
                ref.setSortOrder(it.getSortOrder() == null ? i : it.getSortOrder());
                ref.setOrgId(1L);
                ref.setCreatedAt(OffsetDateTime.now());
                skillRefMapper.insert(ref);
                i++;
            }
        }
        return loadSkills(agentId);
    }

    // ---------- helpers ----------

    private List<AgentVersionDto> loadVersionHistory(Long agentId) {
        return versionMapper.selectVersionList(agentId).stream().map(this::versionToDto).toList();
    }

    private AgentVersionDto versionToDto(Map<String, Object> row) {
        AgentVersionDto d = new AgentVersionDto();
        if (row == null) return d;
        Object id = row.get("id"); if (id instanceof Number n) d.setId(n.longValue());
        Object v = row.get("version"); if (v instanceof Number n) d.setVersion(n.intValue());
        d.setChangelog((String) row.get("changelog"));
        Object ca = row.get("createdAt");
        if (ca instanceof OffsetDateTime o) d.setCreatedAt(o);
        Object cb = row.get("createdBy");
        if (cb != null) d.setCreatedBy(String.valueOf(cb));
        d.setStatus((String) row.get("status"));
        Object cp = row.get("canaryPct");
        if (cp instanceof Number n) d.setCanaryPct(n.intValue());
        d.setModel((String) row.get("model"));
        Object pt = row.get("promptTemplateId");
        if (pt instanceof Number n) d.setPromptTemplateId(n.longValue());
        return d;
    }

    private List<AgentSkillDto> loadSkills(Long agentId) {
        List<Map<String, Object>> rows = skillRefMapper.selectByAgent(agentId);
        List<AgentSkillDto> list = new ArrayList<>();
        for (Map<String, Object> row : rows) {
            AgentSkillDto d = new AgentSkillDto();
            Object sid = row.get("skillId"); if (sid instanceof Number n) d.setId(n.longValue());
            d.setName((String) row.get("name"));
            d.setType((String) row.get("type"));
            d.setDescription((String) row.get("description"));
            list.add(d);
        }
        return list;
    }

    private List<AgentTriggerRuleDto> loadTriggers(Long agentId) {
        return triggerMapper.selectByAgent(agentId).stream().map(this::triggerRowToDto).toList();
    }

    private AgentTriggerRuleDto triggerRowToDto(Map<String, Object> row) {
        AgentTriggerRuleDto d = new AgentTriggerRuleDto();
        Object id = row.get("id"); if (id != null) d.setId(String.valueOf(id));
        d.setType((String) row.get("ruleType"));
        d.setDescription((String) row.get("description"));
        d.setDetail((String) row.get("detail"));
        Object en = row.get("enabled");
        if (en instanceof Boolean b) d.setEnabled(b);
        return d;
    }

    private AgentDto rowToDto(Map<String, Object> row) {
        AgentDto d = new AgentDto();
        d.setId(num(row.get("id")));
        d.setCode((String) row.get("code"));
        d.setName((String) row.get("name"));
        d.setCategory((String) row.get("category"));
        d.setDescription((String) row.get("description"));
        d.setStatus((String) row.get("status"));
        d.setTriggerEvent((String) row.get("triggerEvent"));
        d.setBusinessCategory((String) row.get("businessCategory"));
        Object cv = row.get("currentVersion");
        if (cv instanceof Number n) d.setCurrentVersion(n.intValue());
        Object tc = row.get("toolCount");
        if (tc instanceof Number n) d.setToolCount(n.intValue());
        d.setStages(parsePgArray((String) row.get("stagesText")));
        d.setTriggerTypes(parsePgArray((String) row.get("triggerTypesText")));
        d.setPriority((String) row.get("priority"));
        d.setModel((String) row.get("model"));
        Object cp = row.get("canaryPct");
        if (cp instanceof Number n) d.setCanaryPct(n.intValue());
        Object ca = row.get("createdAt");
        if (ca instanceof OffsetDateTime o) d.setCreatedAt(o);
        Object ua = row.get("lastModifiedAt");
        if (ua instanceof OffsetDateTime o) d.setLastModifiedAt(o);
        // 7-day rollup (subqueries in selectAgentPage)
        Object inv = row.get("invocations7d");
        if (inv instanceof Number n) d.setInvocations7d(n.longValue());
        Object ar = row.get("acceptanceRate");
        if (ar instanceof Number n) d.setAcceptanceRate(n.doubleValue());
        Object dur = row.get("avgDurationMs");
        if (dur instanceof Number n) d.setAvgDurationMs(n.intValue());
        return d;
    }

    private static void copy(AgentDto src, AgentDetailDto dst) {
        dst.setId(src.getId()); dst.setCode(src.getCode()); dst.setName(src.getName());
        dst.setCategory(src.getCategory()); dst.setStages(src.getStages()); dst.setDescription(src.getDescription());
        dst.setCurrentVersion(src.getCurrentVersion()); dst.setStatus(src.getStatus());
        dst.setTriggerTypes(src.getTriggerTypes()); dst.setTriggerEvent(src.getTriggerEvent());
        dst.setModel(src.getModel()); dst.setToolCount(src.getToolCount());
        dst.setInvocations7d(src.getInvocations7d()); dst.setAcceptanceRate(src.getAcceptanceRate());
        dst.setAvgDurationMs(src.getAvgDurationMs()); dst.setCanaryPct(src.getCanaryPct());
        dst.setPriority(src.getPriority()); dst.setBusinessCategory(src.getBusinessCategory());
        dst.setOwnerName(src.getOwnerName()); dst.setCreatedAt(src.getCreatedAt());
        dst.setLastModifiedAt(src.getLastModifiedAt());
    }

    public static List<String> parsePgArray(String s) {
        if (s == null || s.isEmpty() || "{}".equals(s)) return List.of();
        // 'a,b' or '{a,b}' formats
        String t = s;
        if (t.startsWith("{")) t = t.substring(1);
        if (t.endsWith("}")) t = t.substring(0, t.length() - 1);
        if (t.isEmpty()) return List.of();
        List<String> out = new ArrayList<>();
        for (String part : t.split(",")) {
            String p = part.trim();
            if (p.startsWith("\"") && p.endsWith("\"")) p = p.substring(1, p.length() - 1);
            if (!p.isEmpty()) out.add(p);
        }
        return out;
    }

    private static Long num(Object o) {
        if (o == null) return null;
        if (o instanceof Number n) return n.longValue();
        return Long.valueOf(o.toString());
    }

    private static long numNullable(Object o) {
        return o instanceof Number n ? n.longValue() : 0L;
    }
}
