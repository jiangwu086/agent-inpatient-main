package cn.chocwell.inpatient.his.service;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.his.adapter.HisPushResult;
import cn.chocwell.inpatient.his.adapter.IHisConnector;
import cn.chocwell.inpatient.his.entity.BillingCharge;
import cn.chocwell.inpatient.his.entity.ConnectorPushLog;
import cn.chocwell.inpatient.his.entity.ProgressNoteWriteback;
import cn.chocwell.inpatient.his.mapper.BillingChargeMapper;
import cn.chocwell.inpatient.his.mapper.ConnectorPushLogMapper;
import cn.chocwell.inpatient.his.mapper.ProgressNoteWritebackMapper;
import cn.chocwell.inpatient.message.entity.Message;
import cn.chocwell.inpatient.message.service.MessageService;
import cn.chocwell.inpatient.settings.entity.SysAlert;
import cn.chocwell.inpatient.settings.mapper.SysAlertMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * outbox worker：扫描 connector_push_log 中 status in (failed,retrying) 的
 * 行，调用 IHisConnector 重试。
 * - 成功 → acked
 * - 失败 → retry_count++ + 计算 next_retry_at
 * - retry_count >= max → dead + 写 sys_alert + 发消息给 admin
 */
@Service
public class ConnectorPushService {
    private static final Logger log = LoggerFactory.getLogger(ConnectorPushService.class);

    private final ConnectorPushLogMapper pushLogMapper;
    private final BillingChargeMapper billingMapper;
    private final ProgressNoteWritebackMapper noteMapper;
    private final IHisConnector hisConnector;
    private final HisRetryPolicy retryPolicy;
    private final SysAlertMapper alertMapper;
    private final MessageService messageService;

    public ConnectorPushService(ConnectorPushLogMapper pushLogMapper,
                                BillingChargeMapper billingMapper,
                                ProgressNoteWritebackMapper noteMapper,
                                IHisConnector hisConnector,
                                HisRetryPolicy retryPolicy,
                                SysAlertMapper alertMapper,
                                MessageService messageService) {
        this.pushLogMapper = pushLogMapper;
        this.billingMapper = billingMapper;
        this.noteMapper = noteMapper;
        this.hisConnector = hisConnector;
        this.retryPolicy = retryPolicy;
        this.alertMapper = alertMapper;
        this.messageService = messageService;
    }

    /** outbox 入队：业务事务中调用，立即同步推一次 + 写 log */
    @Transactional
    public ConnectorPushLog enqueueAndPush(String resourceType, Long resourceId, String endpoint,
                                           String payloadJson, HisPushResult immediateResult) {
        ConnectorPushLog log0 = new ConnectorPushLog();
        log0.setResourceType(resourceType);
        log0.setResourceId(resourceId);
        log0.setEndpointPath(endpoint);
        log0.setRequestMethod("POST");
        log0.setRequestPayload(payloadJson);
        log0.setRequestHeaders("{\"X-Source\":\"agent-inpatient\"}");
        log0.setRequestSentAt(OffsetDateTime.now());
        log0.setRetryCount(0);
        log0.setOrgId(1L);

        if (immediateResult != null && immediateResult.isSuccess()) {
            log0.setStatus("acked");
            log0.setResponseStatus(immediateResult.getHttpStatus());
            log0.setResponseBody(immediateResult.getResponseBody());
            log0.setResponseReceivedAt(OffsetDateTime.now());
        } else if (immediateResult != null) {
            log0.setStatus("failed");
            log0.setResponseStatus(immediateResult.getHttpStatus());
            log0.setResponseBody(immediateResult.getResponseBody());
            log0.setResponseReceivedAt(OffsetDateTime.now());
            log0.setLastError(immediateResult.getErrorMessage());
            log0.setNextRetryAt(retryPolicy.computeNextRetryAt(0));
        } else {
            log0.setStatus("queued");
        }
        pushLogMapper.insertWithJson(log0);
        return log0;
    }

    /** scheduled worker：每 30s 扫描 */
    @Scheduled(fixedDelayString = "${chocwell.his.worker-fixed-delay-ms:30000}")
    public void retryWorker() {
        try {
            scanAndRetry(50);
        } catch (Exception e) {
            log.error("[push-worker] error", e);
        }
    }

    /** 单次扫描，提供给定时器 / 手动触发使用 */
    public int scanAndRetry(int batchSize) {
        List<ConnectorPushLog> rows = pushLogMapper.selectRetryBatch(
                OffsetDateTime.now(), retryPolicy.getMaxRetries(), batchSize);
        if (rows.isEmpty()) return 0;
        int processed = 0;
        for (ConnectorPushLog r : rows) {
            try {
                retryOne(r);
                processed++;
            } catch (Exception e) {
                log.warn("[push-worker] retry failed id={} err={}", r.getId(), e.getMessage());
            }
        }
        return processed;
    }

    /** 单条重试。public 便于手动 controller 调用 */
    @Transactional
    public void retryOne(ConnectorPushLog log0) {
        HisPushResult result = invokeAdapter(log0);
        log0.setRequestSentAt(OffsetDateTime.now());
        if (result.isSuccess()) {
            log0.setStatus("acked");
            log0.setResponseStatus(result.getHttpStatus());
            log0.setResponseBody(result.getResponseBody());
            log0.setResponseReceivedAt(OffsetDateTime.now());
            log0.setLastError(null);
            pushLogMapper.updateById(log0);
            // 同步把业务表 status 改为 acked
            syncBusinessStatus(log0.getResourceType(), log0.getResourceId(), "acked", null, result.getHisRefNo());
            return;
        }
        int newCount = (log0.getRetryCount() == null ? 0 : log0.getRetryCount()) + 1;
        log0.setRetryCount(newCount);
        log0.setLastError(result.getErrorMessage());
        log0.setResponseStatus(result.getHttpStatus());
        if (retryPolicy.shouldGoDead(newCount)) {
            log0.setStatus("dead");
            log0.setNextRetryAt(null);
            pushLogMapper.updateById(log0);
            syncBusinessStatus(log0.getResourceType(), log0.getResourceId(), "dead", result.getErrorMessage(), null);
            raiseDeadAlert(log0);
        } else {
            log0.setStatus("retrying");
            log0.setNextRetryAt(retryPolicy.computeNextRetryAt(newCount));
            pushLogMapper.updateById(log0);
            syncBusinessStatus(log0.getResourceType(), log0.getResourceId(), "failed", result.getErrorMessage(), null);
        }
    }

    /** 标记某条 push log 为 dead（管理员 / 紧急停止） */
    @Transactional
    public void markDead(Long pushLogId, String reason) {
        ConnectorPushLog log0 = pushLogMapper.selectById(pushLogId);
        if (log0 == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        log0.setStatus("dead");
        log0.setLastError(reason);
        log0.setNextRetryAt(null);
        pushLogMapper.updateById(log0);
        syncBusinessStatus(log0.getResourceType(), log0.getResourceId(), "dead", reason, null);
        raiseDeadAlert(log0);
    }

    /** 手动重试（不论 retry_count）。 */
    @Transactional
    public ConnectorPushLog manualRetry(Long pushLogId) {
        ConnectorPushLog log0 = pushLogMapper.selectById(pushLogId);
        if (log0 == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        // 强制激活
        if ("dead".equals(log0.getStatus())) {
            log0.setRetryCount(0);
            log0.setStatus("retrying");
        }
        retryOne(log0);
        return pushLogMapper.selectById(pushLogId);
    }

    private HisPushResult invokeAdapter(ConnectorPushLog log0) {
        try {
            String type = log0.getResourceType();
            if ("billing_charge".equals(type)) {
                BillingCharge bc = billingMapper.selectById(log0.getResourceId());
                if (bc == null) return HisPushResult.fail(404, "billing not found");
                return hisConnector.pushBillingCharge(bc);
            } else if ("progress_note".equals(type)) {
                ProgressNoteWriteback pn = noteMapper.selectById(log0.getResourceId());
                if (pn == null) return HisPushResult.fail(404, "note not found");
                return hisConnector.pushProgressNote(pn);
            } else if ("inpatient_review_advice".equals(type)) {
                return hisConnector.pushInpatientReviewAdvice(log0.getResourceId(), log0.getRequestPayload());
            } else {
                return HisPushResult.fail(200, "unsupported resourceType=" + type);
            }
        } catch (Exception e) {
            return HisPushResult.fail(500, e.getMessage());
        }
    }

    @Transactional
    protected void syncBusinessStatus(String resourceType, Long resourceId, String status, String err, String refNo) {
        if (resourceId == null) return;
        if ("billing_charge".equals(resourceType)) {
            BillingCharge bc = billingMapper.selectById(resourceId);
            if (bc != null) {
                bc.setHisWritebackStatus(status);
                bc.setHisWritebackError(err);
                if (refNo != null) bc.setHisChargeNo(refNo);
                if ("acked".equals(status)) bc.setHisWritebackAt(OffsetDateTime.now());
                billingMapper.updateById(bc);
            }
        } else if ("progress_note".equals(resourceType)) {
            ProgressNoteWriteback pn = noteMapper.selectById(resourceId);
            if (pn != null) {
                pn.setHisWritebackStatus(status);
                pn.setHisWritebackError(err);
                if (refNo != null) pn.setHisDocId(refNo);
                if ("acked".equals(status)) pn.setHisWritebackAt(OffsetDateTime.now());
                noteMapper.updateById(pn);
            }
        }
    }

    private void raiseDeadAlert(ConnectorPushLog log0) {
        try {
            SysAlert a = new SysAlert();
            a.setAlertName("his_push_dead");
            a.setSource("connector");
            a.setLevel("critical");
            a.setComponent("connector_push_log");
            a.setMessage("HIS 推送进入死信：" + log0.getResourceType() + "#" + log0.getResourceId()
                    + "，原因：" + (log0.getLastError() == null ? "unknown" : log0.getLastError()));
            a.setLabelsJson("{\"resourceType\":\"" + log0.getResourceType()
                    + "\",\"resourceId\":\"" + log0.getResourceId() + "\"}");
            a.setFiredAt(OffsetDateTime.now());
            a.setStatus("active");
            a.setNotifyCount(0);
            a.setOrgId(1L);
            alertMapper.insert(a);
        } catch (Exception e) {
            log.warn("[push-worker] raise alert failed", e);
        }
        // 通知 admin（recipient_id 留空时，由 MessageService 处理；这里以 0 表示系统）
        try {
            MessageService.SendMessageRequest req = MessageService.SendMessageRequest.of(
                    "alert", 1L,
                    "HIS 推送死信：" + log0.getResourceType() + "#" + log0.getResourceId(),
                    log0.getLastError());
            req.priority = "high";
            messageService.send(req);
        } catch (Exception ignore) {
            // 消息发送失败不阻塞主流程
        }
    }

    // ──────────────── 查询 / 统计 ────────────────

    public PageResult<Map<String, Object>> page(long page, long size, String status, String resourceType) {
        QueryWrapper<ConnectorPushLog> q = new QueryWrapper<>();
        if (status != null && !status.isBlank()) q.eq("status", status);
        if (resourceType != null && !resourceType.isBlank()) q.eq("resource_type", resourceType);
        q.orderByDesc("created_at");
        Page<ConnectorPushLog> p = new Page<>(page, Math.min(200, size));
        Page<ConnectorPushLog> r = pushLogMapper.selectPage(p, q);
        List<Map<String, Object>> items = r.getRecords().stream().map(this::toView).collect(Collectors.toList());
        return PageResult.of(items, r.getTotal(), r.getCurrent(), r.getSize());
    }

    public Map<String, Object> detail(Long id) {
        ConnectorPushLog log0 = pushLogMapper.selectById(id);
        if (log0 == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        return toView(log0);
    }

    public List<Map<String, Object>> failTop(int limit) {
        return pushLogMapper.selectFailTop(Math.max(1, Math.min(50, limit)));
    }

    private Map<String, Object> toView(ConnectorPushLog l) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", String.valueOf(l.getId()));
        m.put("ts", l.getCreatedAt());
        m.put("resourceType", l.getResourceType());
        m.put("resourceId", String.valueOf(l.getResourceId()));
        m.put("targetEndpoint", l.getEndpointPath());
        m.put("targetSystem", "HIS");
        m.put("status", mapStatusToHisPushStatus(l.getStatus()));
        m.put("retryCount", l.getRetryCount() == null ? 0 : l.getRetryCount());
        m.put("nextRetryAt", l.getNextRetryAt());
        m.put("errorMessage", l.getLastError());
        m.put("durationMs", l.getDurationMs());
        m.put("method", l.getRequestMethod());
        m.put("responseStatus", l.getResponseStatus());
        m.put("responseBody", l.getResponseBody());
        m.put("requestBody", l.getRequestPayload());
        return m;
    }

    public static String mapStatusToHisPushStatus(String dbStatus) {
        // 业务层枚举：pending / sent / acked / failed / dead
        if (dbStatus == null) return "pending";
        return switch (dbStatus) {
            case "queued", "sending" -> "pending";
            case "sent" -> "sent";
            case "acked" -> "acked";
            case "retrying", "failed" -> "failed";
            case "dead" -> "dead";
            default -> "pending";
        };
    }
}
