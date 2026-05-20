package cn.chocwell.inpatient.workbench.service;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.workbench.dto.ExecutionBatchDto;
import cn.chocwell.inpatient.workbench.entity.ExecutionBatch;
import cn.chocwell.inpatient.workbench.mapper.ExecutionBatchMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class ExecutionBatchService {

    private final ExecutionBatchMapper mapper;

    public ExecutionBatchService(ExecutionBatchMapper mapper) {
        this.mapper = mapper;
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
