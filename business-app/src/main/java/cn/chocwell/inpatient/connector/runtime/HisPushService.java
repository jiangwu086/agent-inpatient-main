package cn.chocwell.inpatient.connector.runtime;

import cn.chocwell.inpatient.connector.entity.ConnectorSource;
import cn.chocwell.inpatient.connector.mapper.ConnectorSourceMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 业务侧把"要推回 HIS"的事件交给我们的统一入口。
 *
 * 用法（在 prescription / adr / billing 等业务层 service 注入）：
 *   hisPush.enqueueByConnectorCode(
 *       "his_pumch_main",                       // connector code（连接器编码）
 *       "prescription_review",                  // resource_type，记录用
 *       reviewId,
 *       "/api/agent-inpatient/prescription-review/callback", // 对端接收路径
 *       Map.of("reviewId", reviewId, "result", "approved", "reviewedAt", ts)
 *   );
 *
 * 失败重试 / 死信全部由 ConnectorPushWorker 负责，业务侧不感知。
 *
 * 这一层和直接调 PushLogService.enqueue 的区别：
 *   - 帮你按 code 查 connector_id（带缓存，避免每次推送都查表）
 *   - 帮你序列化 payload Map → JSON
 *   - connector 不存在 / 已禁用时直接抛 IllegalArgumentException，避免静默丢失
 */
@Service
public class HisPushService {
    private static final Logger log = LoggerFactory.getLogger(HisPushService.class);

    private final ConnectorSourceMapper connectorMapper;
    private final PushLogService pushLog;
    private final ObjectMapper json = new ObjectMapper();
    private final ConcurrentHashMap<String, Long> codeCache = new ConcurrentHashMap<>();

    public HisPushService(ConnectorSourceMapper connectorMapper, PushLogService pushLog) {
        this.connectorMapper = connectorMapper;
        this.pushLog = pushLog;
    }

    public Long enqueueByConnectorCode(String connectorCode, String resourceType, Long resourceId,
                                       String endpointPath, Map<String, Object> payload) {
        return enqueueByConnectorCode(connectorCode, resourceType, resourceId, endpointPath, "POST", payload);
    }

    public Long enqueueByConnectorCode(String connectorCode, String resourceType, Long resourceId,
                                       String endpointPath, String method, Map<String, Object> payload) {
        Long connectorId = resolveConnectorId(connectorCode);
        String body;
        try {
            body = payload == null ? "{}" : json.writeValueAsString(payload);
        } catch (Exception e) {
            throw new IllegalArgumentException("payload JSON 序列化失败: " + e.getMessage(), e);
        }
        Long id = pushLog.enqueue(connectorId, resourceType, resourceId, endpointPath, method, body);
        log.info("[his-push] enqueued #{} connector={} resource={}/{} path={}",
            id, connectorCode, resourceType, resourceId, endpointPath);
        return id;
    }

    public Long enqueueByConnectorId(Long connectorId, String resourceType, Long resourceId,
                                     String endpointPath, String method, Map<String, Object> payload) {
        try {
            String body = payload == null ? "{}" : json.writeValueAsString(payload);
            return pushLog.enqueue(connectorId, resourceType, resourceId, endpointPath, method, body);
        } catch (Exception e) {
            throw new IllegalArgumentException("payload JSON 序列化失败: " + e.getMessage(), e);
        }
    }

    public void evictCache(String connectorCode) {
        if (connectorCode != null) codeCache.remove(connectorCode);
    }

    private Long resolveConnectorId(String code) {
        if (code == null || code.isBlank()) throw new IllegalArgumentException("connectorCode 为空");
        Long cached = codeCache.get(code);
        if (cached != null) return cached;
        ConnectorSource c = connectorMapper.selectOne(
            new QueryWrapper<ConnectorSource>().eq("code", code).isNull("deleted_at"));
        if (c == null) throw new IllegalArgumentException("Connector 不存在: " + code);
        if (c.getStatus() != null && "paused".equalsIgnoreCase(c.getStatus())) {
            throw new IllegalArgumentException("Connector 已暂停: " + code);
        }
        codeCache.put(code, c.getId());
        return c.getId();
    }
}
