package cn.chocwell.inpatient.cdr.mapper;

import cn.chocwell.inpatient.cdr.entity.IntakeOutput;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDate;
import java.util.List;

@Mapper
public interface IntakeOutputMapper extends BaseMapper<IntakeOutput> {
    List<IntakeOutput> selectByPatientWindow(@Param("patientId") Long patientId,
                                             @Param("from") LocalDate from,
                                             @Param("to") LocalDate to);
}
