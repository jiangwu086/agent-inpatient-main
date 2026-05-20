package cn.chocwell.inpatient.prompt.mapper;

import cn.chocwell.inpatient.prompt.entity.PromptVersion;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;
import java.util.Map;

@Mapper
public interface PromptVersionMapper extends BaseMapper<PromptVersion> {
    List<Map<String, Object>> selectByTemplate(@Param("templateId") Long templateId);

    Integer selectMaxVersion(@Param("templateId") Long templateId);

    int insertVersion(PromptVersion v);

    int updateStatus(@Param("id") Long id, @Param("status") String status);

    int updateCanaryPct(@Param("id") Long id, @Param("canaryPct") Integer canaryPct);
}
