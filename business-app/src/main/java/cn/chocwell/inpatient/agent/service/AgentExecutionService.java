package cn.chocwell.inpatient.agent.service;

import cn.chocwell.inpatient.agent.dto.*;
import cn.chocwell.inpatient.agent.entity.AgentExecution;
import cn.chocwell.inpatient.agent.entity.AgentExecutionContextLog;
import cn.chocwell.inpatient.agent.mapper.*;
import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.util.IdGenerator;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
public class AgentExecutionService {
    private final AgentExecutionMapper executionMapper;
    private final AgentExecutionStepMapper stepMapper;
    private final AgentExecutionContextLogMapper contextLogMapper;
    private final IdGenerator idGen;

    public AgentExecutionService(AgentExecutionMapper executionMapper,
                                 AgentExecutionStepMapper stepMapper,
                                 AgentExecutionContextLogMapper contextLogMapper,
                                 IdGenerator idGen) {
        this.executionMapper = executionMapper;
        this.stepMapper = stepMapper;
        this.contextLogMapper = contextLogMapper;
        this.idGen = idGen;
    }

    public PageResult<AgentExecutionDto> page(long page, long size,
                                              Long agentId, String status, String triggerType,
                                              Long patientId, OffsetDateTime from, OffsetDateTime to) {
        Page<Map<String, Object>> p = new Page<>(page, Math.min(200L, size));
        var res = executionMapper.selectExecutionPage(p, agentId, status, triggerType, patientId, from, to);
        List<AgentExecutionDto> items = new ArrayList<>();
        for (Map<String, Object> row : res.getRecords()) items.add(rowToDto(row));
        return PageResult.of(items, res.getTotal(), res.getCurrent(), res.getSize());
    }

    public AgentExecutionDetailDto detail(Long id) {
        Map<String, Object> row = executionMapper.selectExecutionDetail(id);
        if (row == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        AgentExecutionDetailDto d = new AgentExecutionDetailDto();
        copy(rowToDto(row), d);
        d.setInputJson((String) row.get("inputJson"));
        d.setOutputJson((String) row.get("outputJson"));
        Object ea = row.get("endedAt");
        if (ea instanceof OffsetDateTime o) d.setFinishedAt(o);
        d.setErrorStack((String) row.get("errorStack"));

        List<AgentExecutionStepDto> steps = new ArrayList<>();
        for (Map<String, Object> sr : stepMapper.selectByExecution(id)) {
            steps.add(stepRowToDto(sr));
        }
        d.setSteps(steps);

        List<AgentExecutionDetailDto.ContextLogEntry> logs = new ArrayList<>();
        for (Map<String, Object> lr : contextLogMapper.selectByExecution(id)) {
            AgentExecutionDetailDto.ContextLogEntry l = new AgentExecutionDetailDto.ContextLogEntry();
            l.setId(String.valueOf(lr.get("id")));
            Object ts = lr.get("ts"); if (ts instanceof OffsetDateTime o) l.setTs(o);
            l.setAction((String) lr.get("action"));
            logs.add(l);
        }
        d.setContextLog(logs);
        return d;
    }

    @Transactional
    public AgentExecutionDto create(AgentExecution e) {
        if (e.getId() == null) e.setId(idGen.nextId());
        if (e.getStartedAt() == null) e.setStartedAt(OffsetDateTime.now());
        if (e.getStatus() == null) e.setStatus("running");
        executionMapper.insertExecution(e);
        return rowToDto(executionMapper.selectExecutionDetail(e.getId()));
    }

    @Transactional
    public Map<String, Object> retry(Long id) {
        Map<String, Object> row = executionMapper.selectExecutionDetail(id);
        if (row == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        AgentExecution copy = new AgentExecution();
        copy.setId(idGen.nextId());
        copy.setAgentId(asLong(row.get("agentId")));
        copy.setAgentVersionId(asLong(row.get("agentVersionId")));
        copy.setAgentGroupId(asLong(row.get("agentGroupId")));
        copy.setAgentName((String) row.get("agentName"));
        copy.setAgentVersionLabel((String) row.get("agentVersion"));
        copy.setTriggerType("retry");
        copy.setTriggerRef(String.valueOf(id));
        copy.setPatientId(asLong(row.get("patientId")));
        copy.setPatientName((String) row.get("patientName"));
        copy.setPatientMrn((String) row.get("patientMrn"));
        copy.setInputJson((String) row.get("inputJson"));
        copy.setStatus("running");
        copy.setStartedAt(OffsetDateTime.now());
        executionMapper.insertExecution(copy);

        AgentExecutionContextLog log = new AgentExecutionContextLog();
        log.setExecutionId(copy.getId());
        log.setAction("retry_from");
        log.setPayloadJson("{\"sourceId\":" + id + "}");
        log.setOrgId(1L);
        contextLogMapper.insertLog(log);

        return Map.of("newExecutionId", copy.getId(), "sourceId", id, "ts", OffsetDateTime.now());
    }

    @Transactional
    public void cancel(Long id) {
        Map<String, Object> row = executionMapper.selectExecutionDetail(id);
        if (row == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        executionMapper.updateStatus(id, "cancelled");
    }

    @Transactional
    public void delete(Long id) {
        Map<String, Object> row = executionMapper.selectExecutionDetail(id);
        if (row == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        executionMapper.softDelete(id);
    }

    @Transactional
    public void decide(Long id, String decision, Long userId, String userName, String reason) {
        if (decision == null || !java.util.Set.of("approve","revise","reject").contains(decision)) {
            throw new BusinessException(ErrorCode.VALIDATION);
        }
        Map<String, Object> row = executionMapper.selectExecutionDetail(id);
        if (row == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        executionMapper.setDecision(id, decision, userId, userName, reason);
    }

    public List<PatientAgentRunDto> patientRuns(Long patientId, int limit) {
        List<PatientAgentRunDto> list = new ArrayList<>();
        for (Map<String, Object> row : executionMapper.selectByPatient(patientId, limit)) {
            PatientAgentRunDto d = new PatientAgentRunDto();
            d.setId(asLong(row.get("id")));
            d.setPatientId(asLong(row.get("patientId")));
            d.setAgentId(asLong(row.get("agentId")));
            d.setAgentName((String) row.get("agentName"));
            d.setAgentCategory((String) row.get("agentCategory"));
            d.setStatus(mapPatientStatus((String) row.get("status")));
            Object ts = row.get("recordedAt");
            if (ts instanceof OffsetDateTime o) d.setRecordedAt(o);
            d.setTitle(d.getAgentName());
            d.setSummary("Agent 执行结果");
            list.add(d);
        }
        return list;
    }

    // ----- helpers -----

    private String mapPatientStatus(String s) {
        if (s == null) return "pending";
        return switch (s) {
            case "completed" -> "success";
            case "failed", "timeout", "cancelled" -> "failed";
            case "running", "suspended" -> "pending";
            default -> "attention";
        };
    }

    private static Long asLong(Object o) {
        if (o == null) return null;
        if (o instanceof Number n) return n.longValue();
        return Long.valueOf(o.toString());
    }

    private AgentExecutionDto rowToDto(Map<String, Object> row) {
        AgentExecutionDto d = new AgentExecutionDto();
        Object id = row.get("id"); if (id != null) d.setId(String.valueOf(id));
        d.setAgentId(asLong(row.get("agentId")));
        d.setAgentName((String) row.get("agentName"));
        d.setAgentVersion((String) row.get("agentVersion"));
        d.setTrigger((String) row.get("triggerType"));
        d.setTriggerDetail((String) row.get("triggerDetail"));
        d.setTriggeredBy((String) row.get("triggeredBy"));
        d.setPatientName((String) row.get("patientName"));
        d.setPatientMrn((String) row.get("patientMrn"));
        d.setStartedAt(asOdt(row.get("startedAt")));
        Object dm = row.get("durationMs");
        if (dm instanceof Number n) d.setDurationMs(n.longValue());
        d.setStatus((String) row.get("status"));
        Object ti = row.get("tokensIn"); if (ti instanceof Number n) d.setTokensIn(n.longValue());
        Object to = row.get("tokensOut"); if (to instanceof Number n) d.setTokensOut(n.longValue());
        Object sc = row.get("stepCount"); if (sc instanceof Number n) d.setStepCount(n.intValue());
        d.setErrorMessage((String) row.get("errorMessage"));
        d.setErrorCode((String) row.get("errorCode"));
        d.setDecision((String) row.get("decision"));
        d.setDecisionBy(asLong(row.get("decisionBy")));
        d.setDecisionByName((String) row.get("decisionByName"));
        d.setDecisionAt(asOdt(row.get("decisionAt")));
        d.setDecisionReason((String) row.get("decisionReason"));
        d.setPatientId(asLong(row.get("patientId")));
        d.setAgentCategory((String) row.get("agentCategory"));
        return d;
    }

    private static OffsetDateTime asOdt(Object v) {
        if (v == null) return null;
        if (v instanceof OffsetDateTime o) return o;
        if (v instanceof java.sql.Timestamp t) return t.toInstant().atOffset(java.time.ZoneOffset.UTC);
        if (v instanceof java.util.Date d) return d.toInstant().atOffset(java.time.ZoneOffset.UTC);
        return null;
    }

    private static void copy(AgentExecutionDto src, AgentExecutionDetailDto dst) {
        dst.setId(src.getId()); dst.setAgentId(src.getAgentId()); dst.setAgentName(src.getAgentName());
        dst.setAgentVersion(src.getAgentVersion()); dst.setTrigger(src.getTrigger());
        dst.setTriggerDetail(src.getTriggerDetail()); dst.setTriggeredBy(src.getTriggeredBy());
        dst.setPatientName(src.getPatientName()); dst.setPatientMrn(src.getPatientMrn());
        dst.setStartedAt(src.getStartedAt()); dst.setDurationMs(src.getDurationMs());
        dst.setStatus(src.getStatus()); dst.setTokensIn(src.getTokensIn()); dst.setTokensOut(src.getTokensOut());
        dst.setStepCount(src.getStepCount()); dst.setErrorMessage(src.getErrorMessage());
        dst.setErrorCode(src.getErrorCode());
    }

    private AgentExecutionStepDto stepRowToDto(Map<String, Object> row) {
        AgentExecutionStepDto d = new AgentExecutionStepDto();
        Object id = row.get("id"); if (id != null) d.setId(String.valueOf(id));
        Object si = row.get("stepIndex"); if (si instanceof Number n) d.setIndex(n.intValue());
        d.setType((String) row.get("stepType"));
        d.setName((String) row.get("stepName"));
        if (d.getName() == null) d.setName((String) row.get("stepKey"));
        d.setStartedAt(asOdt(row.get("startedAt")));
        Object dm = row.get("durationMs");
        if (dm instanceof Number n) d.setDurationMs(n.longValue());
        d.setStatus((String) row.get("status"));
        Object ti = row.get("tokensIn"); if (ti instanceof Number n) d.setTokensIn(n.intValue());
        Object to = row.get("tokensOut"); if (to instanceof Number n) d.setTokensOut(n.intValue());
        d.setModel((String) row.get("model"));
        d.setInput((String) row.get("inputJson"));
        d.setOutput((String) row.get("outputJson"));
        d.setErrorMessage((String) row.get("errorMessage"));
        d.setNotes((String) row.get("notes"));
        return d;
    }
}
