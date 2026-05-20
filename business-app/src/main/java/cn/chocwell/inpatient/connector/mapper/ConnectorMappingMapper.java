package cn.chocwell.inpatient.connector.mapper;

import cn.chocwell.inpatient.connector.entity.ConnectorMapping;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.Map;

@Mapper
public interface ConnectorMappingMapper extends BaseMapper<ConnectorMapping> {
    IPage<Map<String, Object>> selectMappingPage(IPage<Map<String, Object>> page,
                                                 @Param("q") String q,
                                                 @Param("connectorId") Long connectorId,
                                                 @Param("targetResource") String targetResource,
                                                 @Param("status") String status);

    Map<String, Object> selectMappingDetail(@Param("id") Long id);
}
