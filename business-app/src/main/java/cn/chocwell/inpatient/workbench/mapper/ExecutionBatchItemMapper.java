package cn.chocwell.inpatient.workbench.mapper;

import cn.chocwell.inpatient.workbench.entity.ExecutionBatchItem;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface ExecutionBatchItemMapper extends BaseMapper<ExecutionBatchItem> {

    int batchInsertPending(@Param("batchId") Long batchId, @Param("patientIds") List<Long> patientIds);

    List<ExecutionBatchItem> listByBatch(@Param("batchId") Long batchId);
}
