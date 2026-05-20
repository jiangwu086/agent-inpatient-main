package cn.chocwell.inpatient.cohort.mapper;

import cn.chocwell.inpatient.cohort.entity.CohortRun;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface CohortRunMapper extends BaseMapper<CohortRun> {

    List<CohortRun> listByCohort(@Param("cohortId") Long cohortId);
}
