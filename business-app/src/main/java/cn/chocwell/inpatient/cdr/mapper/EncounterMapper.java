package cn.chocwell.inpatient.cdr.mapper;

import cn.chocwell.inpatient.cdr.entity.Encounter;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface EncounterMapper extends BaseMapper<Encounter> {
    /** 患者当前住院（discharged_at IS NULL，按 admitted_at DESC 取第一条） */
    Encounter selectCurrentByPatient(@Param("patientId") Long patientId);

    List<Encounter> selectByPatient(@Param("patientId") Long patientId);
}
