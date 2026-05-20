package cn.chocwell.inpatient.connector.mapper;

import cn.chocwell.inpatient.connector.entity.ConnectorDictionary;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;
import java.util.Map;

@Mapper
public interface ConnectorDictionaryMapper extends BaseMapper<ConnectorDictionary> {
    List<Map<String, Object>> selectDictionarySummary();

    ConnectorDictionary selectByCode(@Param("code") String code);
}
