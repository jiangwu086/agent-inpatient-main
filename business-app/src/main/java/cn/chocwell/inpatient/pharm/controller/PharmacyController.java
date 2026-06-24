package cn.chocwell.inpatient.pharm.controller;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.util.IdGenerator;
import cn.chocwell.inpatient.common.web.CurrentUser;
import cn.chocwell.inpatient.common.web.CurrentUserArg;
import cn.chocwell.inpatient.iam.entity.User;
import cn.chocwell.inpatient.iam.mapper.UserMapper;
import cn.chocwell.inpatient.pharm.entity.*;
import cn.chocwell.inpatient.pharm.mapper.*;
import cn.chocwell.inpatient.pharm.service.EvidenceChainService;
import cn.chocwell.inpatient.pharm.service.ServiceFeeCrystallizer;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.*;

/**
 * 药师工作台 + 服务费 API。
 * 鉴权走标准 Bearer token（不在 whitelist）。
 */
@RestController
@RequestMapping("/api/v1/pharm")
@Tag(name = "Pharmacy · 药师工作台")
public class PharmacyController {

    private final AiRecommendationMapper recMapper;
    private final PharmacistReviewMapper reviewMapper;
    private final DoctorAdoptionMapper adoptionMapper;
    private final ServiceFeeRecordMapper feeMapper;
    private final EvidenceChainEntryMapper chainMapper;
    private final UserMapper userMapper;
    private final EvidenceChainService chain;
    private final IdGenerator idGen;
    private final ServiceFeeCrystallizer crystallizer;

    public PharmacyController(AiRecommendationMapper recMapper, PharmacistReviewMapper reviewMapper,
                              DoctorAdoptionMapper adoptionMapper, ServiceFeeRecordMapper feeMapper,
                              EvidenceChainEntryMapper chainMapper, UserMapper userMapper,
                              EvidenceChainService chain, IdGenerator idGen,
                              ServiceFeeCrystallizer crystallizer) {
        this.crystallizer = crystallizer;
        this.recMapper = recMapper;
        this.reviewMapper = reviewMapper;
        this.adoptionMapper = adoptionMapper;
        this.feeMapper = feeMapper;
        this.chainMapper = chainMapper;
        this.userMapper = userMapper;
        this.chain = chain;
        this.idGen = idGen;
    }

    @GetMapping("/recommendations")
    @Operation(summary = "AI 推荐列表（按状态过滤）")
    public Result<List<Map<String, Object>>> list(@RequestParam(required = false) String status) {
        QueryWrapper<AiRecommendation> qw = new QueryWrapper<AiRecommendation>().orderByDesc("generated_at");
        if (status != null && !status.isBlank()) qw.eq("status", status);
        List<AiRecommendation> recs = recMapper.selectList(qw);
        List<Map<String, Object>> out = new ArrayList<>(recs.size());
        for (AiRecommendation r : recs) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", r.getId());
            m.put("patientId", r.getPatientId());
            m.put("encounterId", r.getEncounterId());
            m.put("kind", r.getKind());
            m.put("candidatePayload", r.getCandidatePayload());
            m.put("aiModelVersion", r.getAiModelVersion());
            m.put("generatedAt", r.getGeneratedAt());
            m.put("status", r.getStatus());
            // 最近一条 review
            PharmacistReview rv = reviewMapper.selectOne(
                new QueryWrapper<PharmacistReview>().eq("recommendation_id", r.getId()).orderByDesc("signed_at").last("LIMIT 1"));
            if (rv != null) {
                User u = userMapper.selectById(rv.getReviewerUserId());
                Map<String, Object> rm = new LinkedHashMap<>();
                rm.put("id", rv.getId());
                rm.put("reviewerName", u == null ? null : u.getDisplayName());
                rm.put("action", rv.getAction());
                rm.put("rationale", rv.getRationale());
                rm.put("signedAt", rv.getSignedAt());
                m.put("review", rm);
            }
            out.add(m);
        }
        return Result.ok(out);
    }

    @GetMapping("/recommendations/{id}")
    @Operation(summary = "AI 推荐详情 + 完整证据链")
    public Result<Map<String, Object>> detail(@PathVariable Long id) {
        AiRecommendation r = recMapper.selectById(id);
        if (r == null) return Result.ok(Map.of());
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("recommendation", r);
        m.put("reviews", reviewMapper.selectList(
            new QueryWrapper<PharmacistReview>().eq("recommendation_id", id).orderByAsc("signed_at")));
        m.put("adoption", adoptionMapper.selectOne(
            new QueryWrapper<DoctorAdoption>().eq("recommendation_id", id).orderByDesc("adopted_at").last("LIMIT 1")));
        m.put("chain", chainMapper.selectList(
            new QueryWrapper<EvidenceChainEntry>().eq("recommendation_id", id).orderByAsc("at")));
        // 校验链完整性
        boolean chainOk = true; String chainErr = null;
        try { chain.verify(id); } catch (Exception e) { chainOk = false; chainErr = e.getMessage(); }
        m.put("chainOk", chainOk);
        m.put("chainErr", chainErr);
        return Result.ok(m);
    }

    @PostMapping("/recommendations/{id}/review")
    @Operation(summary = "药师审核：confirm / modify / reject")
    @AuditLog(action = "pharm_review", module = "pharm", category = "review", risk = "medium")
    public Result<Map<String, Object>> review(@PathVariable Long id, @RequestBody Map<String, Object> body,
                                              @CurrentUserArg CurrentUser u) {
        AiRecommendation r = recMapper.selectById(id);
        if (r == null) throw new BusinessException(ErrorCode.NOT_FOUND, "推荐不存在: " + id);
        String action = (String) body.get("action");
        if (action == null || !List.of("confirm","modify","reject").contains(action)) {
            throw new BusinessException(ErrorCode.BUSINESS, "action 必须是 confirm/modify/reject");
        }
        String rationale = (String) body.getOrDefault("rationale", "");
        Object modifiedPayload = body.get("modifiedPayload");

        PharmacistReview rv = new PharmacistReview();
        rv.setId(idGen.nextId());
        rv.setRecommendationId(id);
        rv.setReviewerUserId(u.getId());
        rv.setReviewerTitle(u.getDisplayName());
        rv.setAction(action);
        rv.setRationale(rationale);
        rv.setSignedAt(OffsetDateTime.now());
        if (modifiedPayload != null) rv.setModifiedPayload(modifiedPayload.toString());
        rv.setSignatureHash(EvidenceChainService.sha256(u.getId() + "|" + id + "|" + action + "|" + rv.getSignedAt()));
        reviewMapper.insert(rv);

        // 更新 rec status
        switch (action) {
            case "confirm", "modify" -> r.setStatus("confirmed");
            case "reject" -> r.setStatus("rejected");
        }
        recMapper.updateById(r);

        // 链上加 entry
        Map<String, Object> p = new LinkedHashMap<>();
        p.put("reviewId", rv.getId());
        p.put("pharmacistId", u.getId());
        p.put("action", action);
        String headHash = chain.append(id, action.equals("reject") ? "pharm_rejected" : "pharm_confirmed",
                "pharmacist", u.getId(), null, null, p);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("reviewId", rv.getId());
        out.put("evidenceChainHead", headHash);
        return Result.ok(out);
    }

    @PostMapping("/service-fee/_crystallize-now")
    @Operation(summary = "演示用：手动触发 T+24h 兑现校验 cron 一次")
    @AuditLog(action = "pharm_fee_crystallize", module = "pharm", category = "fee", risk = "high")
    public Result<Map<String, Object>> crystallizeNow(@RequestParam(defaultValue = "false") boolean applyT24) {
        int n = crystallizer.crystallize(applyT24);
        return Result.ok(Map.of("crystallized", n));
    }

    /** Dev 用：重建演示用 AI 推荐（rec 99001001）+ 药师审核 + 证据链（用真 Java service 写，链可校验） */
    @PostMapping("/_dev-seed-rec")
    @Operation(summary = "DEV: 重新种 1 条演示用 rec + 药师审核 + 链（链由 Java 写，保证可 verify）")
    @Transactional
    public Result<Map<String, Object>> devSeedRec() {
        // 清旧（先删引用方：service_fee_record 外键指向 doctor_adoption，否则删 adoption 触发 FK 冲突）
        chainMapper.delete(new QueryWrapper<EvidenceChainEntry>().eq("recommendation_id", 99001001L));
        feeMapper.delete(new QueryWrapper<ServiceFeeRecord>().eq("recommendation_id", 99001001L));
        adoptionMapper.delete(new QueryWrapper<DoctorAdoption>().eq("recommendation_id", 99001001L));
        reviewMapper.delete(new QueryWrapper<PharmacistReview>().eq("recommendation_id", 99001001L));
        recMapper.deleteById(99001001L);

        // 1) 写 rec
        AiRecommendation r = new AiRecommendation();
        r.setId(99001001L); r.setOrgId(1L); r.setPatientId(1001L); r.setEncounterId(10010001L);
        r.setKind("抗菌选择");
        r.setCandidatePayload("{\"summary\":\"建议把头孢曲松换为头孢哌酮舒巴坦\",\"drug\":\"注射用头孢哌酮舒巴坦钠\",\"spec\":\"3g\",\"dose\":\"3\",\"unit\":\"g\",\"route\":\"静脉滴注\",\"frequency\":\"q12h\",\"reason\":\"患者青霉素过敏（皮试+）；本院近 1 月 ICU CRE 检出率 18%，头孢曲松覆盖不足\",\"kbRefs\":[\"IDSA 2025 粒缺发热指南 §4.2\",\"本院 2026Q2 抗菌耐药监测报告\"]}");
        r.setAiPromptHash(EvidenceChainService.sha256("prompt-v3.1.2"));
        r.setAiModelVersion("qwen2.5-72b-2025-05-12");
        r.setAiInputSnapshotHash(EvidenceChainService.sha256("input-snap-1001"));
        r.setGeneratedAt(OffsetDateTime.now().minusDays(8));
        r.setStatus("candidate");
        r.setExpiresAt(OffsetDateTime.now().plusDays(3));
        recMapper.insert(r);

        // 2) 链 step 1：ai_generated
        Map<String, Object> p1 = new LinkedHashMap<>();
        p1.put("recommendationId", r.getId());
        p1.put("model", r.getAiModelVersion());
        chain.append(r.getId(), "ai_generated", "agent", null, null, null, p1);

        // 3) 药师审核 confirm
        PharmacistReview rv = new PharmacistReview();
        rv.setId(99001002L); rv.setRecommendationId(r.getId()); rv.setReviewerUserId(1L); rv.setReviewerDeptId(10L);
        rv.setReviewerTitle("主管药师"); rv.setAction("confirm");
        rv.setRationale("患者青霉素过敏（皮试+），同意避开 β-内酰胺类（仅头孢类无交叉过敏证据）；选用头孢哌酮舒巴坦覆盖革兰阴性菌，符合粒缺发热经验性治疗指南；剂量 3g q12h 与肾功匹配。");
        rv.setModifiedPayload("{\"drug\":\"注射用头孢哌酮舒巴坦钠\",\"dose\":\"3\",\"unit\":\"g\",\"route\":\"静脉滴注\",\"frequency\":\"q12h\"}");
        rv.setSignedAt(OffsetDateTime.now().minusDays(7).minusHours(23));
        rv.setSignatureHash(EvidenceChainService.sha256("sig-99001001"));
        reviewMapper.insert(rv);

        r.setStatus("confirmed");
        recMapper.updateById(r);

        // 4) 链 step 2：pharm_confirmed
        Map<String, Object> p2 = new LinkedHashMap<>();
        p2.put("reviewId", rv.getId());
        p2.put("pharmacistId", 1L);
        p2.put("action", "confirm");
        chain.append(r.getId(), "pharm_confirmed", "pharmacist", 1L, null, null, p2);

        return Result.ok(Map.of("recId", r.getId(), "reviewId", rv.getId(),
                "chainHead", chain.headHash(r.getId()), "chainLen", chain.countEntries(r.getId())));
    }

    @GetMapping("/service-fee")
    @Operation(summary = "服务费记录列表（可按月份/药师过滤）")
    public Result<List<ServiceFeeRecord>> serviceFee(
            @RequestParam(required = false) String period,
            @RequestParam(required = false) Long pharmacistUserId) {
        QueryWrapper<ServiceFeeRecord> qw = new QueryWrapper<ServiceFeeRecord>().orderByDesc("generated_at");
        if (period != null) qw.eq("billing_period", period);
        if (pharmacistUserId != null) qw.eq("pharmacist_user_id", pharmacistUserId);
        return Result.ok(feeMapper.selectList(qw));
    }

    @GetMapping("/service-fee/summary")
    @Operation(summary = "服务费按月汇总")
    public Result<List<Map<String, Object>>> feeSummary(@RequestParam(required = false) Long pharmacistUserId) {
        QueryWrapper<ServiceFeeRecord> qw = new QueryWrapper<>();
        if (pharmacistUserId != null) qw.eq("pharmacist_user_id", pharmacistUserId);
        List<ServiceFeeRecord> all = feeMapper.selectList(qw);
        Map<String, Map<String, Object>> grouped = new TreeMap<>(Comparator.reverseOrder());
        for (ServiceFeeRecord r : all) {
            String key = r.getBillingPeriod();
            grouped.computeIfAbsent(key, k -> {
                Map<String, Object> g = new LinkedHashMap<>();
                g.put("period", k);
                g.put("count", 0);
                g.put("totalAmount", java.math.BigDecimal.ZERO);
                return g;
            });
            Map<String, Object> g = grouped.get(key);
            g.put("count", (Integer) g.get("count") + 1);
            g.put("totalAmount", ((java.math.BigDecimal) g.get("totalAmount")).add(r.getFeeAmount()));
        }
        return Result.ok(new ArrayList<>(grouped.values()));
    }
}
