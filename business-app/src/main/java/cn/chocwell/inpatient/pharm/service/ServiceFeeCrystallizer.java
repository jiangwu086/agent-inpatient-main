package cn.chocwell.inpatient.pharm.service;

import cn.chocwell.inpatient.common.util.IdGenerator;
import cn.chocwell.inpatient.pharm.entity.DoctorAdoption;
import cn.chocwell.inpatient.pharm.entity.PharmacistReview;
import cn.chocwell.inpatient.pharm.entity.ServiceFeeRecord;
import cn.chocwell.inpatient.pharm.mapper.DoctorAdoptionMapper;
import cn.chocwell.inpatient.pharm.mapper.PharmacistReviewMapper;
import cn.chocwell.inpatient.pharm.mapper.ServiceFeeRecordMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 药师服务费兑现 cron — T+24h 评估
 *
 * 规则：
 *   扫所有 24h 前的 doctor_adoption；如果对应 ai_recommendation 还在 adopted 状态、
 *   且 evidence_chain 完整未篡改 → 生成 service_fee_record
 *
 * 不做的事（明确）：
 *   - 暂不调真 HIS 校验 order 状态（mock-his order_long 用 PostgREST 校验代价高，留 stub）
 *   - 不做撤销链补偿（医嘱被改/撤的场景留 v2）
 */
@Service
public class ServiceFeeCrystallizer {
    private static final Logger log = LoggerFactory.getLogger(ServiceFeeCrystallizer.class);
    private static final DateTimeFormatter PERIOD_FMT = DateTimeFormatter.ofPattern("yyyyMM");

    private final DoctorAdoptionMapper adoptionMapper;
    private final PharmacistReviewMapper reviewMapper;
    private final ServiceFeeRecordMapper feeMapper;
    private final EvidenceChainService chain;
    private final IdGenerator idGen;

    public ServiceFeeCrystallizer(DoctorAdoptionMapper adoptionMapper, PharmacistReviewMapper reviewMapper,
                                  ServiceFeeRecordMapper feeMapper, EvidenceChainService chain, IdGenerator idGen) {
        this.adoptionMapper = adoptionMapper;
        this.reviewMapper = reviewMapper;
        this.feeMapper = feeMapper;
        this.chain = chain;
        this.idGen = idGen;
    }

    /**
     * 每天凌晨 01:30 跑（避开 0 点高峰）。也可手动触发：见 /api/v1/pharm/service-fee/_crystallize-now
     */
    @Scheduled(cron = "0 30 1 * * ?", zone = "Asia/Shanghai")
    public void scheduled() {
        try {
            int n = crystallize();
            log.info("[service-fee] crystallized {} records", n);
        } catch (Exception e) {
            log.error("[service-fee] crystallize failed", e);
        }
    }

    @Transactional
    public int crystallize() { return crystallize(true); }

    /**
     * @param applyT24Cutoff true=按 24h 规则；false=立即兑现（演示用）
     */
    @Transactional
    public int crystallize(boolean applyT24Cutoff) {
        OffsetDateTime cutoff = applyT24Cutoff ? OffsetDateTime.now().minusHours(24) : OffsetDateTime.now().plusHours(24);
        // 取所有 adoption 时间 < 24h 前 且 尚未生成服务费的
        List<DoctorAdoption> adoptions = adoptionMapper.selectList(
            new QueryWrapper<DoctorAdoption>()
                .lt("adopted_at", cutoff)
                .orderByAsc("adopted_at")
        );
        int count = 0;
        for (DoctorAdoption a : adoptions) {
            // 已经生成过？
            Long existing = feeMapper.selectCount(
                new QueryWrapper<ServiceFeeRecord>().eq("adoption_id", a.getId()));
            if (existing != null && existing > 0) continue;

            // 链完整性
            try { chain.verify(a.getRecommendationId()); }
            catch (Exception e) {
                log.warn("[service-fee] skip adoption {} chain broken: {}", a.getId(), e.getMessage());
                continue;
            }
            // 找审方
            PharmacistReview rv = reviewMapper.selectOne(
                new QueryWrapper<PharmacistReview>()
                    .eq("recommendation_id", a.getRecommendationId())
                    .eq("action", "confirm")
                    .orderByDesc("signed_at")
                    .last("LIMIT 1"));
            if (rv == null) {
                log.warn("[service-fee] skip adoption {}: no confirm review", a.getId());
                continue;
            }
            // 写入服务费
            ServiceFeeRecord r = new ServiceFeeRecord();
            r.setId(idGen.nextId());
            r.setOrgId(1L);
            r.setRecommendationId(a.getRecommendationId());
            r.setAdoptionId(a.getId());
            r.setPharmacistUserId(rv.getReviewerUserId());
            r.setPharmacistDeptId(rv.getReviewerDeptId());
            r.setFeeType(inferFeeType(a));
            r.setFeeAmount(new BigDecimal("15.00"));   // 当前固定 15 元/次，未来按规则表
            r.setBillingPeriod(a.getAdoptedAt().format(PERIOD_FMT));
            r.setGeneratedAt(OffsetDateTime.now());
            r.setEvidenceChainHeadHash(chain.headHash(a.getRecommendationId()));
            r.setEvidenceChainLength(chain.countEntries(a.getRecommendationId()));
            r.setStatus("pending_bill");
            feeMapper.insert(r);

            // 链上加 billed entry
            Map<String, Object> p = new LinkedHashMap<>();
            p.put("serviceFeeId", r.getId());
            p.put("feeAmount", r.getFeeAmount().toPlainString());
            chain.append(a.getRecommendationId(), "billed", "cron", null, null, null, p);
            count++;
        }
        return count;
    }

    /** 简化推断服务费类型；后续可按 rec.kind / 业务规则细化 */
    private String inferFeeType(DoctorAdoption a) {
        return "antibiotic_eval";   // mock demo 固定一种；下版按 rec.kind 切
    }
}
