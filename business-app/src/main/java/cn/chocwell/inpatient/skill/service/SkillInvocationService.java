package cn.chocwell.inpatient.skill.service;

import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.skill.dto.SkillInvocationDto;
import cn.chocwell.inpatient.skill.mapper.SkillInvocationMapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import org.springframework.stereotype.Service;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
public class SkillInvocationService {
    private final SkillInvocationMapper invocationMapper;

    public SkillInvocationService(SkillInvocationMapper invocationMapper) {
        this.invocationMapper = invocationMapper;
    }

    public PageResult<SkillInvocationDto> page(long page, long size, Long skillId, String status,
                                               OffsetDateTime from, OffsetDateTime to) {
        Page<Map<String, Object>> p = new Page<>(page, Math.min(200L, size));
        var res = invocationMapper.selectInvocationPage(p, skillId, status, from, to);
        List<SkillInvocationDto> items = new ArrayList<>();
        for (Map<String, Object> row : res.getRecords()) items.add(rowToDto(row));
        return PageResult.of(items, res.getTotal(), res.getCurrent(), res.getSize());
    }

    private SkillInvocationDto rowToDto(Map<String, Object> row) {
        SkillInvocationDto d = new SkillInvocationDto();
        Object id = row.get("id"); if (id instanceof Number n) d.setId(n.longValue());
        Object iid = row.get("invocationId"); if (iid != null) d.setInvocationId(iid.toString());
        Object sid = row.get("skillId"); if (sid instanceof Number n) d.setSkillId(n.longValue());
        Object eid = row.get("executionId"); if (eid instanceof Number n) d.setExecutionId(n.longValue());
        if (d.getExecutionId() == null) {
            Object aeid = row.get("agentExecutionId"); if (aeid instanceof Number n) d.setExecutionId(n.longValue());
        }
        d.setStatus((String) row.get("status"));
        Object iva = row.get("invokedAt"); if (iva instanceof OffsetDateTime o) d.setInvokedAt(o);
        Object cba = row.get("callbackAt"); if (cba instanceof OffsetDateTime o) d.setCallbackAt(o);
        Object hs = row.get("httpStatus"); if (hs instanceof Number n) d.setHttpStatus(n.intValue());
        Object dm = row.get("durationMs"); if (dm instanceof Number n) d.setDurationMs(n.longValue());
        d.setErrorMessage((String) row.get("errorMessage"));
        return d;
    }
}
