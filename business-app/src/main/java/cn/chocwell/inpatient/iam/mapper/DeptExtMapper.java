package cn.chocwell.inpatient.iam.mapper;

import cn.chocwell.inpatient.iam.entity.DeptExt;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface DeptExtMapper extends BaseMapper<DeptExt> {
    int upsert(@Param("e") DeptExt e);
}
