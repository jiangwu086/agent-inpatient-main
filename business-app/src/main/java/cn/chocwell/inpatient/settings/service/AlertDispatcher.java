package cn.chocwell.inpatient.settings.service;

import cn.chocwell.inpatient.settings.entity.SysAlert;
import cn.chocwell.inpatient.settings.mapper.SysAlertMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * sys_alert 出口分发器：把 active + notify_count=0 的告警通过 webhook 推出去。
 * <p>
 * 通道来源：sys_config.sms.webhookUrl（页面"短信/通知"配置）。
 * 协议：HTTP POST application/json，body = {alertName, level, component, message, firedAt, source}。
 * 成功（2xx）→ notify_count+1；失败 → 下次重投（每 30s 扫一次）。
 * 不写死外部依赖：webhookUrl 留空就跳过（保留入库供页面查询）。
 */
@Component
public class AlertDispatcher {
    private static final Logger log = LoggerFactory.getLogger(AlertDispatcher.class);

    private final SysAlertMapper alertMapper;
    private final SysConfigService configService;
    private final ObjectMapper om;
    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(3))
            .build();

    public AlertDispatcher(SysAlertMapper alertMapper, SysConfigService configService, ObjectMapper om) {
        this.alertMapper = alertMapper;
        this.configService = configService;
        this.om = om;
    }

    @Scheduled(fixedDelayString = "${inpatient.alert.dispatch.interval-ms:30000}",
               initialDelayString = "${inpatient.alert.dispatch.initial-delay-ms:30000}")
    @Transactional
    public void dispatch() {
        String webhookUrl;
        String authHeader;
        try {
            Map<String, Object> sms = configService.getSection("sms");
            webhookUrl = strOrNull(sms.get("webhookUrl"));
            authHeader = strOrNull(sms.get("authHeader"));
            if (Boolean.FALSE.equals(sms.get("enabled"))) return;
        } catch (Exception e) {
            log.debug("alert dispatcher: cannot read sms config, skip; {}", e.getMessage());
            return;
        }
        if (webhookUrl == null || webhookUrl.isBlank()) return;

        // 限批：每轮最多 20 条，避免堆积爆炸
        QueryWrapper<SysAlert> q = new QueryWrapper<SysAlert>()
                .eq("status", "active")
                .and(w -> w.isNull("notify_count").or().eq("notify_count", 0))
                .orderByAsc("fired_at")
                .last("LIMIT 20");
        List<SysAlert> pending = alertMapper.selectList(q);
        if (pending.isEmpty()) return;

        int sent = 0;
        int failed = 0;
        for (SysAlert a : pending) {
            try {
                sendOne(webhookUrl, authHeader, a);
                a.setNotifyCount(1);
                alertMapper.updateById(a);
                sent++;
            } catch (Exception e) {
                failed++;
                log.warn("alert webhook dispatch failed (id={}, name={}): {}",
                        a.getId(), a.getAlertName(), e.getMessage());
            }
        }
        if (sent + failed > 0) {
            log.info("alert dispatcher: sent={} failed={} (webhook={})", sent, failed, mask(webhookUrl));
        }
    }

    private void sendOne(String url, String authHeader, SysAlert a) throws Exception {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("alertName", a.getAlertName());
        body.put("level", a.getLevel());
        body.put("component", a.getComponent());
        body.put("message", a.getMessage());
        body.put("source", a.getSource());
        body.put("firedAt", a.getFiredAt() == null ? null : a.getFiredAt().toString());
        body.put("id", a.getId());
        String json = om.writeValueAsString(body);

        HttpRequest.Builder rb = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(Duration.ofSeconds(10))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json));
        if (authHeader != null && !authHeader.isBlank()) {
            rb.header("Authorization", authHeader);
        }
        HttpResponse<String> resp = http.send(rb.build(), HttpResponse.BodyHandlers.ofString());
        int code = resp.statusCode();
        if (code < 200 || code >= 300) {
            throw new RuntimeException("HTTP " + code + " " + resp.body());
        }
    }

    private static String strOrNull(Object o) {
        return (o == null) ? null : o.toString();
    }

    private static String mask(String url) {
        if (url == null || url.length() < 30) return url;
        return url.substring(0, 20) + "***" + url.substring(url.length() - 6);
    }
}
