package cn.chocwell.inpatient.knowledge.mapper;

import cn.chocwell.inpatient.knowledge.entity.KnowledgeSearchLog;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.Map;

@Mapper
public interface KnowledgeSearchLogMapper extends BaseMapper<KnowledgeSearchLog> {
    IPage<Map<String, Object>> selectHistoryPage(IPage<Map<String, Object>> page,
                                                 @Param("kbId") Long kbId,
                                                 @Param("q") String q);

    long countByKb7d(@Param("kbId") Long kbId);
}
