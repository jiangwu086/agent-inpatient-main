package cn.chocwell.inpatient.knowledge.mapper;

import cn.chocwell.inpatient.knowledge.entity.KnowledgeDocument;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.Map;

@Mapper
public interface KnowledgeDocumentMapper extends BaseMapper<KnowledgeDocument> {
    IPage<Map<String, Object>> selectDocPage(IPage<Map<String, Object>> page,
                                             @Param("kbId") Long kbId,
                                             @Param("q") String q,
                                             @Param("ingestStatus") String ingestStatus);

    Map<String, Object> selectDocDetail(@Param("id") Long id);

    int updateIngestStatus(@Param("id") Long id, @Param("status") String status,
                           @Param("error") String errorMessage);
}
