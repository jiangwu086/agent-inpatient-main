package cn.chocwell.inpatient.his.service;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.his.adapter.HisPushResult;
import cn.chocwell.inpatient.his.adapter.IHisConnector;
import cn.chocwell.inpatient.his.entity.BillingCharge;
import cn.chocwell.inpatient.his.entity.PrescriptionSignoff;
import cn.chocwell.inpatient.his.mapper.BillingChargeMapper;
import cn.chocwell.inpatient.his.mapper.PrescriptionSignoffMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * 15 元加收主服务：
 * - charge(signoffId) 由 SignoffService 在 signoff_complete 时调用
 * - retry / manual-resolve / evidence-bundle / stats
 * 核心规则：UNIQUE(encounter_id, charge_date, charge_type) DB 兜底幂等。
 */
@Service
public class BillingService {
    private static final Logger log = LoggerFactory.getLogger(BillingService.class);
    private static final long UNIT_PRICE_CENTS = 1500L;

    private final BillingChargeMapper billingMapper;
    private final PrescriptionSignoffMapper signoffMapper;
    private final IHisConnector hisConnector;
    private final ConnectorPushService pushService;
    private final EvidenceBundleService evidenceService;

    public BillingService(BillingChargeMapper billingMapper,
                          PrescriptionSignoffMapper signoffMapper,
                          IHisConnector hisConnector,
                          ConnectorPushService pushService,
                          EvidenceBundleService evidenceService) {
        this.billingMapper = billingMapper;
        this.signoffMapper = signoffMapper;
        this.hisConnector = hisConnector;
        this.pushService = pushService;
        this.evidenceService = evidenceService;
    }

    /**
     * 触发 15 元加收（业务事务）。
     * @param admittedDate 入院日，可为 null（按当天计）
     */
    @Transactional
    public BillingCharge charge(Long signoffId, LocalDate admittedDate) {
        PrescriptionSignoff signoff = signoffMapper.selectById(signoffId);
        if (signoff == null) throw new BusinessException(ErrorCode.NOT_FOUND, "signoff 不存在");
        if (signoff.getEncounterId() == null || signoff.getPatientId() == null) {
            throw new BusinessException(ErrorCode.VALIDATION, "signoff 缺少 encounterId / patientId");
        }

        LocalDate today = LocalDate.now();
        // 计算本月累计（按住院起算或 当月 1 号 取近的起点）
        LocalDate from = admittedDate == null ? today.withDayOfMonth(1) : admittedDate;
        Long accumulated = billingMapper.sumAccumulatedCents(signoff.getEncounterId(), from, today);
        if (accumulated == null) accumulated = 0L;

        BillingCapRule.Outcome outcome = BillingCapRule.evaluate(
                admittedDate, today, accumulated, UNIT_PRICE_CENTS);

        BillingCharge bc = new BillingCharge();
        bc.setEncounterId(signoff.getEncounterId());
        bc.setPatientId(signoff.getPatientId());
        bc.setChargeDate(today);
        bc.setChargeType("pharmacy_service_15");
        bc.setAmountCents(outcome.getAllowedCents());
        bc.setSignoffId(signoffId);
        bc.setMonthlyAccumulatedCents(accumulated + outcome.getAllowedCents());
        bc.setRuleCheckStatus(outcome.getStatus());
        bc.setRuleCapReason(outcome.getReason());
        bc.setHisWritebackStatus("pending");
        bc.setRetryCount(0);
        bc.setOrgId(1L);

        // UNIQUE 兜底：同一 encounter+date+type 重复返回已存在
        try {
            billingMapper.insert(bc);
        } catch (DuplicateKeyException dup) {
            BillingCharge existing = findExisting(signoff.getEncounterId(), today, "pharmacy_service_15");
            if (existing != null) {
                log.info("[billing] idempotent hit encounterId={} date={}", signoff.getEncounterId(), today);
                return existing;
            }
            throw dup;
        }

        // 链路回填到 signoff
        signoff.setBillingChargeId(bc.getId());
        signoff.setStatus("billing_charged");
        signoff.setStatusUpdatedAt(OffsetDateTime.now());
        signoffMapper.updateById(signoff);

        // 如果 allowed=0（waived），不发起 HIS 推送（无需收费）
        if (outcome.getAllowedCents() <= 0L) {
            bc.setHisWritebackStatus("acked");
            bc.setHisWritebackAt(OffsetDateTime.now());
            billingMapper.updateById(bc);
            return bc;
        }

        // 同步推 HIS + 写 push_log（在同一事务中入队）
        HisPushResult result = hisConnector.pushBillingCharge(bc);
        bc.setHisWritebackStatus(result.isSuccess() ? "acked" : "failed");
        bc.setHisWritebackError(result.isSuccess() ? null : result.getErrorMessage());
        if (result.isSuccess()) {
            bc.setHisChargeNo(result.getHisRefNo());
            bc.setHisWritebackAt(OffsetDateTime.now());
        }
        billingMapper.updateById(bc);

        pushService.enqueueAndPush("billing_charge", bc.getId(),
                "/billing/charge", buildPayload(bc), result);

        // 归档证据包占位
        try {
            String uri = evidenceService.buildAndArchive(bc.getId());
            if (uri != null) {
                bc.setEvidenceBundleUri(uri);
                bc.setEvidenceArchivedAt(OffsetDateTime.now());
                billingMapper.updateById(bc);
            }
        } catch (Exception e) {
            log.warn("[billing] evidence archive failed id={}", bc.getId(), e);
        }
        return bc;
    }

    /** 管理员手动重试 */
    @Transactional
    public BillingCharge retry(Long billingChargeId) {
        BillingCharge bc = billingMapper.selectById(billingChargeId);
        if (bc == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        if ("acked".equals(bc.getHisWritebackStatus())) {
            return bc;
        }
        HisPushResult result = hisConnector.pushBillingCharge(bc);
        bc.setHisWritebackStatus(result.isSuccess() ? "acked" : "failed");
        bc.setHisWritebackError(result.isSuccess() ? null : result.getErrorMessage());
        if (result.isSuccess()) {
            bc.setHisChargeNo(result.getHisRefNo());
            bc.setHisWritebackAt(OffsetDateTime.now());
        }
        bc.setRetryCount((bc.getRetryCount() == null ? 0 : bc.getRetryCount()) + 1);
        billingMapper.updateById(bc);
        pushService.enqueueAndPush("billing_charge", bc.getId(),
                "/billing/charge", buildPayload(bc), result);
        return bc;
    }

    /** 人工标记完成（在 HIS 端手工收的，不再走我们推送） */
    @Transactional
    public BillingCharge markManualResolved(Long billingChargeId, String reason) {
        BillingCharge bc = billingMapper.selectById(billingChargeId);
        if (bc == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        bc.setHisWritebackStatus("acked");
        bc.setHisWritebackError("manual_resolved:" + (reason == null ? "" : reason));
        bc.setHisWritebackAt(OffsetDateTime.now());
        billingMapper.updateById(bc);
        return bc;
    }

    public Map<String, Object> getEvidenceBundle(Long billingChargeId) {
        BillingCharge bc = billingMapper.selectById(billingChargeId);
        if (bc == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        return evidenceService.buildBundle(bc.getId());
    }

    /** 月度统计 */
    public Map<String, Object> stats(String yyyyMm) {
        LocalDate start;
        LocalDate end;
        if (yyyyMm == null || yyyyMm.isBlank()) {
            start = LocalDate.now().withDayOfMonth(1);
            end = start.plusMonths(1).minusDays(1);
        } else {
            String[] parts = yyyyMm.split("-");
            int y = Integer.parseInt(parts[0]);
            int m = Integer.parseInt(parts[1]);
            start = LocalDate.of(y, m, 1);
            end = start.plusMonths(1).minusDays(1);
        }
        QueryWrapper<BillingCharge> q = new QueryWrapper<BillingCharge>()
                .ge("charge_date", start).le("charge_date", end);
        List<BillingCharge> rows = billingMapper.selectList(q);
        long receivable = rows.stream().mapToLong(b -> b.getAmountCents() == null ? 0 : b.getAmountCents()).sum();
        long received = rows.stream().filter(b -> "acked".equals(b.getHisWritebackStatus()))
                .mapToLong(b -> b.getAmountCents()).sum();
        long failed = rows.stream().filter(b -> "failed".equals(b.getHisWritebackStatus()) || "dead".equals(b.getHisWritebackStatus())).count();
        long inflight = rows.stream().filter(b -> "pending".equals(b.getHisWritebackStatus()) || "sent".equals(b.getHisWritebackStatus())).count();

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("month", start.format(DateTimeFormatter.ofPattern("yyyy-MM")));
        m.put("receivable", receivable / 100.0);
        m.put("received", received / 100.0);
        m.put("failedCount", failed);
        m.put("inflightCount", inflight);
        m.put("totalCount", rows.size());
        m.put("ackedCount", rows.size() - failed - inflight);
        m.put("avgPerBedDay", rows.isEmpty() ? 0 : receivable / 100.0 / rows.size());
        m.put("evidenceArchived", rows.stream().filter(b -> b.getEvidenceArchivedAt() != null).count());
        return m;
    }

    public PageResult<Map<String, Object>> page(long page, long size, String date, String status, Long deptId, Long patientId) {
        QueryWrapper<BillingCharge> q = new QueryWrapper<>();
        if (date != null && !date.isBlank()) q.eq("charge_date", LocalDate.parse(date));
        if (status != null && !status.isBlank()) q.eq("his_writeback_status", status);
        if (patientId != null) q.eq("patient_id", patientId);
        q.orderByDesc("created_at");
        Page<BillingCharge> p = new Page<>(page, Math.min(200, size));
        Page<BillingCharge> r = billingMapper.selectPage(p, q);
        List<Map<String, Object>> items = r.getRecords().stream().map(this::toView).collect(Collectors.toList());
        return PageResult.of(items, r.getTotal(), r.getCurrent(), r.getSize());
    }

    public Map<String, Object> detail(Long id) {
        BillingCharge bc = billingMapper.selectById(id);
        if (bc == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        return toView(bc);
    }

    public List<Map<String, Object>> exportCsv(String yyyyMm) {
        LocalDate start;
        LocalDate end;
        if (yyyyMm == null || yyyyMm.isBlank()) {
            start = LocalDate.now().withDayOfMonth(1);
            end = start.plusMonths(1).minusDays(1);
        } else {
            String[] parts = yyyyMm.split("-");
            start = LocalDate.of(Integer.parseInt(parts[0]), Integer.parseInt(parts[1]), 1);
            end = start.plusMonths(1).minusDays(1);
        }
        QueryWrapper<BillingCharge> q = new QueryWrapper<BillingCharge>()
                .ge("charge_date", start).le("charge_date", end)
                .orderByAsc("charge_date");
        return billingMapper.selectList(q).stream().map(this::toView).collect(Collectors.toList());
    }

    private Map<String, Object> toView(BillingCharge b) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", "BC-" + b.getId());
        m.put("encounterId", String.valueOf(b.getEncounterId()));
        m.put("patientId", b.getPatientId());
        m.put("chargeDate", b.getChargeDate());
        m.put("amountYuan", (b.getAmountCents() == null ? 0 : b.getAmountCents()) / 100.0);
        m.put("monthlyAccumYuan", (b.getMonthlyAccumulatedCents() == null ? 0 : b.getMonthlyAccumulatedCents()) / 100.0);
        m.put("cappedReached", "exceeded".equals(b.getRuleCheckStatus()) || "waived".equals(b.getRuleCheckStatus()));
        m.put("hisOrderNo", b.getHisChargeNo());
        m.put("hisPushStatus", ConnectorPushService.mapStatusToHisPushStatus(b.getHisWritebackStatus()));
        m.put("hisPushedAt", b.getHisWritebackAt());
        m.put("hisAckedAt", b.getHisWritebackAt());
        m.put("retryCount", b.getRetryCount() == null ? 0 : b.getRetryCount());
        m.put("errorMessage", b.getHisWritebackError());
        m.put("createdAt", b.getCreatedAt());
        m.put("evidenceArchived", b.getEvidenceArchivedAt() != null);
        m.put("evidenceBundleUri", b.getEvidenceBundleUri());
        m.put("signoffId", b.getSignoffId());
        return m;
    }

    private BillingCharge findExisting(Long encounterId, LocalDate chargeDate, String chargeType) {
        QueryWrapper<BillingCharge> q = new QueryWrapper<BillingCharge>()
                .eq("encounter_id", encounterId)
                .eq("charge_date", chargeDate)
                .eq("charge_type", chargeType);
        return billingMapper.selectOne(q);
    }

    private String buildPayload(BillingCharge bc) {
        return "{\"encounterId\":\"" + bc.getEncounterId() + "\",\"chargeDate\":\"" + bc.getChargeDate()
                + "\",\"amountCents\":" + bc.getAmountCents() + ",\"chargeType\":\"" + bc.getChargeType() + "\"}";
    }
}
