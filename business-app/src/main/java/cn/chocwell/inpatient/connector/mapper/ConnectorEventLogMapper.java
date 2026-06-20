package cn.chocwell.inpatient.connector.mapper;

import cn.chocwell.inpatient.connector.entity.ConnectorEventLog;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;

@Mapper
public interface ConnectorEventLogMapper extends BaseMapper<ConnectorEventLog> {
    IPage<Map<String, Object>> selectEventPage(IPage<Map<String, Object>> page,
                                               @Param("connectorId") Long connectorId,
                                               @Param("level") String level,
                                               @Param("from") OffsetDateTime from,
                                               @Param("to") OffsetDateTime to);

    /** 全局事件浏览（connector_id 可为 null）+ 关键词 + 事件类型 */
    IPage<Map<String, Object>> selectGlobalEventPage(IPage<Map<String, Object>> page,
                                                     @Param("connectorId") Long connectorId,
                                                     @Param("level") String level,
                                                     @Param("eventType") String eventType,
                                                     @Param("q") String q,
                                                     @Param("from") OffsetDateTime from,
                                                     @Param("to") OffsetDateTime to);

    List<Map<String, Object>> selectRecentEvents(@Param("connectorId") Long connectorId,
                                                 @Param("limit") int limit);

    int insertEvent(@Param("e") ConnectorEventLog e);
}
