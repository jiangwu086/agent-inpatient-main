package cn.chocwell.inpatient.his.mapper;

import cn.chocwell.inpatient.his.entity.ConnectorPushLog;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;

@Mapper
public interface ConnectorPushLogMapper extends BaseMapper<ConnectorPushLog> {

    /** JSONB 写入：request_payload / request_headers CAST AS JSONB */
    int insertWithJson(@Param("e") ConnectorPushLog e);

    /** 更新 payload/headers */
    int updatePayload(@Param("id") Long id,
                      @Param("payload") String payload,
                      @Param("headers") String headers);

    /** 取需重试的 batch：status=failed AND retry_count < max AND next_retry_at <= now */
    List<ConnectorPushLog> selectRetryBatch(@Param("now") OffsetDateTime now,
                                            @Param("maxRetries") int maxRetries,
                                            @Param("limit") int limit);

    /** 故障 TOP N（按 last_error 分组） */
    List<Map<String, Object>> selectFailTop(@Param("limit") int limit);
}
