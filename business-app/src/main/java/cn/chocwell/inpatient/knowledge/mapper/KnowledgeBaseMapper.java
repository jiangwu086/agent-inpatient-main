package cn.chocwell.inpatient.knowledge.mapper;

import cn.chocwell.inpatient.knowledge.entity.KnowledgeBase;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.Map;

@Mapper
public interface KnowledgeBaseMapper extends BaseMapper<KnowledgeBase> {
    IPage<Map<String, Object>> selectBasePage(IPage<Map<String, Object>> page,
                                              @Param("q") String q,
                                              @Param("category") String category,
                                              @Param("visibility") String visibility);

    Map<String, Object> selectBaseDetail(@Param("id") Long id);
}
