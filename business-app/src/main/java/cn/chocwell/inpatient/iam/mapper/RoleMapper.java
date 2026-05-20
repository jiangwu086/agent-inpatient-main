package cn.chocwell.inpatient.iam.mapper;

import cn.chocwell.inpatient.iam.entity.Role;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;
import java.util.Map;

@Mapper
public interface RoleMapper extends BaseMapper<Role> {
    List<Map<String, Object>> listRolesWithCounts();

    Map<String, Object> selectRoleDetailByCode(@Param("code") String code);

    List<String> selectPermissionCodesByRoleId(@Param("roleId") Long roleId);
}
