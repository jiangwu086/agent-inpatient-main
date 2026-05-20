package cn.chocwell.inpatient.iam.mapper;

import cn.chocwell.inpatient.iam.entity.User;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;
import java.util.Map;

@Mapper
public interface UserMapper extends BaseMapper<User> {
    IPage<Map<String, Object>> selectUserPage(IPage<Map<String, Object>> page,
                                              @Param("q") String q,
                                              @Param("status") String status,
                                              @Param("roleCode") String roleCode,
                                              @Param("deptId") Long deptId);

    Map<String, Object> selectUserDetail(@Param("id") Long id);

    List<String> selectPermissionsByUserId(@Param("userId") Long userId);

    List<String> selectRoleCodesByUserId(@Param("userId") Long userId);

    List<Long> selectDeptIdsByUserId(@Param("userId") Long userId);
}
