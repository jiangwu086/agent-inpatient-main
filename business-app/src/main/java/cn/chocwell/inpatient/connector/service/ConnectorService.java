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
    private final cn.chocwell.inpatient.connector.runtime.CredentialVault vault;
    private final org.springframework.jdbc.core.JdbcTemplate jdbc;
    private final cn.chocwell.inpatient.connector.runtime.JdbcDataSourceManager jdbcPools;

    public ConnectorService(ConnectorSourceMapper sourceMapper,
                            ConnectorEventLogMapper eventLogMapper,
                            IdGenerator idGen,
                            ObjectMapper om,
                            cn.chocwell.inpatient.connector.runtime.CredentialVault vault,
                            org.springframework.jdbc.core.JdbcTemplate jdbc,
                            cn.chocwell.inpatient.connector.runtime.JdbcDataSourceManager jdbcPools) {
        this.sourceMapper = sourceMapper;
        this.eventLogMapper = eventLogMapper;
        this.idGen = idGen;
        this.om = om;
        this.vault = vault;
        this.jdbc = jdbc;
        this.jdbcPools = jdbcPools;
    }

    /**
     * 写入 config_json 前先加密敏感字段（authToken / clientSecret / 任何 *password / *secret），
     * 防止明文落库。读出时由 {@link cn.chocwell.inpatient.connector.runtime.EndpointExecutor} 解密。
     */
    @SuppressWarnings("unchecked")
    private Object encryptSecretsInConfig(Object config) {
        if (config == null) return null;
        // 类型化 DTO 先 Jackson 转 Map，再走加密
        if (!(config instanceof java.util.Map)) {
            try {
                config = om.convertValue(config, java.util.Map.class);
            } catch (Exception e) {
                return config;
            }
        }
        java.util.Map<String, Object> root = new java.util.LinkedHashMap<>((java.util.Map<String, Object>) config);
        // 顶层 + restConfig 子对象 + dbConfig 子对象
        encryptInMap(root);
        for (String childKey : new String[]{"restConfig", "dbConfig", "fhirConfig", "webhookConfig"}) {
            Object child = root.get(childKey);
            if (child instanceof java.util.Map) {
                java.util.Map<String, Object> m = new java.util.LinkedHashMap<>((java.util.Map<String, Object>) child);
                encryptInMap(m);
                root.put(childKey, m);
            }
        }
        return root;
    }
    private void encryptInMap(java.util.Map<String, Object> m) {
        for (var entry : m.entrySet()) {
            String k = entry.getKey() == null ? "" : entry.getKey().toLowerCase();
            Object v = entry.getValue();
            if (v instanceof String s && !s.isEmpty()
                && (k.contains("token") || k.contains("secret") || k.contains("password")
                    || k.equals("apikey") || k.equals("clientsecret") || k.equals("authtoken")
                    || k.contains("privatekey") || k.equals("mtlskeypem"))) {
                entry.setValue(vault.encrypt(s));
            }
        }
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
        // 真查关联 mapping ids（之前是写死 empty，导致详情页 "资源 Mapping" tab 永远 0）
        try {
            List<Long> mids = jdbc.queryForList(
                "SELECT id FROM connector_mapping WHERE source_id = ? AND deleted_at IS NULL ORDER BY id",
                Long.class, id);
            d.setLinkedMappingIds(mids);
        } catch (Exception e) {
            d.setLinkedMappingIds(Collections.emptyList());
        }
        d.setSyncTrend7d(loadSyncTrend7d(id));
        return d;
    }

    private List<ConnectorDetailDto.SyncTrendPointDto> loadSyncTrend7d(Long connectorId) {
        try {
            List<Map<String, Object>> rows = jdbc.queryForList(
                "WITH days AS (SELECT generate_series(date_trunc('day', now()) - interval '6 days', " +
                "                                    date_trunc('day', now()), interval '1 day') AS d) " +
                "SELECT to_char(d.d, 'YYYY-MM-DD') AS day, " +
                "       COUNT(*) FILTER (WHERE l.level = 'info') AS ok, " +
                "       COUNT(*) FILTER (WHERE l.level IN ('warning','critical')) AS fail " +
                "FROM days d LEFT JOIN connector_event_log l " +
                "  ON l.connector_id = ? AND l.ts >= d.d AND l.ts < d.d + interval '1 day' " +
                "GROUP BY d.d ORDER BY d.d", connectorId);
            return rows.stream().map(r -> {
                ConnectorDetailDto.SyncTrendPointDto p = new ConnectorDetailDto.SyncTrendPointDto();
                p.setDate((String) r.get("day"));
                p.setOk(((Number) r.getOrDefault("ok", 0L)).longValue());
                p.setFail(((Number) r.getOrDefault("fail", 0L)).longValue());
                return p;
            }).toList();
        } catch (Exception e) {
            return Collections.emptyList();
        }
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
            sourceMapper.updateConfigJson(s.getId(), writeJson(encryptSecretsInConfig(req.getConfig())));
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
            sourceMapper.updateConfigJson(id, writeJson(encryptSecretsInConfig(req.getConfig())));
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
        if (!"db_pull".equalsIgnoreCase(s.getSourceType())) {
            throw new BusinessException(ErrorCode.BUSINESS, "Connector 类型 " + s.getSourceType() + " 暂未接入真实连通性测试");
        }
        long start = System.currentTimeMillis();
        Map<String, Object> cfg = loadConfigSection(id, "dbConfig");
        Object pwd = cfg.get("password");
        if (pwd instanceof String p) cfg.put("password", vault.decrypt(p));
        try {
            javax.sql.DataSource ds = jdbcPools.acquire(id, cfg);
            String validationQuery = String.valueOf(cfg.getOrDefault("validationQuery", "select 1"));
            try (java.sql.Connection conn = ds.getConnection();
                 java.sql.Statement st = conn.createStatement()) {
                st.setQueryTimeout(10);
                st.execute(validationQuery == null || validationQuery.isBlank() ? "select 1" : validationQuery);
            }
        } catch (Exception e) {
            recordEvent(id, "critical", "test_connection", null, null, "连通性测试失败: " + e.getMessage(), null);
            throw new BusinessException(ErrorCode.BUSINESS, "Connector 连通性测试失败：" + e.getMessage());
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("ok", true);
        out.put("connector", s.getCode());
        out.put("sourceType", s.getSourceType());
        out.put("durationMs", System.currentTimeMillis() - start);
        out.put("message", "连通性测试成功");
        recordEvent(id, "info", "test_connection", null, null, "连通性测试成功", null);
        return out;
    }

    public Map<String, Object> testConnectionByConfig(ConnectorCreateRequest body) {
        if (body == null || body.getSourceType() == null) {
            throw new BusinessException(ErrorCode.VALIDATION, "缺少 sourceType");
        }
        if (!"db_pull".equalsIgnoreCase(body.getSourceType())) {
            throw new BusinessException(ErrorCode.BUSINESS, "Connector 类型 " + body.getSourceType() + " 暂未接入真实连通性测试");
        }
        long start = System.currentTimeMillis();
        Map<String, Object> cfg = configDtoToSection(body.getConfig(), "dbConfig");
        try {
            Long transientId = -Math.abs((long) Objects.hash(cfg.get("jdbcUrl"), cfg.get("username"), System.nanoTime()));
            javax.sql.DataSource ds = jdbcPools.acquire(transientId, cfg);
            String validationQuery = String.valueOf(cfg.getOrDefault("validationQuery", "select 1"));
            try (java.sql.Connection conn = ds.getConnection();
                 java.sql.Statement st = conn.createStatement()) {
                st.setQueryTimeout(10);
                st.execute(validationQuery == null || validationQuery.isBlank() ? "select 1" : validationQuery);
            } finally {
                jdbcPools.evict(transientId);
            }
        } catch (Exception e) {
            throw new BusinessException(ErrorCode.BUSINESS, "Connector 连通性测试失败：" + e.getMessage());
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("ok", true);
        out.put("sourceType", body.getSourceType());
        out.put("durationMs", System.currentTimeMillis() - start);
        out.put("message", "连通性测试成功");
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
        d.setLastSyncAt(asOdt(row.get("lastSyncAt")));
        d.setCreatedAt(asOdt(row.get("createdAt")));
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

    @SuppressWarnings("unchecked")
    private Map<String, Object> loadConfigSection(Long connectorId, String section) {
        try {
            String raw = jdbc.queryForObject(
                "SELECT config_json::text FROM connector_source WHERE id = ?",
                String.class, connectorId);
            if (raw == null || raw.isBlank() || "null".equals(raw)) return new LinkedHashMap<>();
            Map<String, Object> root = om.readValue(raw, Map.class);
            Object child = root.get(section);
            if (child instanceof Map<?, ?> m) {
                Map<String, Object> out = new LinkedHashMap<>();
                m.forEach((k, v) -> out.put(String.valueOf(k), v));
                return out;
            }
            return root;
        } catch (Exception e) {
            return new LinkedHashMap<>();
        }
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> configDtoToSection(ConnectorConfigDto config, String section) {
        if (config == null) return new LinkedHashMap<>();
        Map<String, Object> root = om.convertValue(config, Map.class);
        Object child = root.get(section);
        if (child instanceof Map<?, ?> m) {
            Map<String, Object> out = new LinkedHashMap<>();
            m.forEach((k, v) -> {
                if (v != null) out.put(String.valueOf(k), v);
            });
            return out;
        }
        return root;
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

    /** 兼容 JDBC 驱动可能返回 Timestamp / OffsetDateTime / String 的时间字段。 */
    private static OffsetDateTime asOdt(Object v) {
        if (v == null) return null;
        if (v instanceof OffsetDateTime o) return o;
        if (v instanceof java.sql.Timestamp t)
            return t.toInstant().atOffset(java.time.ZoneOffset.UTC);
        if (v instanceof java.util.Date d)
            return d.toInstant().atOffset(java.time.ZoneOffset.UTC);
        if (v instanceof java.time.LocalDateTime ldt) return ldt.atOffset(java.time.ZoneOffset.UTC);
        if (v instanceof String s) {
            try { return OffsetDateTime.parse(s); }
            catch (Exception e) { return null; }
        }
        return null;
    }
}
