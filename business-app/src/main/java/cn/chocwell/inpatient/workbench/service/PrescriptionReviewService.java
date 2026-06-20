package cn.chocwell.inpatient.workbench.service;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.web.CurrentUserHolder;
import cn.chocwell.inpatient.his.service.SignoffService;
import cn.chocwell.inpatient.workbench.dto.PrescriptionDecisionRequest;
import cn.chocwell.inpatient.workbench.dto.PrescriptionReviewDto;
import cn.chocwell.inpatient.workbench.entity.PrescriptionReview;
import cn.chocwell.inpatient.workbench.mapper.PrescriptionReviewMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.*;
import java.util.stream.Collectors;

/**
 * 审方服务：list / detail / approve / amend / reject / batch。
 * <p>注意：B2 实现只更新本地表 + 写 audit。
 * 真正的双向 HIS push（billing / writeback）留 B8 接入。
 */
@Service
public class PrescriptionReviewService {

    private static final Logger log = LoggerFactory.getLogger(PrescriptionReviewService.class);

    private final PrescriptionReviewMapper mapper;
    private final ObjectMapper json = new ObjectMapper();

    /** B8：可选依赖，避免 e2e 单元测试场景下注入失败 */
    @Autowired(required = false)
    private SignoffService signoffService;

    public PrescriptionReviewService(PrescriptionReviewMapper mapper) {
        this.mapper = mapper;
    }

    public PageResult<PrescriptionReviewDto> page(long page, long size, String status, String risk,
                                                  Long deptId, Long reviewerId,
                                                  OffsetDateTime from, OffsetDateTime to, String q) {
        Page<Map<String, Object>> p = new Page<>(page, Math.min(200, size));
        var res = mapper.selectReviewPage(p, status, risk, deptId, reviewerId, from, to, q);
        List<PrescriptionReviewDto> items = res.getRecords().stream()
                .map(this::rowToDto).collect(Collectors.toList());
        return PageResult.of(items, res.getTotal(), res.getCurrent(), res.getSize());
    }

    /**
     * 新建审方单（V23 起 medication_request_id 上有 partial UNIQUE 索引，
     * 同一医嘱不允许同时存在多条未删除审方）。
     * <p>本方法承担应用层 fast-fail：先查再写。DB 兜底唯一约束在并发下仍可拦截。
     */
    @Transactional
    public PrescriptionReview create(PrescriptionReview review) {
        if (review == null) throw new BusinessException(ErrorCode.VALIDATION, "审方单不能为空");
        if (review.getMedicationRequestId() == null) {
            throw new BusinessException(ErrorCode.VALIDATION, "medicationRequestId 不能为空");
        }
        ensureNoActiveReview(review.getMedicationRequestId());
        mapper.insert(review);
        return review;
    }

    /**
     * 兼容旧调用：save = insert（不更新已有）。
     */
    @Transactional
    public PrescriptionReview save(PrescriptionReview review) {
        return create(review);
    }

    /**
     * 同一医嘱不允许多条未删除审方。
     */
    private void ensureNoActiveReview(Long medicationRequestId) {
        QueryWrapper<PrescriptionReview> qw = new QueryWrapper<>();
        qw.eq("medication_request_id", medicationRequestId)
          .isNull("deleted_at");
        Long count = mapper.selectCount(qw);
        if (count != null && count > 0) {
            throw new BusinessException(ErrorCode.CONFLICT,
                    "该医嘱已有未删除审方记录：medication_request_id=" + medicationRequestId);
        }
    }

    public PrescriptionReviewDto detail(Long id) {
        Map<String, Object> row = mapper.selectReviewDetail(id);
        if (row == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        return rowToDto(row);
    }

    @Transactional
    public PrescriptionReviewDto approve(Long id, PrescriptionDecisionRequest req) {
        return decide(id, "approve", "approved", req);
    }

    @Transactional
    public PrescriptionReviewDto amend(Long id, PrescriptionDecisionRequest req) {
        return decide(id, "amend", "amendment_requested", req);
    }

    @Transactional
    public PrescriptionReviewDto reject(Long id, PrescriptionDecisionRequest req) {
        return decide(id, "reject", "rejected", req);
    }

    private PrescriptionReviewDto decide(Long id, String decision, String newStatus,
                                         PrescriptionDecisionRequest req) {
        PrescriptionReview r = mapper.selectById(id);
        if (r == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        if (!"pending".equals(r.getReviewStatus())) {
            throw new BusinessException(ErrorCode.FORBIDDEN, "审方单当前状态不可操作：" + r.getReviewStatus());
        }
        r.setDecision(decision);
        r.setReviewStatus(newStatus);
        r.setReviewerNote(req == null ? null : req.getNote());
        r.setNotifyPrescriber(req != null && Boolean.TRUE.equals(req.getNotifyPrescriber()));
        OffsetDateTime now = OffsetDateTime.now();
        r.setReviewedAt(now);
        r.setDecidedAt(now);
        var cu = CurrentUserHolder.get();
        if (cu != null) r.setReviewerId(cu.getId());
        mapper.updateById(r);

        // B8：触发三方签字流程 + HIS 推送 + 状态机
        if (signoffService != null && req != null && req.getSsoTicket() != null && !req.getSsoTicket().isBlank()) {
            try {
                // 若 signoff 不存在，先做 AI 标红（兜底）
                if (signoffService.findByReviewId(id) == null) {
                    signoffService.flagByAi(id, r.getAiAgentId(), r.getAiAgentVersion(),
                            r.getAiFindingsJson(), r.getPatientId(), r.getEncounterId(),
                            r.getDeptId(), r.getMedicationRequestId());
                }
                String mapped = mapPharmacistDecision(decision);
                signoffService.pharmacistDecide(id, req.getSsoTicket(), mapped, req.getNote());
            } catch (Exception e) {
                log.warn("[review] B8 signoff trigger failed reviewId={} err={}", id, e.getMessage());
            }
        }
        return detail(id);
    }

    /** workbench 决策 → signoff 决策枚举映射 */
    private static String mapPharmacistDecision(String d) {
        if (d == null) return null;
        return switch (d) {
            case "approve" -> "accept";
            case "amend"   -> "amend";
            case "reject"  -> "reject";
            default        -> d;
        };
    }

    @Transactional
    public Map<String, Object> batchDecide(String action, List<Long> ids, PrescriptionDecisionRequest req) {
        if (ids == null || ids.isEmpty()) throw new BusinessException(ErrorCode.VALIDATION);
        int ok = 0, fail = 0;
        List<Map<String, Object>> failures = new ArrayList<>();
        for (Long id : ids) {
            try {
                switch (action) {
                    case "approve" -> approve(id, req);
                    case "amend"   -> amend(id, req);
                    case "reject"  -> reject(id, req);
                    default        -> throw new BusinessException(ErrorCode.VALIDATION);
                }
                ok++;
            } catch (Exception e) {
                fail++;
                failures.add(Map.of("id", id, "reason", e.getMessage() == null ? "" : e.getMessage()));
            }
        }
        return Map.of("succeeded", ok, "failed", fail, "failures", failures);
    }

    private PrescriptionReviewDto rowToDto(Map<String, Object> row) {
        PrescriptionReviewDto d = new PrescriptionReviewDto();
        d.setId(asLong(row.get("id")));
        d.setPatientId(asLong(row.get("patientId")));
        d.setPatientName((String) row.get("patientName"));
        d.setPatientMrn((String) row.get("patientMrn"));
        d.setBedNo((String) row.get("bedNo"));
        d.setDeptName((String) row.get("deptName"));
        d.setDeptId(asLong(row.get("deptId")));
        d.setMedicationRequestId(asLong(row.get("medicationRequestId")));
        d.setMedicationStatus((String) row.get("medicationStatus"));
        d.setMedicationEndedAt(asTs(row.get("medicationEndedAt")));
        d.setMedicationDeletedAt(asTs(row.get("medicationDeletedAt")));
        d.setDrugName((String) row.get("drugName"));
        d.setDosageText(formatDosage(row));
        d.setPrescriberName((String) row.get("prescriberName"));
        d.setCreatedAt(asTs(row.get("createdAt")));
        d.setSubmittedAt(asTs(row.get("createdAt")));
        d.setAiRiskLevel((String) row.get("aiRiskLevel"));
        d.setAiFindings(parseFindings(row.get("aiFindingsJson")));
        d.setAiSuggestion((String) row.get("aiSuggestion"));
        d.setReviewStatus((String) row.get("reviewStatus"));
        d.setReviewerName((String) row.get("reviewerName"));
        d.setReviewerId(asLong(row.get("reviewerId")));
        d.setReviewedAt(asTs(row.get("reviewedAt")));
        d.setDecidedAt(asTs(row.get("decidedAt")));
        d.setReviewerNote((String) row.get("reviewerNote"));
        d.setDecision((String) row.get("decision"));
        d.setSlaDueAt(asTs(row.get("slaDueAt")));
        d.setAiAgentId(asLong(row.get("aiAgentId")));
        d.setAiAgentVersion((String) row.get("aiAgentVersion"));
        return d;
    }

    private String formatDosage(Map<String, Object> row) {
        Object dosage = row.get("dosage");
        String unit = (String) row.get("dosageUnit");
        String freq = (String) row.get("frequency");
        String route = (String) row.get("route");
        StringBuilder sb = new StringBuilder();
        if (dosage instanceof BigDecimal b) sb.append(b.stripTrailingZeros().toPlainString());
        else if (dosage != null) sb.append(dosage);
        if (unit != null) sb.append(unit);
        if (freq != null) sb.append(' ').append(freq);
        if (route != null) sb.append(' ').append(route);
        return sb.toString().trim();
    }

    private List<Map<String, Object>> parseFindings(Object raw) {
        if (raw == null) return Collections.emptyList();
        try {
            return json.readValue(raw.toString(), new TypeReference<List<Map<String, Object>>>() {});
        } catch (Exception e) {
            return Collections.emptyList();
        }
    }

    private static Long asLong(Object o) {
        if (o == null) return null;
        if (o instanceof Number n) return n.longValue();
        return Long.valueOf(o.toString());
    }

    private static OffsetDateTime asTs(Object o) {
        if (o instanceof OffsetDateTime t) return t;
        if (o instanceof java.sql.Timestamp t) return t.toInstant().atOffset(java.time.ZoneOffset.UTC);
        if (o instanceof java.time.Instant t) return t.atOffset(java.time.ZoneOffset.UTC);
        return null;
    }
}
