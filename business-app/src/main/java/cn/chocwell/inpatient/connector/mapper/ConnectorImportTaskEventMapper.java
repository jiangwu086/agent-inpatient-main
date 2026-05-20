package cn.chocwell.inpatient.connector.mapper;

import cn.chocwell.inpatient.connector.entity.ConnectorImportTaskEvent;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.Map;

@Mapper
public interface ConnectorImportTaskEventMapper extends BaseMapper<ConnectorImportTaskEvent> {
    IPage<Map<String, Object>> selectEventPage(IPage<Map<String, Object>> page,
                                               @Param("taskId") Long taskId,
                                               @Param("level") String level);

    int insertEvent(@Param("e") ConnectorImportTaskEvent e);
}
