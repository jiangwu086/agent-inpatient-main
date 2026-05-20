package cn.chocwell.inpatient.knowledge.service;

import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.util.IdGenerator;
import cn.chocwell.inpatient.knowledge.dto.KnowledgeSearchRequest;
import cn.chocwell.inpatient.knowledge.dto.KnowledgeSearchResponse;
import cn.chocwell.inpatient.knowledge.entity.KnowledgeSearchLog;
import cn.chocwell.inpatient.knowledge.mapper.KnowledgeSearchLogMapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * 检索服务：B4 阶段返回占位结果并落日志；B6 接 ai-engine 真检索。
 */
@Service
public class KnowledgeSearchService {
    private final KnowledgeSearchLogMapper logMapper;
    private final IdGenerator idGen;

    public KnowledgeSearchService(KnowledgeSearchLogMapper logMapper, IdGenerator idGen) {
        this.logMapper = logMapper;
        this.idGen = idGen;
    }

    public KnowledgeSearchResponse search(KnowledgeSearchRequest req) {
        long t0 = System.currentTimeMillis();
        KnowledgeSearchResponse resp = new KnowledgeSearchResponse();
        resp.setQuery(req.getQuery());
        resp.setPassages(new ArrayList<>());
        long latency = System.currentTimeMillis() - t0;
        resp.setLatencyMs(latency);

        // 写检索日志：每个 kbId 一条
        if (req.getKbIds() != null) {
            for (Long kbId : req.getKbIds()) {
                KnowledgeSearchLog log = new KnowledgeSearchLog();
                log.setId(idGen.nextId());
                log.setKbId(kbId);
                log.setQuery(req.getQuery());
                log.setTopScore(BigDecimal.ZERO);
                log.setPassagesCount(0);
                log.setLatencyMs((int) latency);
                log.setTs(OffsetDateTime.now());
                log.setOrgId(1L);
                logMapper.insert(log);
            }
        }
        return resp;
    }

    public PageResult<Map<String, Object>> history(long page, long size, Long kbId, String q) {
        Page<Map<String, Object>> p = new Page<>(page, Math.min(200, size));
        var res = logMapper.selectHistoryPage(p, kbId, q);
        return PageResult.of(res.getRecords(), res.getTotal(), res.getCurrent(), res.getSize());
    }
}
