package cn.chocwell.inpatient.iam.mapper;

import cn.chocwell.inpatient.iam.entity.DeptBusinessStat;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDate;
import java.util.List;

@Mapper
public interface DeptBusinessStatMapper extends BaseMapper<DeptBusinessStat> {
    List<DeptBusinessStat> selectRange(@Param("deptId") Long deptId,
                                       @Param("from") LocalDate from,
                                       @Param("to") LocalDate to);
}
