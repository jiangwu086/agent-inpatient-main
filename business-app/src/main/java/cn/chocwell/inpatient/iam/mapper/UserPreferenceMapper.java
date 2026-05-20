package cn.chocwell.inpatient.iam.mapper;

import cn.chocwell.inpatient.iam.entity.UserPreference;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface UserPreferenceMapper extends BaseMapper<UserPreference> {
    int upsert(@Param("e") UserPreference e);
    UserPreference selectByUserId(@Param("userId") Long userId);
}
