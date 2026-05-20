package cn.chocwell.inpatient.skill.service;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.util.IdGenerator;
import cn.chocwell.inpatient.common.web.CurrentUser;
import cn.chocwell.inpatient.common.web.CurrentUserHolder;
import cn.chocwell.inpatient.skill.dto.SkillCreateRequest;
import cn.chocwell.inpatient.skill.dto.SkillDto;
import cn.chocwell.inpatient.skill.dto.SkillUpdateRequest;
import cn.chocwell.inpatient.skill.entity.Skill;
import cn.chocwell.inpatient.skill.entity.SkillSubscription;
import cn.chocwell.inpatient.skill.mapper.SkillMapper;
import cn.chocwell.inpatient.skill.mapper.SkillSubscriptionMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
public class SkillService {
    private final SkillMapper skillMapper;
    private final SkillSubscriptionMapper subMapper;
    private final IdGenerator idGen;

    public SkillService(SkillMapper skillMapper, SkillSubscriptionMapper subMapper, IdGenerator idGen) {
        this.skillMapper = skillMapper;
        this.subMapper = subMapper;
        this.idGen = idGen;
    }

    public PageResult<SkillDto> page(long page, long size, String q, String category, String status) {
        Page<Map<String, Object>> p = new Page<>(page, Math.min(200L, size));
        var res = skillMapper.selectSkillPage(p, q, category, status);
        List<SkillDto> items = new ArrayList<>();
        for (Map<String, Object> row : res.getRecords()) items.add(rowToDto(row));
        return PageResult.of(items, res.getTotal(), res.getCurrent(), res.getSize());
    }

    public SkillDto detail(Long id) {
        Map<String, Object> row = skillMapper.selectSkillDetail(id);
        if (row == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        SkillDto d = rowToDto(row);
        CurrentUser u = CurrentUserHolder.get();
        if (u != null) {
            d.setIsSubscribed(subMapper.selectCount(
                    new QueryWrapper<SkillSubscription>().eq("skill_id", id).eq("user_id", u.getId())) > 0);
        }
        return d;
    }

    @Transactional
    public SkillDto create(SkillCreateRequest req) {
        QueryWrapper<Skill> qw = new QueryWrapper<Skill>().eq("code", req.getCode()).isNull("deleted_at");
        if (skillMapper.selectCount(qw) > 0) throw new BusinessException(ErrorCode.CONFLICT, "Skill 编码已存在");
        Skill s = new Skill();
        s.setId(idGen.nextId());
        s.setCode(req.getCode());
        s.setName(req.getName());
        s.setDescription(req.getDescription());
        s.setCategory(req.getCategory());
        s.setSkillType(req.getType());
        s.setInvocationMode(req.getInvocationMode());
        s.setEndpointUrl(req.getEndpointUrl());
        s.setStatus("active");
        s.setSource(req.getSource());
        s.setVersion(req.getVersion());
        s.setTimeoutMs(req.getTimeoutMs());
        s.setRetryCount(req.getRetryCount());
        s.setDocUrl(req.getDocUrl());
        s.setInputSchemaJson(req.getInputSchemaJson());
        s.setOutputSchemaJson(req.getOutputSchemaJson());
        s.setExampleJson(req.getExampleJson());
        s.setSyncedAt(OffsetDateTime.now());
        skillMapper.insertSkill(s);
        return detail(s.getId());
    }

    @Transactional
    public SkillDto update(Long id, SkillUpdateRequest req) {
        if (skillMapper.selectById(id) == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        Skill s = new Skill();
        s.setId(id);
        s.setName(req.getName());
        s.setDescription(req.getDescription());
        s.setCategory(req.getCategory());
        s.setSkillType(req.getType());
        s.setInvocationMode(req.getInvocationMode());
        s.setEndpointUrl(req.getEndpointUrl());
        s.setStatus(req.getStatus());
        s.setSource(req.getSource());
        s.setVersion(req.getVersion());
        s.setTimeoutMs(req.getTimeoutMs());
        s.setRetryCount(req.getRetryCount());
        s.setDocUrl(req.getDocUrl());
        s.setInputSchemaJson(req.getInputSchemaJson());
        s.setOutputSchemaJson(req.getOutputSchemaJson());
        s.setExampleJson(req.getExampleJson());
        skillMapper.updateSkill(s);
        return detail(id);
    }

    @Transactional
    public void delete(Long id) {
        if (skillMapper.selectById(id) == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        skillMapper.deleteById(id);
    }

    @Transactional
    public void subscribe(Long skillId) {
        CurrentUser u = CurrentUserHolder.require();
        if (subMapper.selectCount(new QueryWrapper<SkillSubscription>().eq("skill_id", skillId).eq("user_id", u.getId())) > 0) return;
        SkillSubscription sub = new SkillSubscription();
        sub.setSkillId(skillId);
        sub.setUserId(u.getId());
        sub.setSubscribedAt(OffsetDateTime.now());
        sub.setOrgId(1L);
        subMapper.insert(sub);
    }

    @Transactional
    public void unsubscribe(Long skillId) {
        CurrentUser u = CurrentUserHolder.require();
        subMapper.delete(new QueryWrapper<SkillSubscription>().eq("skill_id", skillId).eq("user_id", u.getId()));
    }

    @Transactional
    public Map<String, Object> sync() {
        // 占位：真实同步对接外部 Skill 系统，B6 接入
        return Map.of("synced", true, "added", 0, "updated", 0, "ts", OffsetDateTime.now());
    }

    // ----- helpers -----

    private SkillDto rowToDto(Map<String, Object> row) {
        SkillDto d = new SkillDto();
        Object id = row.get("id"); if (id instanceof Number n) d.setId(n.longValue());
        d.setCode((String) row.get("code"));
        d.setName((String) row.get("name"));
        d.setCategory((String) row.get("category"));
        d.setType((String) row.get("skillType"));
        d.setDescription((String) row.get("description"));
        d.setStatus((String) row.get("status"));
        d.setSource((String) row.get("source"));
        d.setVersion((String) row.get("version"));
        Object tm = row.get("timeoutMs"); if (tm instanceof Number n) d.setTimeoutMs(n.intValue());
        d.setInputSchema((String) row.get("inputSchemaJson"));
        d.setOutputSchema((String) row.get("outputSchemaJson"));
        d.setExample((String) row.get("exampleJson"));
        d.setDocUrl((String) row.get("docUrl"));
        Object sa = row.get("syncedAt"); if (sa instanceof OffsetDateTime o) d.setSyncedAt(o);
        if (d.getSyncedAt() == null) {
            Object lsa = row.get("lastSyncedAt"); if (lsa instanceof OffsetDateTime o) d.setSyncedAt(o);
        }
        return d;
    }
}
