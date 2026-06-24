package cn.chocwell.inpatient.settings.mapper;

import cn.chocwell.inpatient.settings.entity.SysSsoProvider;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Options;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Update;

import java.time.OffsetDateTime;

@Mapper
public interface SysSsoProviderMapper extends BaseMapper<SysSsoProvider> {
    @Insert("""
        INSERT INTO sys_sso_provider
          (code, name, provider_type, enabled, domain, config_json, bound_users, created_at, updated_at, org_id)
        VALUES
          (#{p.code}, #{p.name}, #{p.providerType}, #{p.enabled}, #{p.domain},
           CAST(#{p.configJson,jdbcType=VARCHAR} AS JSONB), #{p.boundUsers}, #{p.createdAt}, #{p.updatedAt}, #{p.orgId})
        """)
    @Options(useGeneratedKeys = true, keyProperty = "p.id", keyColumn = "id")
    int insertProvider(@Param("p") SysSsoProvider p);

    @Update("""
        UPDATE sys_sso_provider
           SET name = #{p.name},
               provider_type = #{p.providerType},
               enabled = #{p.enabled},
               domain = #{p.domain},
               config_json = CAST(#{p.configJson,jdbcType=VARCHAR} AS JSONB),
               bound_users = #{p.boundUsers},
               updated_at = #{p.updatedAt}
         WHERE id = #{p.id}
           AND deleted_at IS NULL
        """)
    int updateProvider(@Param("p") SysSsoProvider p);

    @Update("""
        UPDATE sys_sso_provider
           SET deleted_at = #{deletedAt},
               updated_at = #{deletedAt}
         WHERE id = #{id}
           AND deleted_at IS NULL
        """)
    int softDelete(@Param("id") Long id, @Param("deletedAt") OffsetDateTime deletedAt);
}
