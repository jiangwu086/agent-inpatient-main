package cn.chocwell.inpatient.connector.service;

import cn.chocwell.inpatient.connector.entity.ConnectorEndpoint;
import cn.chocwell.inpatient.connector.mapper.ConnectorEndpointMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import org.springframework.stereotype.Service;

import java.time.OffsetDateTime;
import java.util.List;

@Service
public class ConnectorEndpointService {
    private final ConnectorEndpointMapper mapper;

    public ConnectorEndpointService(ConnectorEndpointMapper mapper) {
        this.mapper = mapper;
    }

    public List<ConnectorEndpoint> listByConnector(Long connectorId) {
        QueryWrapper<ConnectorEndpoint> qw = new QueryWrapper<>();
        qw.eq("connector_id", connectorId).orderByAsc("sort_order", "id");
        return mapper.selectList(qw);
    }

    public ConnectorEndpoint get(Long id) {
        return mapper.selectById(id);
    }

    public ConnectorEndpoint create(ConnectorEndpoint e) {
        if (e.getHttpMethod() == null || e.getHttpMethod().isBlank()) e.setHttpMethod("GET");
        if (e.getEnabled() == null) e.setEnabled(true);
        if (e.getSortOrder() == null) e.setSortOrder(0);
        e.setCreatedAt(OffsetDateTime.now());
        e.setUpdatedAt(OffsetDateTime.now());
        mapper.insert(e);
        return e;
    }

    public ConnectorEndpoint update(Long id, ConnectorEndpoint patch) {
        ConnectorEndpoint cur = mapper.selectById(id);
        if (cur == null) return null;
        if (patch.getName() != null) cur.setName(patch.getName());
        if (patch.getHttpMethod() != null) cur.setHttpMethod(patch.getHttpMethod());
        if (patch.getPath() != null) cur.setPath(patch.getPath());
        if (patch.getScheduleCron() != null) cur.setScheduleCron(patch.getScheduleCron());
        if (patch.getBodyTemplate() != null) cur.setBodyTemplate(patch.getBodyTemplate());
        if (patch.getMappingId() != null) cur.setMappingId(patch.getMappingId());
        if (patch.getResourceType() != null) cur.setResourceType(patch.getResourceType());
        if (patch.getEnabled() != null) cur.setEnabled(patch.getEnabled());
        if (patch.getSortOrder() != null) cur.setSortOrder(patch.getSortOrder());
        if (patch.getQueryTemplate() != null) cur.setQueryTemplate(patch.getQueryTemplate());
        if (patch.getFetchSize() != null) cur.setFetchSize(patch.getFetchSize());
        if (patch.getHeadersJson() != null) cur.setHeadersJson(patch.getHeadersJson());
        if (patch.getExtraJson() != null) cur.setExtraJson(patch.getExtraJson());
        cur.setUpdatedAt(OffsetDateTime.now());
        mapper.updateById(cur);
        return cur;
    }

    public void delete(Long id) {
        mapper.deleteById(id);
    }
}
