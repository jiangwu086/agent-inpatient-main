package cn.chocwell.inpatient.cohort.mapper;

import cn.chocwell.inpatient.cohort.entity.CohortSnapshot;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface CohortSnapshotMapper extends BaseMapper<CohortSnapshot> {

    List<CohortSnapshot> listByCohort(@Param("cohortId") Long cohortId, @Param("limit") int limit);

    int insertSnapshot(@Param("s") CohortSnapshot s);
}
