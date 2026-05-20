package cn.chocwell.inpatient.workbench.service;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.workbench.dto.ExecutionBatchDto;
import cn.chocwell.inpatient.workbench.entity.ExecutionBatch;
import cn.chocwell.inpatient.workbench.entity.ExecutionBatchItem;
import cn.chocwell.inpatient.workbench.mapper.ExecutionBatchMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class ExecutionBatchService {

    private final ExecutionBatchMapper mapper;
    private final ExecutionBatchItemService itemService;

    public ExecutionBatchService(ExecutionBatchMapper mapper, ExecutionBatchItemService itemService) {
        this.mapper = mapper;
        this.itemService = itemService;
    }

    public PageResult<ExecutionBatchDto> page(long page, long size, String status, Long deptId) {
        QueryWrapper<ExecutionBatch> q = new QueryWrapper<ExecutionBatch>().isNull("deleted_at");
        if (status != null && !status.isBlank()) q.eq("status", status);
        if (deptId != null) q.eq("dept_id", deptId);
        q.orderByDesc("last_activity_at");
        Page<ExecutionBatch> p = new Page<>(page, Math.min(200, size));
        var res = mapper.selectPage(p, q);
        List<ExecutionBatchDto> items = res.getRecords().stream().map(this::toDto).collect(Collectors.toList());
        return PageResult.of(items, res.getTotal(), res.getCurrent(), res.getSize());
    }

    public ExecutionBatchDto detail(Long id) {
        ExecutionBatch b = mapper.selectById(id);
        if (b == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        return toDto(b);
    }

    public List<ExecutionBatchItem> items(Long id) {
        ExecutionBatch b = mapper.selectById(id);
        if (b == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        return itemService.list(id);
    }

    @Transactional
    public ExecutionBatchDto cancel(Long id) {
        ExecutionBatch b = mapper.selectById(id);
        if (b == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        if ("completed".equals(b.getStatus()) || "failed".equals(b.getStatus())) {
            throw new BusinessException(ErrorCode.VALIDATION, "已结束的批次不可取消");
        }
        b.setStatus("failed");
        b.setCompletedAt(OffsetDateTime.now());
        b.setLastActivityAt(OffsetDateTime.now());
        b.setUpdatedAt(OffsetDateTime.now());
        mapper.updateById(b);
        return toDto(b);
    }

    private ExecutionBatchDto toDto(ExecutionBatch b) {
        ExecutionBatchDto d = new ExecutionBatchDto();
        d.setId(b.getId());
        d.setBatchName(b.getBatchName());
        d.setAgentName(b.getAgentName());
        d.setAgentCategory(b.getAgentCategory());
        d.setCohortName(b.getCohortName());
        d.setStatus(b.getStatus());
        d.setProgress(b.getProgress());
        d.setDoneCount(b.getDoneCount());
        d.setTotalCount(b.getTotalCount());
        d.setAcceptedCount(b.getAcceptedCount());
        d.setCreatorName(b.getCreatorName());
        d.setDeptName(b.getDeptName());
        d.setLastActivityAt(b.getLastActivityAt());
        d.setStartedAt(b.getStartedAt());
        d.setCompletedAt(b.getCompletedAt());
        return d;
    }
}
