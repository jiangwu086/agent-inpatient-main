package cn.chocwell.inpatient.connector.mapper;

import cn.chocwell.inpatient.connector.entity.ConnectorMappingVersion;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;
import java.util.Map;

@Mapper
public interface ConnectorMappingVersionMapper extends BaseMapper<ConnectorMappingVersion> {
    List<Map<String, Object>> selectVersionsByMapping(@Param("mappingId") Long mappingId);

    Map<String, Object> selectByMappingAndVersion(@Param("mappingId") Long mappingId,
                                                  @Param("version") String version);

    int insertVersion(@Param("v") ConnectorMappingVersion v);

    int updateStatus(@Param("id") Long id, @Param("status") String status);
}
