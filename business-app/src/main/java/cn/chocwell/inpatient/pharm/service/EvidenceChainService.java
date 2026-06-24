package cn.chocwell.inpatient.pharm.service;

import cn.chocwell.inpatient.common.util.IdGenerator;
import cn.chocwell.inpatient.pharm.entity.EvidenceChainEntry;
import cn.chocwell.inpatient.pharm.mapper.EvidenceChainEntryMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * 证据链 append-only writer + verifier.
 * 每条 entry.this_hash = sha256(prev_hash + data_hash + step + at_iso)
 * 任意一条被改/删，下一条 verify 时会发现 prev_hash 对不上 → 链断。
 */
@Service
public class EvidenceChainService {

    private final EvidenceChainEntryMapper mapper;
    private final IdGenerator idGen;
    private final ObjectMapper om = new ObjectMapper();

    public EvidenceChainService(EvidenceChainEntryMapper mapper, IdGenerator idGen) {
        this.mapper = mapper;
        this.idGen = idGen;
    }

    /**
     * 追加一条证据链 entry。返回 this_hash（可作为后续步骤的 prev_hash 或服务费的 head_hash）。
     */
    @Transactional
    public String append(Long recommendationId, String step, String actorType, Long actorId,
                        String ipHash, String uaHash, Object payload) {
        // 1) 找上一条
        EvidenceChainEntry prev = mapper.selectOne(
            new QueryWrapper<EvidenceChainEntry>()
                .eq("recommendation_id", recommendationId)
                .orderByDesc("at")
                .last("LIMIT 1")
        );
        String prevHash = prev == null ? null : prev.getThisHash();

        // 2) 算 data_hash 和 this_hash
        String payloadJson = serializePayload(payload);
        String dataHash = sha256(payloadJson);
        // 截断到微秒 + 规范化到 UTC，匹配 PG timestamptz 存储行为（JDBC 读回总是 UTC，纳秒被截掉）
        OffsetDateTime at = OffsetDateTime.now(java.time.ZoneOffset.UTC).truncatedTo(ChronoUnit.MICROS);
        String thisHash = sha256((prevHash == null ? "" : prevHash) + "|" + dataHash + "|" + step + "|" + at.toString());

        // 3) 写入
        EvidenceChainEntry e = new EvidenceChainEntry();
        e.setId(idGen.nextId());
        e.setRecommendationId(recommendationId);
        e.setStep(step);
        e.setActorType(actorType);
        e.setActorId(actorId);
        e.setAt(at);
        e.setIpHash(ipHash);
        e.setUaHash(uaHash);
        e.setDataHash(dataHash);
        e.setPrevHash(prevHash);
        e.setThisHash(thisHash);
        e.setPayloadJson(payloadJson);
        mapper.insert(e);
        return thisHash;
    }

    /**
     * 校验某个 recommendation 的完整链。返回 entries 数；如发现 hash 不对，抛异常。
     */
    public int verify(Long recommendationId) {
        java.util.List<EvidenceChainEntry> entries = mapper.selectList(
            new QueryWrapper<EvidenceChainEntry>()
                .eq("recommendation_id", recommendationId)
                .orderByAsc("at")
        );
        String prevHash = null;
        for (EvidenceChainEntry e : entries) {
            String dataHash = sha256(e.getPayloadJson() == null ? "" : e.getPayloadJson());
            if (!dataHash.equals(e.getDataHash())) {
                throw new IllegalStateException("evidence chain corrupted: data_hash mismatch at entry " + e.getId());
            }
            String expectThis = sha256((prevHash == null ? "" : prevHash) + "|" + dataHash + "|" + e.getStep() + "|" + e.getAt().toString());
            if (!expectThis.equals(e.getThisHash())) {
                throw new IllegalStateException("evidence chain broken: this_hash mismatch at entry " + e.getId());
            }
            if (e.getPrevHash() != null && !e.getPrevHash().equals(prevHash)) {
                throw new IllegalStateException("evidence chain broken: prev_hash mismatch at entry " + e.getId());
            }
            prevHash = e.getThisHash();
        }
        return entries.size();
    }

    public String headHash(Long recommendationId) {
        EvidenceChainEntry last = mapper.selectOne(
            new QueryWrapper<EvidenceChainEntry>()
                .eq("recommendation_id", recommendationId)
                .orderByDesc("at")
                .last("LIMIT 1")
        );
        return last == null ? null : last.getThisHash();
    }

    public int countEntries(Long recommendationId) {
        return Math.toIntExact(mapper.selectCount(
            new QueryWrapper<EvidenceChainEntry>().eq("recommendation_id", recommendationId)
        ));
    }

    /* ─── helpers ─────────────────────────────────────── */
    public static String sha256(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] hash = md.digest(input.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder(64);
            for (byte b : hash) sb.append(String.format("%02x", b));
            return sb.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new RuntimeException(e);
        }
    }

    private String serializePayload(Object payload) {
        try {
            if (payload == null) return "{}";
            if (payload instanceof String s) return s;
            return om.writeValueAsString(payload);
        } catch (JsonProcessingException e) {
            // 兜底
            Map<String,Object> m = new LinkedHashMap<>();
            m.put("_err", "serialize failed");
            m.put("_class", payload.getClass().getSimpleName());
            try { return om.writeValueAsString(m); } catch (Exception ex) { return "{}"; }
        }
    }
}
