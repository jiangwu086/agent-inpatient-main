package cn.chocwell.inpatient.his.service;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.web.CurrentUserHolder;
import cn.chocwell.inpatient.his.adapter.HisPushResult;
import cn.chocwell.inpatient.his.adapter.IHisConnector;
import cn.chocwell.inpatient.his.adapter.ISsoConnector;
import cn.chocwell.inpatient.his.adapter.PharmacistDecision;
import cn.chocwell.inpatient.his.adapter.SsoVerifyResult;
import cn.chocwell.inpatient.his.entity.PrescriptionSignoff;
import cn.chocwell.inpatient.his.mapper.PrescriptionSignoffMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Lazy;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Signoff 状态机驱动 + 三方签字编排。
 */
@Service
public class SignoffService {
    private static final Logger log = LoggerFactory.getLogger(SignoffService.class);

    private final PrescriptionSignoffMapper signoffMapper;
    private final IHisConnector hisConnector;
    private final ISsoConnector ssoConnector;
    private final SsoSignService ssoSignService;
    private final BillingService billingService;
    private final ProgressNoteWritebackService writebackService;

    public SignoffService(PrescriptionSignoffMapper signoffMapper,
                          IHisConnector hisConnector,
                          ISsoConnector ssoConnector,
                          SsoSignService ssoSignService,
                          @Lazy BillingService billingService,
                          @Lazy ProgressNoteWritebackService writebackService) {
        this.signoffMapper = signoffMapper;
        this.hisConnector = hisConnector;
        this.ssoConnector = ssoConnector;
        this.ssoSignService = ssoSignService;
        this.billingService = billingService;
        this.writebackService = writebackService;
    }

    /** 步骤 1：AI 标红，写入 signoff */
    @Transactional
    public PrescriptionSignoff flagByAi(Long reviewId, Long aiAgentId, String aiAgentVersion,
                                        String aiFindingJson, Long patientId, Long encounterId,
                                        Long deptId, Long medicationRequestId) {
        // 幂等：同 reviewId 已有 → 直接返回
        PrescriptionSignoff existing = findByReviewId(reviewId);
        if (existing != null) return existing;

        PrescriptionSignoff so = new PrescriptionSignoff();
        so.setPrescriptionReviewId(reviewId);
        so.setAiFlaggedAt(OffsetDateTime.now());
        so.setAiAgentId(aiAgentId);
        so.setAiAgentVersion(aiAgentVersion);
        so.setAiFindingJson(aiFindingJson);
        so.setAiSignHash(ssoSignService.sign(null, aiFindingJson == null ? "" : aiFindingJson));
        so.setStatus(SignoffStateMachine.AI_FLAGGED);
        so.setStatusUpdatedAt(OffsetDateTime.now());
        so.setPatientId(patientId);
        so.setEncounterId(encounterId);
        so.setDeptId(deptId);
        so.setMedicationRequestId(medicationRequestId);
        so.setOrgId(1L);
        signoffMapper.insertWithJson(so);
        return so;
    }

    /** 步骤 2：药师签字决策（reviewId） */
    @Transactional
    public PrescriptionSignoff pharmacistDecide(Long reviewId, String ssoTicket,
                                                String decision, String comment) {
        if (reviewId == null) throw new BusinessException(ErrorCode.VALIDATION, "reviewId 不能为空");
        if (decision == null || !(decision.equals("accept") || decision.equals("amend") || decision.equals("reject"))) {
            throw new BusinessException(ErrorCode.VALIDATION, "decision 必须为 accept / amend / reject");
        }
        // 验 SSO 票据
        SsoVerifyResult sso = ssoConnector.verifyTicket(ssoTicket);
        if (!sso.isValid()) {
            throw new BusinessException(ErrorCode.IAM_SSO_INVALID, "SSO 票据无效");
        }

        PrescriptionSignoff so = findByReviewId(reviewId);
        if (so == null) throw new BusinessException(ErrorCode.NOT_FOUND, "signoff 不存在，请先 AI 标红");

        SignoffStateMachine.requireTransition(so.getStatus(), SignoffStateMachine.PHARM_DECIDED);

        OffsetDateTime now = OffsetDateTime.now();
        so.setPharmacistDecidedAt(now);
        so.setPharmacistId(sso.getUserId());
        so.setPharmacistName(sso.getDisplayName());
        so.setPharmacistDecision(decision);
        so.setPharmacistComment(comment);
        so.setPharmacistSsoTicketEnc(ssoSignService.encryptTicket(ssoTicket));
        String hash = ssoSignService.sign(ssoTicket, decision + "|" + (comment == null ? "" : comment));
        so.setPharmacistSignHash(hash);
        so.setStatus(SignoffStateMachine.PHARM_DECIDED);
        so.setStatusUpdatedAt(now);
        signoffMapper.updateById(so);

        // 推 HIS：决策回写给医生
        PharmacistDecision d = new PharmacistDecision();
        d.setDecision(decision);
        d.setComment(comment);
        d.setPharmacistId(sso.getUserId());
        d.setPharmacistName(sso.getDisplayName());
        try {
            HisPushResult res = hisConnector.pushPrescriptionDecision(so.getId(), d);
            if (!res.isSuccess()) {
                log.warn("[signoff] pushPrescriptionDecision 失败 signoff={} err={}", so.getId(), res.getErrorMessage());
            }
        } catch (Exception e) {
            log.warn("[signoff] pushPrescriptionDecision 异常", e);
        }

        // 如果是 reject，闭环不收费
        if ("reject".equals(decision)) {
            return closeNoCharge(so.getId(), "药师驳回：" + (comment == null ? "" : comment));
        }
        return so;
    }

    /** 步骤 3：医生回复（HIS callback） */
    @Transactional
    public PrescriptionSignoff onPhysicianReply(Long reviewId, String ssoTicket,
                                                String response, String reason) {
        if (response == null || !(response.equals("accept") || response.equals("disagree"))) {
            throw new BusinessException(ErrorCode.VALIDATION, "response 必须为 accept / disagree");
        }
        SsoVerifyResult sso = ssoConnector.verifyTicket(ssoTicket);
        if (!sso.isValid()) {
            throw new BusinessException(ErrorCode.IAM_SSO_INVALID);
        }
        PrescriptionSignoff so = findByReviewId(reviewId);
        if (so == null) throw new BusinessException(ErrorCode.NOT_FOUND);

        SignoffStateMachine.requireTransition(so.getStatus(), SignoffStateMachine.PHYS_REPLIED);

        OffsetDateTime now = OffsetDateTime.now();
        so.setPhysicianRepliedAt(now);
        so.setPhysicianId(sso.getUserId());
        so.setPhysicianName(sso.getDisplayName());
        so.setPhysicianResponse(response);
        so.setPhysicianReason(reason);
        so.setPhysicianSsoTicketEnc(ssoSignService.encryptTicket(ssoTicket));
        so.setPhysicianSignHash(ssoSignService.sign(ssoTicket, response + "|" + (reason == null ? "" : reason)));
        so.setStatus(SignoffStateMachine.PHYS_REPLIED);
        so.setStatusUpdatedAt(now);
        signoffMapper.updateById(so);

        if ("disagree".equals(response)) {
            return closeNoCharge(so.getId(), "医生不同意：" + (reason == null ? "" : reason));
        }
        // 三方齐 → 触发收费 + 病程
        return tryCompleteSignoff(so.getId());
    }

    /**
     * 步骤 4：三方齐 + accept → signoff_complete → billing → writeback。
     */
    @Transactional
    public PrescriptionSignoff tryCompleteSignoff(Long signoffId) {
        PrescriptionSignoff so = signoffMapper.selectById(signoffId);
        if (so == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        if (!SignoffStateMachine.PHYS_REPLIED.equals(so.getStatus())) {
            return so; // 非预期状态，直接返回
        }
        if (!"accept".equals(so.getPhysicianResponse())) {
            return closeNoCharge(signoffId, "医生不同意");
        }
        if ("reject".equals(so.getPharmacistDecision())) {
            return closeNoCharge(signoffId, "药师驳回");
        }
        // signoff_complete
        SignoffStateMachine.requireTransition(so.getStatus(), SignoffStateMachine.SIGNOFF_COMPLETE);
        so.setStatus(SignoffStateMachine.SIGNOFF_COMPLETE);
        so.setStatusUpdatedAt(OffsetDateTime.now());
        signoffMapper.updateById(so);

        // 触发收费（内部会把状态推到 billing_charged）
        // admittedDate 留 null：在 BillingService 中按当月 1 号兜底
        billingService.charge(signoffId, null);
        // 触发病程回写
        writebackService.writebackFromSignoff(signoffId);
        return signoffMapper.selectById(signoffId);
    }

    /** 关闭（超时 / 驳回 / 不同意） */
    @Transactional
    public PrescriptionSignoff closeNoCharge(Long signoffId, String reason) {
        PrescriptionSignoff so = signoffMapper.selectById(signoffId);
        if (so == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        if (SignoffStateMachine.CLOSED_NO_CHARGE.equals(so.getStatus())) {
            return so;
        }
        SignoffStateMachine.requireTransition(so.getStatus(), SignoffStateMachine.CLOSED_NO_CHARGE);
        so.setStatus(SignoffStateMachine.CLOSED_NO_CHARGE);
        so.setStatusUpdatedAt(OffsetDateTime.now());
        so.setPhysicianReason((so.getPhysicianReason() == null ? "" : so.getPhysicianReason() + " | ") + reason);
        signoffMapper.updateById(so);
        return so;
    }

    public PrescriptionSignoff findByReviewId(Long reviewId) {
        QueryWrapper<PrescriptionSignoff> q = new QueryWrapper<PrescriptionSignoff>()
                .eq("prescription_review_id", reviewId);
        return signoffMapper.selectOne(q);
    }

    public PageResult<Map<String, Object>> page(long page, long size, String status, Long deptId) {
        QueryWrapper<PrescriptionSignoff> q = new QueryWrapper<>();
        if (status != null && !status.isBlank()) q.eq("status", status);
        if (deptId != null) q.eq("dept_id", deptId);
        q.orderByDesc("created_at");
        Page<PrescriptionSignoff> p = new Page<>(page, Math.min(200, size));
        Page<PrescriptionSignoff> r = signoffMapper.selectPage(p, q);
        List<Map<String, Object>> items = r.getRecords().stream().map(this::toView).collect(Collectors.toList());
        return PageResult.of(items, r.getTotal(), r.getCurrent(), r.getSize());
    }

    public PageResult<Map<String, Object>> pendingPharmacist(long page, long size) {
        return page(page, size, SignoffStateMachine.AI_FLAGGED, null);
    }

    public PageResult<Map<String, Object>> pendingPhysician(long page, long size) {
        return page(page, size, SignoffStateMachine.PHARM_DECIDED, null);
    }

    public Map<String, Object> detail(Long id) {
        Map<String, Object> detail = detailOrNull(id);
        if (detail == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        return detail;
    }

    public Map<String, Object> detailOrNull(Long id) {
        PrescriptionSignoff so = signoffMapper.selectById(id);
        if (so == null) {
            // 兼容前端用 prescription_review_id 查 signoff（接口契约见 frontend his.ts:24）
            so = signoffMapper.selectOne(new com.baomidou.mybatisplus.core.conditions.query.QueryWrapper<PrescriptionSignoff>()
                .eq("prescription_review_id", id));
        }
        return so == null ? null : toView(so);
    }

    private Map<String, Object> toView(PrescriptionSignoff s) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", s.getId());
        m.put("prescriptionReviewId", s.getPrescriptionReviewId());
        m.put("status", s.getStatus());
        m.put("aiFlaggedAt", s.getAiFlaggedAt());
        m.put("aiAgentVersion", s.getAiAgentVersion());
        m.put("aiSignHash", s.getAiSignHash());
        m.put("pharmacistDecidedAt", s.getPharmacistDecidedAt());
        m.put("pharmacistName", s.getPharmacistName());
        m.put("pharmacistDecision", s.getPharmacistDecision());
        m.put("pharmacistComment", s.getPharmacistComment());
        m.put("pharmacistSignHash", s.getPharmacistSignHash());
        m.put("physicianRepliedAt", s.getPhysicianRepliedAt());
        m.put("physicianName", s.getPhysicianName());
        m.put("physicianResponse", s.getPhysicianResponse());
        m.put("physicianReason", s.getPhysicianReason());
        m.put("physicianSignHash", s.getPhysicianSignHash());
        m.put("billingChargeId", s.getBillingChargeId());
        m.put("writebackProgressNoteId", s.getWritebackProgressNoteId());
        m.put("encounterId", s.getEncounterId());
        m.put("patientId", s.getPatientId());
        m.put("deptId", s.getDeptId());
        m.put("medicationRequestId", s.getMedicationRequestId());
        m.put("statusUpdatedAt", s.getStatusUpdatedAt());
        return m;
    }

    /** 兼容当前 user 缺省的内部使用 */
    @SuppressWarnings("unused")
    private String currentUserName() {
        var cu = CurrentUserHolder.get();
        return cu == null ? "系统" : cu.getDisplayName();
    }
}
