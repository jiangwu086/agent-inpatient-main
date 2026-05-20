package cn.chocwell.inpatient.cohort.mapper;

import cn.chocwell.inpatient.cohort.entity.CohortMember;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.LinkedHashMap;
import java.util.List;

@Mapper
public interface CohortMemberMapper extends BaseMapper<CohortMember> {

    IPage<LinkedHashMap<String, Object>> selectMemberPage(Page<LinkedHashMap<String, Object>> page,
                                                          @Param("cohortId") Long cohortId);

    int deleteAllByCohort(@Param("cohortId") Long cohortId);

    int batchInsert(@Param("cohortId") Long cohortId,
                    @Param("rows") List<java.util.Map<String, Object>> rows);

    List<Long> selectPatientIds(@Param("cohortId") Long cohortId);
}
