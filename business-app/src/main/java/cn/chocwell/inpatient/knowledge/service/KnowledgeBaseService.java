package cn.chocwell.inpatient.knowledge.service;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.util.IdGenerator;
import cn.chocwell.inpatient.knowledge.dto.KnowledgeBaseCreateRequest;
import cn.chocwell.inpatient.knowledge.dto.KnowledgeBaseDto;
import cn.chocwell.inpatient.knowledge.dto.KnowledgeBaseUpdateRequest;
import cn.chocwell.inpatient.knowledge.entity.KnowledgeBase;
import cn.chocwell.inpatient.knowledge.mapper.KnowledgeBaseMapper;
import cn.chocwell.inpatient.knowledge.mapper.KnowledgeSearchLogMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;

@Service
public class KnowledgeBaseService {
    private final KnowledgeBaseMapper baseMapper;
    private final KnowledgeSearchLogMapper searchLogMapper;
    private final IdGenerator idGen;

    public KnowledgeBaseService(KnowledgeBaseMapper baseMapper,
                                KnowledgeSearchLogMapper searchLogMapper,
                                IdGenerator idGen) {
        this.baseMapper = baseMapper;
        this.searchLogMapper = searchLogMapper;
        this.idGen = idGen;
    }

    public PageResult<KnowledgeBaseDto> page(long page, long size, String q, String category, String visibility) {
        Page<Map<String, Object>> p = new Page<>(page, Math.min(200, size));
        var res = baseMapper.selectBasePage(p, q, category, visibility);
        List<KnowledgeBaseDto> items = res.getRecords().stream().map(this::rowToDto).toList();
        return PageResult.of(items, res.getTotal(), res.getCurrent(), res.getSize());
    }

    public KnowledgeBaseDto detail(Long id) {
        Map<String, Object> row = baseMapper.selectBaseDetail(id);
        if (row == null) throw new BusinessException(ErrorCode.NOT_FOUND, "知识库不存在");
        KnowledgeBaseDto d = rowToDto(row);
        d.setQueryStats7d(searchLogMapper.countByKb7d(id));
        return d;
    }

    @Transactional
    public KnowledgeBaseDto create(KnowledgeBaseCreateRequest req) {
        QueryWrapper<KnowledgeBase> qw = new QueryWrapper<KnowledgeBase>()
                .eq("code", req.getCode()).isNull("deleted_at");
        if (baseMapper.selectCount(qw) > 0) {
            throw new BusinessException(ErrorCode.CONFLICT, "知识库 code 已存在");
        }
        KnowledgeBase b = new KnowledgeBase();
        b.setId(idGen.nextId());
        b.setTenantId(1L);
        b.setCode(req.getCode());
        b.setName(req.getName());
        b.setDescription(req.getDescription());
        b.setCategory(req.getCategory());
        b.setVisibility(req.getVisibility() == null ? "private" : req.getVisibility());
        b.setEmbedModel(req.getEmbedModel());
        b.setEmbeddingModel(req.getEmbedModel() == null ? "bge-m3" : req.getEmbedModel());
        b.setVectorDim(req.getVectorDim() == null ? 1024 : req.getVectorDim());
        b.setChunkStrategy(req.getChunkStrategy());
        b.setDocumentCount(0);
        b.setTotalChunks(0);
        b.setTotalSizeBytes(0L);
        b.setVersion(0);
        baseMapper.insert(b);
        return detail(b.getId());
    }

    @Transactional
    public KnowledgeBaseDto update(Long id, KnowledgeBaseUpdateRequest req) {
        KnowledgeBase b = baseMapper.selectById(id);
        if (b == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        if (req.getName() != null) b.setName(req.getName());
        if (req.getDescription() != null) b.setDescription(req.getDescription());
        if (req.getCategory() != null) b.setCategory(req.getCategory());
        if (req.getVisibility() != null) b.setVisibility(req.getVisibility());
        if (req.getEmbedModel() != null) b.setEmbedModel(req.getEmbedModel());
        if (req.getVectorDim() != null) b.setVectorDim(req.getVectorDim());
        if (req.getChunkStrategy() != null) b.setChunkStrategy(req.getChunkStrategy());
        baseMapper.updateById(b);
        return detail(id);
    }

    @Transactional
    public void delete(Long id) {
        if (baseMapper.selectById(id) == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        baseMapper.deleteById(id);
    }

    public Map<String, Object> reindex(Long id) {
        // B4 占位：真实索引由 ai-engine 处理。B6 接 AiEngineClient。
        if (baseMapper.selectById(id) == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        return Map.of("kbId", id, "scheduled", true, "message", "已提交重建（占位）", "ts", OffsetDateTime.now());
    }

    // ---------- helpers ----------

    private KnowledgeBaseDto rowToDto(Map<String, Object> row) {
        KnowledgeBaseDto d = new KnowledgeBaseDto();
        d.setId(((Number) row.get("id")).longValue());
        d.setName((String) row.get("name"));
        d.setCode((String) row.get("code"));
        d.setDescription((String) row.get("description"));
        d.setCategory((String) row.get("category"));
        d.setVisibility((String) row.get("visibility"));
        Object dc = row.get("documentCount");
        if (dc instanceof Number) d.setDocs(((Number) dc).intValue());
        Object tc = row.get("totalChunks");
        if (tc instanceof Number) d.setChunks(((Number) tc).intValue());
        Object ts = row.get("totalSizeBytes");
        if (ts instanceof Number) d.setTotalSize(((Number) ts).longValue());
        d.setEmbedModel(firstNonNull((String) row.get("embedModel"), (String) row.get("embeddingModel")));
        Object vd = row.get("vectorDim");
        if (vd instanceof Number) d.setVectorDim(((Number) vd).intValue());
        d.setChunkStrategy((String) row.get("chunkStrategy"));
        Object ca = row.get("createdAt");
        if (ca instanceof OffsetDateTime) d.setCreatedAt((OffsetDateTime) ca);
        Object ua = row.get("updatedAt");
        if (ua instanceof OffsetDateTime) d.setLastUpdatedAt((OffsetDateTime) ua);
        return d;
    }

    private static String firstNonNull(String a, String b) {
        return a == null ? b : a;
    }
}
