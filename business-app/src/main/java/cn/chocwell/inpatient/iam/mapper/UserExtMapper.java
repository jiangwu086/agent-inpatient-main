package cn.chocwell.inpatient.iam.mapper;

import cn.chocwell.inpatient.iam.entity.UserExt;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface UserExtMapper extends BaseMapper<UserExt> {
    int upsert(@Param("e") UserExt e);
}
