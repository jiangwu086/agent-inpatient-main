package cn.chocwell.inpatient.connector.service;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.util.IdGenerator;
import cn.chocwell.inpatient.connector.dto.*;
import cn.chocwell.inpatient.connector.entity.ConnectorEventLog;
import cn.chocwell.inpatient.connector.entity.ConnectorSource;
import cn.chocwell.inpatient.connector.mapper.ConnectorEventLogMapper;
import cn.chocwell.inpatient.connector.mapper.ConnectorSourceMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.*;

@Service
public class ConnectorService {
    private final ConnectorSourceMapper sourceMapper;
    private final ConnectorEventLogMapper eventLogMapper;
    private final IdGenerator idGen;
    private final ObjectMapper om;

    public ConnectorService(ConnectorSourceMapper sourceMapper,
                            ConnectorEventLogMapper eventLogMapper,
                            IdGenerator idGen,
                            ObjectMapper om) {
        this.sourceMapper = sourceMapper;
        this.eventLogMapper = eventLogMapper;
        this.idGen = idGen;
        this.om = om;
    }

    public PageResult<ConnectorDto> page(long page, long size, String q, String vendorType,
                                         String sourceType, String status, String direction) {
        Page<Map<String, Object>> p = new Page<>(page, Math.min(200, size));
        var res = sourceMapper.selectConnectorPage(p, q, vendorType, sourceType, status, direction);
        List<ConnectorDto> items = new ArrayList<>();
        for (Map<String, Object> row : res.getRecords()) {
            items.add(rowToListDto(row));
        }
        return PageResult.of(items, res.getTotal(), res.getCurrent(), res.getSize());
    }

    public ConnectorDetailDto detail(Long id) {
        Map<String, Object> row = sourceMapper.selectConnectorDetail(id);
        if (row == null) throw new BusinessException(ErrorCode.NOT_FOUND, "Connector 不存在");
        ConnectorDetailDto d = new ConnectorDetailDto();
        copyToDto(d, row);
        // 附加 config / recent events
        d.setConfig(parseConfig((String) row.get("configJson")));
        List<Map<String, Object>> events = eventLogMapper.selectRecentEvents(id, 20);
        d.setRecentEvents(events.stream().map(this::rowToEventDto).toList());
        d.setLinkedMappingIds(Collections.emptyList());
        return d;
    }

    @Transactional
    public ConnectorDetailDto create(ConnectorCreateRequest req) {
        QueryWrapper<ConnectorSource> qw = new QueryWrapper<ConnectorSource>()
                .eq("code", req.getCode()).isNull("deleted_at");
        if (sourceMapper.selectCount(qw) > 0) {
            throw new BusinessException(ErrorCode.CONFLICT, "Connector code 已存在");
        }
        ConnectorSource s = new ConnectorSource();
        s.setId(idGen.nextId());
        s.setTenantId(1L);
        s.setCode(req.getCode());
        s.setName(req.getName());
        s.setSourceType(req.getSourceType());
        s.setVendorType(req.getVendorType());
        s.setDirection(req.getDirection() == null ? "pull" : req.getDirection());
        s.setVendorName(req.getVendorName());
        s.setVendorVersion(req.getVendorVersion());
        s.setEndpoint(req.getEndpoint());
        s.setDescription(req.getDescription());
        s.setStatus("paused");
        s.setSyncMode(req.getSyncMode());
        s.setSyncIntervalSec(req.getSyncIntervalSec());
        s.setTodayEvents(0L);
        s.setSuccessRate(BigDecimal.ZERO);
        s.setVersion(0);
        sourceMapper.insert(s);

        if (req.getConfig() != null) {
            sourceMapper.updateConfigJson(s.getId(), writeJson(req.getConfig()));
        }
        if (req.getResourceTypes() != null) {
            sourceMapper.updateResourceTypesJson(s.getId(), writeJson(req.getResourceTypes()));
        }
        return detail(s.getId());
    }

    @Transactional
    public ConnectorDetailDto update(Long id, ConnectorUpdateRequest req) {
        ConnectorSource s = sourceMapper.selectById(id);
        if (s == null) throw new BusinessException(ErrorCode.NOT_FOUND, "Connector 不存在");
        if (req.getName() != null) s.setName(req.getName());
        if (req.getSourceType() != null) s.setSourceType(req.getSourceType());
        if (req.getVendorType() != null) s.setVendorType(req.getVendorType());
        if (req.getDirection() != null) s.setDirection(req.getDirection());
        if (req.getVendorName() != null) s.setVendorName(req.getVendorName());
        if (req.getVendorVersion() != null) s.setVendorVersion(req.getVendorVersion());
        if (req.getEndpoint() != null) s.setEndpoint(req.getEndpoint());
        if (req.getDescription() != null) s.setDescription(req.getDescription());
        if (req.getStatus() != null) s.setStatus(req.getStatus());
        if (req.getSyncMode() != null) s.setSyncMode(req.getSyncMode());
        if (req.getSyncIntervalSec() != null) s.setSyncIntervalSec(req.getSyncIntervalSec());
        sourceMapper.updateById(s);

        if (req.getConfig() != null) {
            sourceMapper.updateConfigJson(id, writeJson(req.getConfig()));
        }
        if (req.getResourceTypes() != null) {
            sourceMapper.updateResourceTypesJson(id, writeJson(req.getResourceTypes()));
        }
        return detail(id);
    }

    @Transactional
    public void delete(Long id) {
        if (sourceMapper.selectById(id) == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        sourceMapper.deleteById(id);
    }

    @Transactional
    public void setStatus(Long id, String status) {
        ConnectorSource s = sourceMapper.selectById(id);
        if (s == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        sourceMapper.updateStatus(id, status);
        recordEvent(id, "info", "status_change", null, null, "切换状态为 " + status, null);
    }

    public Map<String, Object> testConnection(Long id) {
        ConnectorSource s = sourceMapper.selectById(id);
        if (s == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        // B4 阶段：mock 测试。真正的连通性测试待 B8。
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("ok", true);
        out.put("connector", s.getCode());
        out.put("sourceType", s.getSourceType());
        out.put("durationMs", 42);
        out.put("message", "测试成功（mock）");
        recordEvent(id, "info", "test_connection", null, null, "测试连通性成功（mock）", null);
        return out;
    }

    public Map<String, Object> testConnectionByConfig(ConnectorCreateRequest body) {
        // 新建态测试：只校验 config 形态合理
        Map<String, Object> out = new LinkedHashMap<>();
        if (body == null || body.getSourceType() == null) {
            out.put("ok", false);
            out.put("message", "缺少 sourceType");
            return out;
        }
        out.put("ok", true);
        out.put("sourceType", body.getSourceType());
        out.put("durationMs", 38);
        out.put("message", "配置校验通过（mock）");
        return out;
    }

    public PageResult<ConnectorEventLogDto> eventPage(Long connectorId, long page, long size,
                                                      String level, OffsetDateTime from, OffsetDateTime to) {
        Page<Map<String, Object>> p = new Page<>(page, Math.min(500, size));
        var res = eventLogMapper.selectEventPage(p, connectorId, level, from, to);
        List<ConnectorEventLogDto> items = res.getRecords().stream().map(this::rowToEventDto).toList();
        return PageResult.of(items, res.getTotal(), res.getCurrent(), res.getSize());
    }

    public void recordEvent(Long connectorId, String level, String eventType,
                            String resourceType, String resourceId, String message, String rawPayload) {
        ConnectorEventLog e = new ConnectorEventLog();
        e.setConnectorId(connectorId);
        e.setLevel(level);
        e.setEventType(eventType);
        e.setResourceType(resourceType);
        e.setResourceId(resourceId);
        e.setMessage(message);
        e.setRawPayload(rawPayload);
        e.setOrgId(1L);
        eventLogMapper.insertEvent(e);
    }

    // ---------- helpers ----------

    private ConnectorDto rowToListDto(Map<String, Object> row) {
        ConnectorDto d = new ConnectorDto();
        copyToDto(d, row);
        return d;
    }

    private void copyToDto(ConnectorDto d, Map<String, Object> row) {
        d.setId(asLong(row.get("id")));
        d.setCode((String) row.get("code"));
        d.setName((String) row.get("name"));
        d.setSourceType((String) row.get("sourceType"));
        d.setStatus((String) row.get("status"));
        d.setVendorType((String) row.get("vendorType"));
        d.setDirection((String) row.get("direction"));
        d.setVendor((String) row.get("vendorName"));
        d.setVendorVersion((String) row.get("vendorVersion"));
        d.setSyncMode((String) row.get("syncMode"));
        d.setSyncIntervalSec(asInt(row.get("syncIntervalSec")));
        d.setEndpoint((String) row.get("endpoint"));
        d.setDescription((String) row.get("description"));
        d.setTodayEvents(asLong(row.get("todayEvents")));
        Object sr = row.get("successRate");
        if (sr instanceof Number) d.setSuccessRate(((Number) sr).doubleValue());
        d.setErrorMessage((String) row.get("lastError"));
        Object la = row.get("lastSyncAt");
        if (la instanceof OffsetDateTime) d.setLastSyncAt((OffsetDateTime) la);
        Object ca = row.get("createdAt");
        if (ca instanceof OffsetDateTime) d.setCreatedAt((OffsetDateTime) ca);
        // resourceTypes
        String rtj = (String) row.get("resourceTypesJson");
        d.setResourceTypes(parseStringList(rtj));
    }

    private ConnectorEventLogDto rowToEventDto(Map<String, Object> row) {
        ConnectorEventLogDto d = new ConnectorEventLogDto();
        d.setId(asLong(row.get("id")));
        d.setConnectorId(asLong(row.get("connectorId")));
        Object ts = row.get("ts");
        if (ts instanceof OffsetDateTime) d.setTs((OffsetDateTime) ts);
        d.setLevel((String) row.get("level"));
        d.setEventType((String) row.get("eventType"));
        d.setResourceType((String) row.get("resourceType"));
        d.setResourceId((String) row.get("resourceId"));
        d.setMessage((String) row.get("message"));
        d.setRawPayload((String) row.get("rawPayload"));
        return d;
    }

    private ConnectorConfigDto parseConfig(String json) {
        if (json == null || json.isBlank() || "{}".equals(json)) return new ConnectorConfigDto();
        try {
            return om.readValue(json, ConnectorConfigDto.class);
        } catch (Exception e) {
            return new ConnectorConfigDto();
        }
    }

    private String writeJson(Object o) {
        try {
            return om.writeValueAsString(o);
        } catch (Exception e) {
            return "{}";
        }
    }

    @SuppressWarnings("unchecked")
    private List<String> parseStringList(String json) {
        if (json == null || json.isBlank() || "[]".equals(json) || "null".equals(json)) return Collections.emptyList();
        try {
            return om.readValue(json, List.class);
        } catch (Exception e) {
            return Collections.emptyList();
        }
    }

    private static Long asLong(Object v) {
        return v == null ? null : ((Number) v).longValue();
    }

    private static Integer asInt(Object v) {
        return v == null ? null : ((Number) v).intValue();
    }
}
