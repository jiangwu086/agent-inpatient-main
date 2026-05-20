package cn.chocwell.inpatient.connector.mapper;

import cn.chocwell.inpatient.connector.entity.ConnectorMappingField;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface ConnectorMappingFieldMapper extends BaseMapper<ConnectorMappingField> {
    List<ConnectorMappingField> selectByMapping(@Param("mappingId") Long mappingId);

    int deleteByMapping(@Param("mappingId") Long mappingId);
}
