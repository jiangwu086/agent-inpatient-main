package cn.chocwell.inpatient.knowledge.service;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.util.IdGenerator;
import cn.chocwell.inpatient.common.web.CurrentUser;
import cn.chocwell.inpatient.common.web.CurrentUserHolder;
import cn.chocwell.inpatient.knowledge.dto.KnowledgeDocumentDto;
import cn.chocwell.inpatient.knowledge.dto.KnowledgeDocumentUploadRequest;
import cn.chocwell.inpatient.knowledge.entity.KnowledgeDocument;
import cn.chocwell.inpatient.knowledge.mapper.KnowledgeBaseMapper;
import cn.chocwell.inpatient.knowledge.mapper.KnowledgeChunkMapper;
import cn.chocwell.inpatient.knowledge.mapper.KnowledgeDocumentMapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.Collections;
import java.util.List;
import java.util.Map;

@Service
public class KnowledgeDocumentService {
    private final KnowledgeDocumentMapper docMapper;
    private final KnowledgeChunkMapper chunkMapper;
    private final KnowledgeBaseMapper baseMapper;
    private final IdGenerator idGen;
    private final ObjectMapper om;

    public KnowledgeDocumentService(KnowledgeDocumentMapper docMapper,
                                    KnowledgeChunkMapper chunkMapper,
                                    KnowledgeBaseMapper baseMapper,
                                    IdGenerator idGen,
                                    ObjectMapper om) {
        this.docMapper = docMapper;
        this.chunkMapper = chunkMapper;
        this.baseMapper = baseMapper;
        this.idGen = idGen;
        this.om = om;
    }

    public PageResult<KnowledgeDocumentDto> page(Long kbId, long page, long size, String q, String ingestStatus) {
        Page<Map<String, Object>> p = new Page<>(page, Math.min(200, size));
        var res = docMapper.selectDocPage(p, kbId, q, ingestStatus);
        List<KnowledgeDocumentDto> items = res.getRecords().stream().map(this::rowToDto).toList();
        return PageResult.of(items, res.getTotal(), res.getCurrent(), res.getSize());
    }

    public KnowledgeDocumentDto detail(Long id) {
        Map<String, Object> row = docMapper.selectDocDetail(id);
        if (row == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        return rowToDto(row);
    }

    @Transactional
    public KnowledgeDocumentDto upload(Long kbId, KnowledgeDocumentUploadRequest req) {
        if (baseMapper.selectById(kbId) == null) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "知识库不存在");
        }
        KnowledgeDocument d = new KnowledgeDocument();
        d.setId(idGen.nextId());
        d.setKbId(kbId);
        d.setTitle(req.getFilename());
        d.setSourceType("file");
        d.setFileUrl(req.getFileUrl());
        d.setFileSize(req.getSize());
        d.setMimeType(req.getType());
        d.setDocType(req.getType());
        d.setIngestStatus("processing");
        d.setChunkCount(0);
        d.setCreatedAt(OffsetDateTime.now());
        CurrentUser cu = CurrentUserHolder.get();
        if (cu != null) {
            d.setCreatedBy(cu.getId());
            d.setUploadedBy(cu.getId());
        }
        if (req.getTags() != null) {
            try {
                d.setTagsJson(om.writeValueAsString(req.getTags()));
            } catch (Exception ignored) {}
        }
        docMapper.insert(d);
        return detail(d.getId());
    }

    @Transactional
    public void delete(Long id) {
        if (docMapper.selectById(id) == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        chunkMapper.deleteByDocument(id);
        docMapper.deleteById(id);
    }

    @Transactional
    public Map<String, Object> reindex(Long id) {
        if (docMapper.selectById(id) == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        docMapper.updateIngestStatus(id, "processing", null);
        return Map.of("documentId", id, "scheduled", true);
    }

    public List<Map<String, Object>> preview(Long id) {
        if (docMapper.selectById(id) == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        return chunkMapper.selectByDocument(id, 5);
    }

    private KnowledgeDocumentDto rowToDto(Map<String, Object> row) {
        KnowledgeDocumentDto d = new KnowledgeDocumentDto();
        d.setId(((Number) row.get("id")).longValue());
        d.setFilename((String) row.get("title"));
        Object sz = row.get("fileSize");
        if (sz instanceof Number) d.setSize(((Number) sz).longValue());
        d.setType(firstNonNull((String) row.get("docType"), (String) row.get("mimeType")));
        Object ts = row.get("ingestedAt");
        if (ts instanceof OffsetDateTime) d.setUploadedAt((OffsetDateTime) ts);
        else {
            Object ca = row.get("createdAt");
            if (ca instanceof OffsetDateTime) d.setUploadedAt((OffsetDateTime) ca);
        }
        Object ub = row.get("uploadedBy");
        if (ub == null) ub = row.get("createdBy");
        d.setUploadedBy(ub == null ? null : String.valueOf(ub));
        Object cc = row.get("chunkCount");
        if (cc instanceof Number) d.setChunks(((Number) cc).intValue());
        String status = (String) row.get("ingestStatus");
        d.setStatus("done".equals(status) ? "ready" : status);
        d.setTags(parseList((String) row.get("tagsJson")));
        return d;
    }

    @SuppressWarnings("unchecked")
    private List<String> parseList(String json) {
        if (json == null || json.isBlank() || "null".equals(json) || "[]".equals(json)) return Collections.emptyList();
        try {
            return om.readValue(json, List.class);
        } catch (Exception e) {
            return Collections.emptyList();
        }
    }

    private static String firstNonNull(String a, String b) { return a == null ? b : a; }
}
