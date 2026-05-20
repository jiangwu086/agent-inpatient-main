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

    public CohortRunService(CohortRunMapper runMapper,
                            CohortMapper cohortMapper,
                            CohortMemberMapper memberMapper,
                            ExecutionBatchMapper batchMapper,
                            ExecutionBatchItemService itemService,
                            IdGenerator idGen) {
        this.runMapper = runMapper;
        this.cohortMapper = cohortMapper;
        this.memberMapper = memberMapper;
        this.batchMapper = batchMapper;
        this.itemService = itemService;
        this.idGen = idGen;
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
        return toDto(run);
    }

    public List<CohortRunDto> list(Long cohortId) {
        if (cohortMapper.selectById(cohortId) == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        return runMapper.listByCohort(cohortId).stream().map(this::toDto).collect(Collectors.toList());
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
        return d;
    }
}
