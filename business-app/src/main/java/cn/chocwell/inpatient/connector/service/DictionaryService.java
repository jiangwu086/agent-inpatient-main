package cn.chocwell.inpatient.connector.service;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.util.IdGenerator;
import cn.chocwell.inpatient.connector.dto.DictionaryDto;
import cn.chocwell.inpatient.connector.dto.DictionaryEntryConfirmRequest;
import cn.chocwell.inpatient.connector.dto.DictionaryEntryDto;
import cn.chocwell.inpatient.connector.dto.DictionaryEntryRejectRequest;
import cn.chocwell.inpatient.connector.entity.ConnectorDictionary;
import cn.chocwell.inpatient.connector.entity.ConnectorDictionaryEntry;
import cn.chocwell.inpatient.connector.mapper.ConnectorDictionaryEntryMapper;
import cn.chocwell.inpatient.connector.mapper.ConnectorDictionaryMapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.*;

@Service
public class DictionaryService {
    private final ConnectorDictionaryMapper dictMapper;
    private final ConnectorDictionaryEntryMapper entryMapper;
    private final IdGenerator idGen;

    public DictionaryService(ConnectorDictionaryMapper dictMapper,
                             ConnectorDictionaryEntryMapper entryMapper,
                             IdGenerator idGen) {
        this.dictMapper = dictMapper;
        this.entryMapper = entryMapper;
        this.idGen = idGen;
    }

    public List<DictionaryDto> listDictionaries() {
        List<DictionaryDto> out = new ArrayList<>();
        for (Map<String, Object> row : dictMapper.selectDictionarySummary()) {
            DictionaryDto d = new DictionaryDto();
            d.setId(((Number) row.get("id")).longValue());
            d.setCode((String) row.get("code"));
            d.setName((String) row.get("name"));
            d.setDescription((String) row.get("description"));
            d.setEntryCount(asLong(row.get("entryCount")));
            d.setUnmatchedCount(asLong(row.get("unmatchedCount")));
            d.setAutoCount(asLong(row.get("autoCount")));
            d.setConfirmedCount(asLong(row.get("confirmedCount")));
            d.setRejectedCount(asLong(row.get("rejectedCount")));
            out.add(d);
        }
        return out;
    }

    public PageResult<DictionaryEntryDto> entryPage(String code, long page, long size,
                                                    String q, String matchStatus) {
        ConnectorDictionary d = dictMapper.selectByCode(code);
        if (d == null) throw new BusinessException(ErrorCode.NOT_FOUND, "字典 " + code + " 不存在");
        Page<Map<String, Object>> p = new Page<>(page, Math.min(500, size));
        var res = entryMapper.selectEntryPage(p, d.getId(), q, matchStatus);
        List<DictionaryEntryDto> items = res.getRecords().stream().map(this::rowToDto).toList();
        return PageResult.of(items, res.getTotal(), res.getCurrent(), res.getSize());
    }

    @Transactional
    public DictionaryEntryDto confirm(String code, Long entryId, DictionaryEntryConfirmRequest req) {
        ConnectorDictionaryEntry e = mustGet(code, entryId);
        if (req.getStandardCode() != null) e.setStandardCode(req.getStandardCode());
        if (req.getStandardLabel() != null) e.setStandardLabel(req.getStandardLabel());
        e.setMatchStatus("human_confirmed");
        e.setUpdatedAt(OffsetDateTime.now());
        entryMapper.updateById(e);
        return entityToDto(e, code);
    }

    @Transactional
    public DictionaryEntryDto reject(String code, Long entryId, DictionaryEntryRejectRequest req) {
        ConnectorDictionaryEntry e = mustGet(code, entryId);
        e.setMatchStatus("rejected");
        e.setUpdatedAt(OffsetDateTime.now());
        entryMapper.updateById(e);
        return entityToDto(e, code);
    }

    @Transactional
    public Map<String, Object> batchAutoMatch(String code, Integer limit) {
        ConnectorDictionary d = dictMapper.selectByCode(code);
        if (d == null) throw new BusinessException(ErrorCode.NOT_FOUND, "字典 " + code + " 不存在");
        List<ConnectorDictionaryEntry> unmatched = entryMapper.selectUnmatchedByDict(
                d.getId(), limit == null ? 200 : Math.min(2000, limit));
        int matched = 0;
        for (ConnectorDictionaryEntry e : unmatched) {
            // 占位策略：根据 source_label 简单同前缀启发式（实际由 ai-engine 提供）
            if (e.getSourceLabel() != null && e.getSourceLabel().length() >= 2) {
                e.setMatchStatus("auto");
                e.setConfidence(BigDecimal.valueOf(0.85));
                e.setUpdatedAt(OffsetDateTime.now());
                entryMapper.updateById(e);
                matched++;
            }
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("totalScanned", unmatched.size());
        out.put("matched", matched);
        return out;
    }

    @Transactional
    public Map<String, Object> importEntries(String code, List<DictionaryEntryDto> rows) {
        ConnectorDictionary d = dictMapper.selectByCode(code);
        if (d == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        int inserted = 0;
        for (DictionaryEntryDto r : rows == null ? Collections.<DictionaryEntryDto>emptyList() : rows) {
            ConnectorDictionaryEntry e = new ConnectorDictionaryEntry();
            e.setId(idGen.nextId());
            e.setDictId(d.getId());
            e.setSourceCode(r.getSourceCode());
            e.setSourceLabel(r.getSourceLabel());
            e.setStandardCode(r.getStandardCode());
            e.setStandardLabel(r.getStandardLabel());
            if (r.getConfidence() != null) e.setConfidence(BigDecimal.valueOf(r.getConfidence()));
            e.setMatchStatus(r.getMatchStatus() == null ? "unmatched" : r.getMatchStatus());
            e.setCreatedAt(OffsetDateTime.now());
            e.setUpdatedAt(OffsetDateTime.now());
            entryMapper.insert(e);
            inserted++;
        }
        return Map.of("inserted", inserted, "dict", code);
    }

    // ---------- helpers ----------

    private ConnectorDictionaryEntry mustGet(String code, Long entryId) {
        ConnectorDictionary d = dictMapper.selectByCode(code);
        if (d == null) throw new BusinessException(ErrorCode.NOT_FOUND, "字典不存在");
        ConnectorDictionaryEntry e = entryMapper.selectById(entryId);
        if (e == null || !Objects.equals(e.getDictId(), d.getId())) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "字典条目不存在");
        }
        return e;
    }

    private DictionaryEntryDto entityToDto(ConnectorDictionaryEntry e, String code) {
        DictionaryEntryDto d = new DictionaryEntryDto();
        d.setId(e.getId());
        d.setDictCode(code);
        d.setSourceCode(e.getSourceCode());
        d.setSourceLabel(e.getSourceLabel());
        d.setStandardCode(e.getStandardCode());
        d.setStandardLabel(e.getStandardLabel());
        if (e.getConfidence() != null) d.setConfidence(e.getConfidence().doubleValue());
        d.setMatchStatus(e.getMatchStatus());
        return d;
    }

    private DictionaryEntryDto rowToDto(Map<String, Object> row) {
        DictionaryEntryDto d = new DictionaryEntryDto();
        d.setId(((Number) row.get("id")).longValue());
        d.setDictCode((String) row.get("dictCode"));
        d.setSourceCode((String) row.get("sourceCode"));
        d.setSourceLabel((String) row.get("sourceLabel"));
        d.setStandardCode((String) row.get("standardCode"));
        d.setStandardLabel((String) row.get("standardLabel"));
        Object conf = row.get("confidence");
        if (conf instanceof Number) d.setConfidence(((Number) conf).doubleValue());
        d.setMatchStatus((String) row.get("matchStatus"));
        return d;
    }

    private static Long asLong(Object v) {
        return v == null ? 0L : ((Number) v).longValue();
    }
}
