package cn.chocwell.inpatient.prompt.mapper;

import cn.chocwell.inpatient.prompt.entity.PromptTemplate;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;
import java.util.Map;

@Mapper
public interface PromptTemplateMapper extends BaseMapper<PromptTemplate> {
    IPage<Map<String, Object>> selectTemplatePage(IPage<Map<String, Object>> page,
                                                  @Param("q") String q,
                                                  @Param("category") String category);

    Map<String, Object> selectTemplateDetail(@Param("id") Long id);

    Map<String, Object> selectCurrentVersionForTest(@Param("id") Long id);

    List<Map<String, Object>> selectUsedByAgents(@Param("templateId") Long templateId);
}
