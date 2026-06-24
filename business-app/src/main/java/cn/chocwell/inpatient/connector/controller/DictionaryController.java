package cn.chocwell.inpatient.connector.controller;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import cn.chocwell.inpatient.connector.dto.*;
import cn.chocwell.inpatient.connector.service.DictionaryService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/connector/dictionaries")
@Tag(name = "Connector · Dictionary")
public class DictionaryController {
    private final DictionaryService service;

    public DictionaryController(DictionaryService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(summary = "字典列表（含每个字典的条目统计）")
    @RequiresPermission("connector:dictionary")
    public Result<List<DictionaryDto>> list() {
        return Result.ok(service.listDictionaries());
    }

    @GetMapping("/{code}/entries")
    @Operation(summary = "字典条目分页")
    @RequiresPermission("connector:dictionary")
    public Result<PageResult<DictionaryEntryDto>> entries(@PathVariable String code,
                                                          @RequestParam(defaultValue = "1") long page,
                                                          @RequestParam(defaultValue = "50") long size,
                                                          @RequestParam(required = false) String q,
                                                          @RequestParam(required = false) String matchStatus) {
        return Result.ok(service.entryPage(code, page, size, q, matchStatus));
    }

    @PostMapping("/{code}/entries/{id}/_confirm")
    @Operation(summary = "人工确认字典条目")
    @RequiresPermission("connector:dictionary")
    @AuditLog(action = "dict_confirm", resourceType = "dictionary_entry", module = "connector", category = "dictionary", risk = "medium")
    public Result<DictionaryEntryDto> confirm(@PathVariable String code, @PathVariable Long id,
                                              @RequestBody DictionaryEntryConfirmRequest req) {
        return Result.ok(service.confirm(code, id, req));
    }

    @PostMapping("/{code}/entries/{id}/_reject")
    @Operation(summary = "拒绝字典自动匹配")
    @RequiresPermission("connector:dictionary")
    @AuditLog(action = "dict_reject", resourceType = "dictionary_entry", module = "connector", category = "dictionary", risk = "medium")
    public Result<DictionaryEntryDto> reject(@PathVariable String code, @PathVariable Long id,
                                             @RequestBody DictionaryEntryRejectRequest req) {
        return Result.ok(service.reject(code, id, req));
    }

    @PostMapping("/{code}/entries/_batch-auto")
    @Operation(summary = "批量自动匹配未匹配条目")
    @RequiresPermission("connector:dictionary")
    @AuditLog(action = "dict_batch_auto", resourceType = "dictionary", module = "connector", category = "dictionary", risk = "medium")
    public Result<Map<String, Object>> batchAuto(@PathVariable String code,
                                                 @RequestParam(required = false) Integer limit) {
        return Result.ok(service.batchAutoMatch(code, limit));
    }

    @PostMapping("/{code}/entries/_import")
    @Operation(summary = "批量导入字典条目")
    @RequiresPermission("connector:dictionary")
    @AuditLog(action = "dict_import", resourceType = "dictionary", module = "connector", category = "dictionary", risk = "medium")
    public Result<Map<String, Object>> importEntries(@PathVariable String code,
                                                     @RequestBody List<DictionaryEntryDto> rows) {
        return Result.ok(service.importEntries(code, rows));
    }

    @PostMapping(value = "/{code}/entries/_import-csv", consumes = {"text/csv", "text/plain"})
    @Operation(summary = "CSV 文本导入：第一行表头 source_code,source_label,standard_code,standard_label,confidence")
    @RequiresPermission("connector:dictionary")
    @AuditLog(action = "dict_import_csv", resourceType = "dictionary", module = "connector", category = "dictionary", risk = "medium")
    public Result<Map<String, Object>> importCsv(@PathVariable String code, @RequestBody String csv) {
        List<DictionaryEntryDto> rows = new java.util.ArrayList<>();
        if (csv == null || csv.isBlank()) return Result.ok(Map.of("imported", 0));
        String[] lines = csv.split("\\r?\\n");
        if (lines.length < 2) return Result.ok(Map.of("imported", 0));
        String[] headers = lines[0].split(",");
        java.util.Map<String, Integer> idx = new java.util.HashMap<>();
        for (int i = 0; i < headers.length; i++) idx.put(headers[i].trim().toLowerCase(), i);
        for (int i = 1; i < lines.length; i++) {
            if (lines[i].isBlank()) continue;
            String[] cells = lines[i].split(",", -1);
            DictionaryEntryDto e = new DictionaryEntryDto();
            e.setSourceCode(cell(cells, idx.get("source_code")));
            e.setSourceLabel(cell(cells, idx.get("source_label")));
            e.setStandardCode(cell(cells, idx.get("standard_code")));
            e.setStandardLabel(cell(cells, idx.get("standard_label")));
            String conf = cell(cells, idx.get("confidence"));
            if (conf != null && !conf.isBlank()) {
                try { e.setConfidence(Double.parseDouble(conf)); } catch (Exception ignore) {}
            }
            if (e.getSourceCode() != null && !e.getSourceCode().isBlank()) rows.add(e);
        }
        return Result.ok(service.importEntries(code, rows));
    }

    private String cell(String[] cells, Integer i) {
        if (i == null || i >= cells.length) return null;
        String v = cells[i] == null ? null : cells[i].trim();
        if (v != null && v.startsWith("\"") && v.endsWith("\"")) v = v.substring(1, v.length() - 1).replace("\"\"", "\"");
        return v;
    }
}
