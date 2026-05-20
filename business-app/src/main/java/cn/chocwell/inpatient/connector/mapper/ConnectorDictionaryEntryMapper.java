package cn.chocwell.inpatient.connector.mapper;

import cn.chocwell.inpatient.connector.entity.ConnectorDictionaryEntry;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;
import java.util.Map;

@Mapper
public interface ConnectorDictionaryEntryMapper extends BaseMapper<ConnectorDictionaryEntry> {
    IPage<Map<String, Object>> selectEntryPage(IPage<Map<String, Object>> page,
                                               @Param("dictId") Long dictId,
                                               @Param("q") String q,
                                               @Param("matchStatus") String matchStatus);

    List<ConnectorDictionaryEntry> selectUnmatchedByDict(@Param("dictId") Long dictId,
                                                         @Param("limit") int limit);
}
