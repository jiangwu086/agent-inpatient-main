package cn.chocwell.inpatient.iam.mapper;

import cn.chocwell.inpatient.iam.entity.Dept;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;
import java.util.Map;

@Mapper
public interface DeptMapper extends BaseMapper<Dept> {
    List<Map<String, Object>> listDeptsWithExt();

    Map<String, Object> selectDeptDetail(@Param("id") Long id);

    Integer countStaffByDeptId(@Param("deptId") Long deptId);
}
