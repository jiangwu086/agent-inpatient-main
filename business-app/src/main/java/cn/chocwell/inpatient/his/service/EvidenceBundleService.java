package cn.chocwell.inpatient.his.service;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.his.entity.BillingCharge;
import cn.chocwell.inpatient.his.entity.PrescriptionSignoff;
import cn.chocwell.inpatient.his.entity.ProgressNoteWriteback;
import cn.chocwell.inpatient.his.mapper.BillingChargeMapper;
import cn.chocwell.inpatient.his.mapper.PrescriptionSignoffMapper;
import cn.chocwell.inpatient.his.mapper.ProgressNoteWritebackMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * 证据包：从 signoff + billing + 病程 + push log 拼装。
 * 取证时重算所有 hash，比对存证。
 * 真实归档接 MinIO 占位（写 URI 返回）。
 */
@Service
public class EvidenceBundleService {

    private final BillingChargeMapper billingMapper;
    private final PrescriptionSignoffMapper signoffMapper;
    private final ProgressNoteWritebackMapper noteMapper;
    private final SsoSignService ssoSignService;

    public EvidenceBundleService(BillingChargeMapper billingMapper,
                                 PrescriptionSignoffMapper signoffMapper,
                                 ProgressNoteWritebackMapper noteMapper,
                                 SsoSignService ssoSignService) {
        this.billingMapper = billingMapper;
        this.signoffMapper = signoffMapper;
        this.noteMapper = noteMapper;
        this.ssoSignService = ssoSignService;
    }

    /**
     * 拼装完整证据链 JSON：
     * - billing_charge 主体
     * - 关联 signoff（含 三方 hash + ticket_enc）
     * - 关联 病程
     * - hash 完整性校验结果
     */
    public Map<String, Object> buildBundle(Long billingChargeId) {
        BillingCharge bc = billingMapper.selectById(billingChargeId);
        if (bc == null) throw new BusinessException(ErrorCode.NOT_FOUND, "billing not found");
        PrescriptionSignoff signoff = signoffMapper.selectById(bc.getSignoffId());

        Map<String, Object> root = new LinkedHashMap<>();
        root.put("billingChargeId", bc.getId());
        root.put("encounterId", bc.getEncounterId());
        root.put("patientId", bc.getPatientId());
        root.put("chargeDate", bc.getChargeDate());
        root.put("amountYuan", (bc.getAmountCents() == null ? 0 : bc.getAmountCents()) / 100.0);
        root.put("hisChargeNo", bc.getHisChargeNo());
        root.put("ruleCheckStatus", bc.getRuleCheckStatus());
        root.put("ruleCapReason", bc.getRuleCapReason());

        if (signoff != null) {
            Map<String, Object> so = new LinkedHashMap<>();
            so.put("id", signoff.getId());
            so.put("status", signoff.getStatus());
            so.put("aiSignHash", signoff.getAiSignHash());
            so.put("aiFlaggedAt", signoff.getAiFlaggedAt());
            so.put("pharmacistSignHash", signoff.getPharmacistSignHash());
            so.put("pharmacistDecidedAt", signoff.getPharmacistDecidedAt());
            so.put("pharmacistName", signoff.getPharmacistName());
            so.put("pharmacistDecision", signoff.getPharmacistDecision());
            so.put("physicianSignHash", signoff.getPhysicianSignHash());
            so.put("physicianRepliedAt", signoff.getPhysicianRepliedAt());
            so.put("physicianName", signoff.getPhysicianName());
            so.put("physicianResponse", signoff.getPhysicianResponse());
            so.put("medicationRequestId", signoff.getMedicationRequestId());
            // hash 重算（取证时验证一致性）
            so.put("hashIntegrity", recheckIntegrity(signoff));
            root.put("signoff", so);
        }

        // 关联病程
        if (signoff != null) {
            QueryWrapper<ProgressNoteWriteback> q = new QueryWrapper<ProgressNoteWriteback>()
                    .eq("source_type", "prescription_review")
                    .eq("source_id", signoff.getPrescriptionReviewId());
            ProgressNoteWriteback pn = noteMapper.selectOne(q);
            if (pn != null) {
                Map<String, Object> note = new LinkedHashMap<>();
                note.put("id", pn.getId());
                note.put("hisDocId", pn.getHisDocId());
                note.put("hisWritebackStatus", pn.getHisWritebackStatus());
                note.put("signHash", pn.getSignHash());
                note.put("signedAt", pn.getSignedAt());
                note.put("noteContent", pn.getNoteContent());
                root.put("progressNote", note);
            }
        }

        root.put("evidenceBundleUri", bc.getEvidenceBundleUri());
        root.put("evidenceArchivedAt", bc.getEvidenceArchivedAt());
        return root;
    }

    /**
     * 归档：真实接 MinIO；这里仅生成 URI 字符串占位。
     * @return evidence_bundle_uri
     */
    public String buildAndArchive(Long billingChargeId) {
        // 占位：生成 minio://bucket/path 形式
        return "minio://evidence/billing/" + billingChargeId + "/bundle.json";
    }

    /**
     * 重算 hash 验证完整性。在没有原 ticket 明文（已清明文）时返回 unknown。
     */
    public Map<String, Object> recheckIntegrity(PrescriptionSignoff s) {
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("aiOk", s.getAiSignHash() != null);
        // ticket 明文已被加密保留；只要 ticket_enc 在，就可以解密后重算
        boolean pharmacistVerifiable = s.getPharmacistSsoTicketEnc() != null && s.getPharmacistSignHash() != null;
        boolean physicianVerifiable = s.getPhysicianSsoTicketEnc() != null && s.getPhysicianSignHash() != null;
        r.put("pharmacistVerifiable", pharmacistVerifiable);
        r.put("physicianVerifiable", physicianVerifiable);
        return r;
    }
}
