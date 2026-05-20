package cn.chocwell.inpatient.knowledge.mapper;

import cn.chocwell.inpatient.knowledge.entity.KnowledgeChunk;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;
import java.util.Map;

@Mapper
public interface KnowledgeChunkMapper extends BaseMapper<KnowledgeChunk> {
    List<Map<String, Object>> selectByDocument(@Param("documentId") Long documentId,
                                               @Param("limit") int limit);

    int deleteByDocument(@Param("documentId") Long documentId);
}
