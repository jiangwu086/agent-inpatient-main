package cn.chocwell.inpatient.cohort.service;

import cn.chocwell.inpatient.cohort.dto.CohortRunDto;
import cn.chocwell.inpatient.cohort.dto.CohortRunRequest;
import cn.chocwell.inpatient.cohort.entity.Cohort;
import cn.chocwell.inpatient.cohort.entity.CohortRun;
import cn.chocwell.inpatient.cohort.mapper.CohortMapper;
import cn.chocwell.inpatient.cohort.mapper.CohortMemberMapper;
import cn.chocwell.inpatient.cohort.mapper.CohortRunMapper;
import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.util.IdGenerator;
import cn.chocwell.inpatient.common.web.CurrentUserHolder;
import cn.chocwell.inpatient.workbench.entity.ExecutionBatch;
import cn.chocwell.inpatient.workbench.mapper.ExecutionBatchMapper;
import cn.chocwell.inpatient.workbench.service.ExecutionBatchItemService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Objects;
import java.util.stream.Collectors;

/**
 * Cohort × Agent 执行：触发一个 cohort_run + 创建 wb_execution_batch + items（pending）。
 * 真实 worker 留 B6/B7；这里只落库。
 */
@Service
public class CohortRunService {

    private final CohortRunMapper runMapper;
    private final CohortMapper cohortMapper;
    private final CohortMemberMapper memberMapper;
    private final ExecutionBatchMapper batchMapper;
    private final ExecutionBatchItemService itemService;
    private final IdGenerator idGen;
    private final cn.chocwell.inpatient.agent.service.AgentRunner agentRunner;
    private final org.springframework.jdbc.core.JdbcTemplate jdbc;

    public CohortRunService(CohortRunMapper runMapper,
                            CohortMapper cohortMapper,
                            CohortMemberMapper memberMapper,
                            ExecutionBatchMapper batchMapper,
                            ExecutionBatchItemService itemService,
                            IdGenerator idGen,
                            cn.chocwell.inpatient.agent.service.AgentRunner agentRunner,
                            org.springframework.jdbc.core.JdbcTemplate jdbc) {
        this.runMapper = runMapper;
        this.cohortMapper = cohortMapper;
        this.memberMapper = memberMapper;
        this.batchMapper = batchMapper;
        this.itemService = itemService;
        this.idGen = idGen;
        this.agentRunner = agentRunner;
        this.jdbc = jdbc;
    }

    @Transactional
    public CohortRunDto runAgent(Long cohortId, CohortRunRequest req) {
        Cohort cohort = cohortMapper.selectById(cohortId);
        if (cohort == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        if (req == null || req.getAgentId() == null) {
            throw new BusinessException(ErrorCode.VALIDATION, "agentId 不能为空");
        }
        List<Long> patientIds = memberMapper.selectPatientIds(cohortId);
        var u = CurrentUserHolder.get();

        // 1. 建 execution_batch
        ExecutionBatch batch = new ExecutionBatch();
        batch.setId(idGen.nextId());
        batch.setBatchName(req.getBatchName() == null
                ? cohort.getName() + " × Agent#" + req.getAgentId() : req.getBatchName());
        batch.setAgentId(req.getAgentId());
        batch.setAgentName(req.getAgentName());
        batch.setCohortId(cohortId);
        batch.setCohortName(cohort.getName());
        batch.setTotalCount(patientIds.size());
        batch.setDoneCount(0);
        batch.setAcceptedCount(0);
        batch.setFailedCount(0);
        batch.setStatus("pending");
        batch.setProgress(BigDecimal.ZERO);
        batch.setCreatorId(u == null ? null : u.getId());
        batch.setCreatorName(u == null ? null : u.getDisplayName());
        batch.setLastActivityAt(OffsetDateTime.now());
        batch.setCreatedAt(OffsetDateTime.now());
        batch.setUpdatedAt(OffsetDateTime.now());
        batch.setOrgId(1L);
        batchMapper.insert(batch);

        // 2. 写 items（pending）
        itemService.insertPendingItems(batch.getId(), patientIds);

        // 3. 建 cohort_run
        CohortRun run = new CohortRun();
        run.setCohortId(cohortId);
        run.setAgentId(req.getAgentId());
        run.setTriggeredById(u == null ? null : u.getId());
        run.setTriggeredAt(OffsetDateTime.now());
        run.setStatus("pending");
        run.setMembersTotal(patientIds.size());
        run.setSuccessCount(0);
        run.setFailedCount(0);
        run.setAttentionCount(0);
        run.setExecutionBatchId(batch.getId());
        run.setOrgId(1L);
        runMapper.insert(run);

        cohortMapper.incrementAgentRunCount(cohortId);

        // 异步触发 agent runner（事务提交后才跑，避免读不到刚插入的 items）
        final Long bid = batch.getId();
        org.springframework.transaction.support.TransactionSynchronizationManager.registerSynchronization(
            new org.springframework.transaction.support.TransactionSynchronization() {
                @Override public void afterCommit() { agentRunner.runBatchAsync(bid); }
            });
        return toDto(run);
    }

    public List<CohortRunDto> list(Long cohortId) {
        if (cohortMapper.selectById(cohortId) == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        return runMapper.listByCohort(cohortId).stream().map(this::toDto).collect(Collectors.toList());
    }

    /**
     * 群组单次执行的总报告 — 一次返回 header 摘要 + 所有成员的执行项明细 + LLM 输出。
     * 用于「执行历史 → 查看报告」页面，避免药师跳到每个患者详情里翻。
     */
    public java.util.Map<String, Object> runReport(Long cohortId, Long runId) {
        CohortRun run = runMapper.selectById(runId);
        if (run == null || !cohortId.equals(run.getCohortId())) {
            throw new BusinessException(ErrorCode.NOT_FOUND);
        }
        CohortRunDto head = toDto(run);

        // batch_id → items（每条 = 一位成员的执行结果）
        Long batchId = run.getExecutionBatchId();
        java.util.List<java.util.Map<String, Object>> items = java.util.Collections.emptyList();
        if (batchId != null) {
            items = jdbc.queryForList(
                "SELECT i.id, i.patient_id AS \"patientId\", " +
                "       p.name AS \"patientName\", p.mrn AS \"mrn\", " +
                "       i.status, i.started_at AS \"startedAt\", i.finished_at AS \"finishedAt\", " +
                "       EXTRACT(EPOCH FROM (i.finished_at - i.started_at)) * 1000 AS \"durationMs\", " +
                "       i.error_message AS \"errorMessage\", i.execution_id AS \"executionId\", " +
                "       COALESCE(px.risk_level, 'normal') AS \"riskLevel\", " +
                "       COALESCE(d.name, e.dept_name, '—') AS \"deptName\", " +
                "       (SELECT (output_json->>'llmContent') FROM agent_execution ae " +
                "          WHERE ae.id = i.execution_id LIMIT 1) AS \"llmContent\", " +
                "       (SELECT (output_json->>'createdReviewCount')::int FROM agent_execution ae " +
                "          WHERE ae.id = i.execution_id LIMIT 1) AS \"createdReviewCount\", " +
                "       (SELECT (output_json->'summary')::text FROM agent_execution ae " +
                "          WHERE ae.id = i.execution_id LIMIT 1) AS \"summaryJson\" " +
                "FROM wb_execution_batch_item i " +
                "LEFT JOIN cdr_patient p ON p.id = i.patient_id " +
                "LEFT JOIN cdr_patient_ext px ON px.patient_id = p.id " +
                "LEFT JOIN LATERAL (SELECT * FROM cdr_encounter ec WHERE ec.patient_id = p.id AND ec.deleted_at IS NULL " +
                "                   ORDER BY (ec.discharged_at IS NULL) DESC, ec.admitted_at DESC NULLS LAST LIMIT 1) e ON TRUE " +
                "LEFT JOIN iam_dept d ON d.id = e.current_dept_id " +
                "WHERE i.batch_id = ? ORDER BY p.name", batchId);
            int total = items.size();
            int done = (int) items.stream().filter(i -> "done".equals(i.get("status")) || "attention".equals(i.get("status"))).count();
            int failed = (int) items.stream().filter(i -> "failed".equals(i.get("status"))).count();
            int attention = (int) items.stream().filter(i -> "attention".equals(i.get("status"))).count();
            long totalDuration = items.stream()
                .map(i -> i.get("durationMs"))
                .filter(Objects::nonNull)
                .mapToLong(v -> ((Number) v).longValue())
                .sum();
            head.setMembersTotal(total);
            head.setSuccessCount(done);
            head.setFailedCount(failed);
            head.setAttentionCount(attention);
            if (total > 0 && done + failed >= total) {
                head.setStatus(failed > 0 && done > 0 ? "partial" : failed > 0 ? "failed" : "completed");
                head.setCompletedAt(items.stream()
                    .map(i -> i.get("finishedAt"))
                    .filter(Objects::nonNull)
                    .map(this::asOffsetDateTime)
                    .max(java.time.OffsetDateTime::compareTo)
                    .orElse(head.getCompletedAt()));
                if (head.getDurationMs() == null || head.getDurationMs() == 0) head.setDurationMs(totalDuration);
            }
        }
        java.util.Map<String, Object> out = new java.util.LinkedHashMap<>();
        out.put("run", head);
        out.put("items", items);
        return out;
    }

    private OffsetDateTime asOffsetDateTime(Object v) {
        if (v instanceof OffsetDateTime t) return t;
        if (v instanceof java.sql.Timestamp ts) return ts.toInstant().atOffset(java.time.ZoneOffset.UTC);
        if (v instanceof java.util.Date d) return d.toInstant().atOffset(java.time.ZoneOffset.UTC);
        return null;
    }

    private CohortRunDto toDto(CohortRun r) {
        CohortRunDto d = new CohortRunDto();
        d.setId(r.getId());
        d.setCohortId(r.getCohortId());
        d.setAgentId(r.getAgentId());
        d.setTriggeredById(r.getTriggeredById());
        d.setTriggeredAt(r.getTriggeredAt());
        d.setStatus(r.getStatus());
        d.setMembersTotal(r.getMembersTotal());
        d.setSuccessCount(r.getSuccessCount());
        d.setFailedCount(r.getFailedCount());
        d.setAttentionCount(r.getAttentionCount());
        d.setDurationMs(r.getDurationMs());
        d.setCompletedAt(r.getCompletedAt());
        d.setExecutionBatchId(r.getExecutionBatchId());
        try {
            java.util.Map<String, Object> a = jdbc.queryForMap(
                "SELECT name, category FROM agent WHERE id = ?", r.getAgentId());
            d.setAgentName((String) a.get("name"));
            d.setAgentCategory((String) a.get("category"));
        } catch (Exception ignore) {}
        try {
            String cn = jdbc.queryForObject(
                "SELECT name FROM cohort WHERE id = ?", String.class, r.getCohortId());
            d.setCohortName(cn);
        } catch (Exception ignore) {}
        return d;
    }
}
