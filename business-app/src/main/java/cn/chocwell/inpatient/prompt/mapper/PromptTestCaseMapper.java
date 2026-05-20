package cn.chocwell.inpatient.prompt.mapper;

import cn.chocwell.inpatient.prompt.entity.PromptTestCase;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;
import java.util.Map;

@Mapper
public interface PromptTestCaseMapper extends BaseMapper<PromptTestCase> {
    List<Map<String, Object>> selectByTemplate(@Param("templateId") Long templateId);

    Map<String, Object> selectDetail(@Param("id") Long id);

    int insertCase(PromptTestCase c);

    int updateCase(PromptTestCase c);
}
