package cn.chocwell.inpatient.settings.service;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.web.CurrentUserHolder;
import cn.chocwell.inpatient.message.service.MessageService;
import cn.chocwell.inpatient.settings.entity.SysAlert;
import cn.chocwell.inpatient.settings.mapper.SysAlertMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class AlertService {
    private final SysAlertMapper mapper;
    private final ObjectMapper om;
    private final MessageService messageService;

    public AlertService(SysAlertMapper mapper, ObjectMapper om, MessageService messageService) {
        this.mapper = mapper;
        this.om = om;
        this.messageService = messageService;
    }

    public PageResult<Map<String, Object>> list(String status, String level, String component, long page, long size) {
        QueryWrapper<SysAlert> q = new QueryWrapper<>();
        if (status != null && !status.isBlank()) q.eq("status", status);
        if (level != null && !level.isBlank()) q.eq("level", level);
        if (component != null && !component.isBlank()) q.eq("component", component);
        q.orderByDesc("fired_at");
        Page<SysAlert> p = new Page<>(page, Math.min(200, size));
        Page<SysAlert> r = mapper.selectPage(p, q);
        return PageResult.of(r.getRecords().stream().map(this::toView).collect(Collectors.toList()),
                r.getTotal(), r.getCurrent(), r.getSize());
    }

    public Map<String, Object> get(Long id) {
        SysAlert a = mapper.selectById(id);
        if (a == null) throw new BusinessException(ErrorCode.NOT_FOUND, "告警不存在");
        return toView(a);
    }

    @Transactional
    public void ack(Long id, String comment) {
        SysAlert a = mapper.selectById(id);
        if (a == null) throw new BusinessException(ErrorCode.NOT_FOUND, "告警不存在");
        if (!"active".equals(a.getStatus())) {
            throw new BusinessException(ErrorCode.BUSINESS, "仅 active 状态可 ack");
        }
        a.setStatus("acked");
        a.setAckedAt(OffsetDateTime.now());
        a.setAckedBy(CurrentUserHolder.get() == null ? null : CurrentUserHolder.get().getId());
        a.setAckComment(comment);
        mapper.updateById(a);
    }

    @Transactional
    public void resolve(Long id, String resolution) {
        SysAlert a = mapper.selectById(id);
        if (a == null) throw new BusinessException(ErrorCode.NOT_FOUND, "告警不存在");
        if ("resolved".equals(a.getStatus())) return;
        a.setStatus("resolved");
        a.setResolvedAt(OffsetDateTime.now());
        a.setResolvedBy(CurrentUserHolder.get() == null ? null : CurrentUserHolder.get().getId());
        a.setResolution(resolution);
        mapper.updateById(a);
    }

    /** 接收 Prometheus alertmanager webhook。 */
    @Transactional
    public int receiveWebhook(String payloadJson) {
        if (payloadJson == null || payloadJson.isBlank()) return 0;
        int n = 0;
        try {
            JsonNode root = om.readTree(payloadJson);
            JsonNode alerts = root.path("alerts");
            if (!alerts.isArray()) return 0;
            for (JsonNode al : alerts) {
                String status = al.path("status").asText("firing");
                String alertName = al.path("labels").path("alertname").asText("alert");
                String severity = mapSeverity(al.path("labels").path("severity").asText("warning"));
                String component = al.path("labels").path("component").asText(al.path("labels").path("service").asText(null));
                String message = al.path("annotations").path("description").asText(
                        al.path("annotations").path("summary").asText(alertName));
                String fp = al.path("fingerprint").asText(null);
                String labelsJson = al.path("labels").toString();

                SysAlert existing = null;
                if (fp != null) {
                    existing = mapper.selectOne(new QueryWrapper<SysAlert>()
                            .eq("prometheus_alert_id", fp).ne("status", "resolved").last("LIMIT 1"));
                }
                if ("resolved".equals(status)) {
                    if (existing != null) {
                        existing.setStatus("resolved");
                        existing.setResolvedAt(OffsetDateTime.now());
                        existing.setResolution("prometheus auto-resolved");
                        mapper.updateById(existing);
                    }
                    continue;
                }
                if (existing != null) {
                    existing.setNotifyCount((existing.getNotifyCount() == null ? 0 : existing.getNotifyCount()) + 1);
                    mapper.updateById(existing);
                } else {
                    SysAlert a = new SysAlert();
                    a.setAlertName(alertName);
                    a.setSource("prometheus");
                    a.setLevel(severity);
                    a.setComponent(component);
                    a.setMessage(message);
                    a.setLabelsJson(labelsJson);
                    a.setFiredAt(OffsetDateTime.now());
                    a.setStatus("active");
                    a.setPrometheusAlertId(fp);
                    a.setNotifyCount(1);
                    a.setOrgId(1L);
                    mapper.insert(a);
                    n++;
                }
            }
        } catch (Exception e) {
            throw new BusinessException(ErrorCode.VALIDATION, "webhook payload 解析失败: " + e.getMessage());
        }
        return n;
    }

    public List<Map<String, Object>> activeForMonitoring(int limit) {
        QueryWrapper<SysAlert> q = new QueryWrapper<SysAlert>()
                .ne("status", "resolved").orderByDesc("fired_at").last("LIMIT " + Math.max(1, Math.min(100, limit)));
        return mapper.selectList(q).stream().map(this::toView).collect(Collectors.toList());
    }

    public Map<String, Long> activeCountByLevel() {
        Map<String, Long> m = new LinkedHashMap<>();
        m.put("info", 0L);
        m.put("warning", 0L);
        m.put("critical", 0L);
        for (SysAlert a : mapper.selectList(new QueryWrapper<SysAlert>().ne("status", "resolved"))) {
            m.merge(a.getLevel(), 1L, Long::sum);
        }
        return m;
    }

    private String mapSeverity(String s) {
        if (s == null) return "warning";
        return switch (s.toLowerCase()) {
            case "critical", "fatal", "page" -> "critical";
            case "info", "low" -> "info";
            default -> "warning";
        };
    }

    private Map<String, Object> toView(SysAlert a) {
        Map<String, Object> v = new LinkedHashMap<>();
        v.put("id", String.valueOf(a.getId()));
        v.put("alertName", a.getAlertName());
        v.put("source", a.getSource());
        v.put("level", a.getLevel());
        v.put("component", a.getComponent());
        v.put("message", a.getMessage());
        v.put("status", a.getStatus());
        v.put("ts", a.getFiredAt());
        v.put("ackedBy", a.getAckedBy());
        v.put("ackedAt", a.getAckedAt());
        v.put("ackComment", a.getAckComment());
        v.put("resolvedAt", a.getResolvedAt());
        v.put("resolvedBy", a.getResolvedBy());
        v.put("resolution", a.getResolution());
        v.put("notifyCount", a.getNotifyCount());
        return v;
    }
}
