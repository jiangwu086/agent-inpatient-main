package cn.chocwell.inpatient.connector.mapper;

import cn.chocwell.inpatient.connector.entity.ConnectorSource;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.Map;

@Mapper
public interface ConnectorSourceMapper extends BaseMapper<ConnectorSource> {

    IPage<Map<String, Object>> selectConnectorPage(IPage<Map<String, Object>> page,
                                                   @Param("q") String q,
                                                   @Param("vendorType") String vendorType,
                                                   @Param("sourceType") String sourceType,
                                                   @Param("status") String status,
                                                   @Param("direction") String direction);

    Map<String, Object> selectConnectorDetail(@Param("id") Long id);

    int updateConfigJson(@Param("id") Long id, @Param("configJson") String configJson);

    int updateResourceTypesJson(@Param("id") Long id, @Param("resourceTypesJson") String resourceTypesJson);

    int updateStatus(@Param("id") Long id, @Param("status") String status);
}
