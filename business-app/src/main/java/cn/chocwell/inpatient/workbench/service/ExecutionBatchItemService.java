package cn.chocwell.inpatient.workbench.service;

import cn.chocwell.inpatient.workbench.entity.ExecutionBatchItem;
import cn.chocwell.inpatient.workbench.mapper.ExecutionBatchItemMapper;
import org.springframework.stereotype.Service;

import java.util.Collections;
import java.util.List;

@Service
public class ExecutionBatchItemService {

    private final ExecutionBatchItemMapper mapper;

    public ExecutionBatchItemService(ExecutionBatchItemMapper mapper) {
        this.mapper = mapper;
    }

    public int insertPendingItems(Long batchId, List<Long> patientIds) {
        if (batchId == null || patientIds == null || patientIds.isEmpty()) return 0;
        return mapper.batchInsertPending(batchId, patientIds);
    }

    public List<ExecutionBatchItem> list(Long batchId) {
        if (batchId == null) return Collections.emptyList();
        return mapper.listByBatch(batchId);
    }
}
