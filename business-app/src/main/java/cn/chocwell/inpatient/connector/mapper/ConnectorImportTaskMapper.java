package cn.chocwell.inpatient.connector.mapper;

import cn.chocwell.inpatient.connector.entity.ConnectorImportTask;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.Map;

@Mapper
public interface ConnectorImportTaskMapper extends BaseMapper<ConnectorImportTask> {
    IPage<Map<String, Object>> selectTaskPage(IPage<Map<String, Object>> page,
                                              @Param("q") String q,
                                              @Param("status") String status,
                                              @Param("connectorId") Long connectorId);

    Map<String, Object> selectTaskDetail(@Param("id") Long id);

    int updateStatus(@Param("id") Long id, @Param("status") String status);

    int updateProgress(@Param("id") Long id,
                       @Param("done") Long done,
                       @Param("failed") Long failed,
                       @Param("progress") Double progress);

    int insertWithJsonb(@Param("t") ConnectorImportTask t);
}
