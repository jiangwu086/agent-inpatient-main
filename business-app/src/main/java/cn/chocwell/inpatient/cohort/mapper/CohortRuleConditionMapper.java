package cn.chocwell.inpatient.cohort.mapper;

import cn.chocwell.inpatient.cohort.entity.CohortRuleCondition;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface CohortRuleConditionMapper extends BaseMapper<CohortRuleCondition> {

    List<CohortRuleCondition> listByCohort(@Param("cohortId") Long cohortId);

    int deleteByCohort(@Param("cohortId") Long cohortId);

    int insertCondition(@Param("c") CohortRuleCondition c);
}
