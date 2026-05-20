package cn.chocwell.inpatient.knowledge.controller;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import cn.chocwell.inpatient.knowledge.dto.*;
import cn.chocwell.inpatient.knowledge.service.KnowledgeBaseService;
import cn.chocwell.inpatient.knowledge.service.KnowledgeDocumentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/knowledge/bases")
@Tag(name = "Knowledge · 知识库")
public class KnowledgeBaseController {
    private final KnowledgeBaseService baseService;
    private final KnowledgeDocumentService docService;

    public KnowledgeBaseController(KnowledgeBaseService baseService,
                                   KnowledgeDocumentService docService) {
        this.baseService = baseService;
        this.docService = docService;
    }

    @GetMapping
    @Operation(summary = "知识库列表")
    @RequiresPermission("knowledge:manage")
    public Result<PageResult<KnowledgeBaseDto>> list(@RequestParam(defaultValue = "1") long page,
                                                     @RequestParam(defaultValue = "20") long size,
                                                     @RequestParam(required = false) String q,
                                                     @RequestParam(required = false) String category,
                                                     @RequestParam(required = false) String visibility) {
        return Result.ok(baseService.page(page, size, q, category, visibility));
    }

    @GetMapping("/{id}")
    @Operation(summary = "知识库详情")
    @RequiresPermission("knowledge:manage")
    public Result<KnowledgeBaseDto> detail(@PathVariable Long id) {
        return Result.ok(baseService.detail(id));
    }

    @PostMapping
    @Operation(summary = "创建知识库")
    @RequiresPermission("knowledge:manage")
    @AuditLog(action = "kb_create", resourceType = "knowledge_base", module = "knowledge", category = "config_change", risk = "medium")
    public Result<KnowledgeBaseDto> create(@Valid @RequestBody KnowledgeBaseCreateRequest req) {
        return Result.ok(baseService.create(req));
    }

    @PutMapping("/{id}")
    @Operation(summary = "更新知识库")
    @RequiresPermission("knowledge:manage")
    @AuditLog(action = "kb_update", resourceType = "knowledge_base", module = "knowledge", category = "config_change", risk = "medium")
    public Result<KnowledgeBaseDto> update(@PathVariable Long id, @RequestBody KnowledgeBaseUpdateRequest req) {
        return Result.ok(baseService.update(id, req));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "删除知识库")
    @RequiresPermission("knowledge:manage")
    @AuditLog(action = "kb_delete", resourceType = "knowledge_base", module = "knowledge", category = "config_change", risk = "high")
    public Result<Void> delete(@PathVariable Long id) {
        baseService.delete(id);
        return Result.ok();
    }

    @PostMapping("/{id}/_reindex")
    @Operation(summary = "重建索引")
    @RequiresPermission("knowledge:manage")
    @AuditLog(action = "kb_reindex", resourceType = "knowledge_base", module = "knowledge", category = "config_change", risk = "high")
    public Result<Map<String, Object>> reindex(@PathVariable Long id) {
        return Result.ok(baseService.reindex(id));
    }

    // ---- documents ----

    @GetMapping("/{id}/documents")
    @Operation(summary = "文档列表")
    @RequiresPermission("knowledge:manage")
    public Result<PageResult<KnowledgeDocumentDto>> documents(@PathVariable Long id,
                                                              @RequestParam(defaultValue = "1") long page,
                                                              @RequestParam(defaultValue = "20") long size,
                                                              @RequestParam(required = false) String q,
                                                              @RequestParam(required = false) String ingestStatus) {
        return Result.ok(docService.page(id, page, size, q, ingestStatus));
    }

    @PostMapping("/{id}/documents")
    @Operation(summary = "上传文档（B4 占位：仅记录元数据）")
    @RequiresPermission("knowledge:manage")
    @AuditLog(action = "doc_upload", resourceType = "knowledge_document", module = "knowledge", category = "config_change", risk = "medium")
    public Result<KnowledgeDocumentDto> upload(@PathVariable Long id, @RequestBody KnowledgeDocumentUploadRequest req) {
        return Result.ok(docService.upload(id, req));
    }

    @GetMapping("/{id}/documents/{docId}")
    @Operation(summary = "文档详情")
    @RequiresPermission("knowledge:manage")
    public Result<KnowledgeDocumentDto> docDetail(@PathVariable Long id, @PathVariable Long docId) {
        return Result.ok(docService.detail(docId));
    }

    @DeleteMapping("/{id}/documents/{docId}")
    @Operation(summary = "删除文档")
    @RequiresPermission("knowledge:manage")
    @AuditLog(action = "doc_delete", resourceType = "knowledge_document", module = "knowledge", category = "config_change", risk = "high")
    public Result<Void> docDelete(@PathVariable Long id, @PathVariable Long docId) {
        docService.delete(docId);
        return Result.ok();
    }

    @PostMapping("/{id}/documents/{docId}/_reindex")
    @Operation(summary = "重新索引文档")
    @RequiresPermission("knowledge:manage")
    @AuditLog(action = "doc_reindex", resourceType = "knowledge_document", module = "knowledge", category = "config_change", risk = "high")
    public Result<Map<String, Object>> docReindex(@PathVariable Long id, @PathVariable Long docId) {
        return Result.ok(docService.reindex(docId));
    }

    @GetMapping("/{id}/documents/{docId}/_preview")
    @Operation(summary = "预览前 N 个 chunk")
    @RequiresPermission("knowledge:manage")
    public Result<List<Map<String, Object>>> docPreview(@PathVariable Long id, @PathVariable Long docId) {
        return Result.ok(docService.preview(docId));
    }
}
