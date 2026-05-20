package cn.chocwell.inpatient.cdr.mapper;

import cn.chocwell.inpatient.cdr.entity.MedicationRequestHistory;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;

@Mapper
public interface MedicationRequestHistoryMapper extends BaseMapper<MedicationRequestHistory> {
    /** 插入修改历史（snapshot_json CAST AS JSONB） */
    int insertHistory(MedicationRequestHistory entity);
}
