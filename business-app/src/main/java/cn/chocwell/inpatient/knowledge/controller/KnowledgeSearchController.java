package cn.chocwell.inpatient.knowledge.controller;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import cn.chocwell.inpatient.knowledge.dto.KnowledgeSearchRequest;
import cn.chocwell.inpatient.knowledge.dto.KnowledgeSearchResponse;
import cn.chocwell.inpatient.knowledge.service.KnowledgeSearchService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/knowledge")
@Tag(name = "Knowledge · Search")
public class KnowledgeSearchController {
    private final KnowledgeSearchService service;

    public KnowledgeSearchController(KnowledgeSearchService service) {
        this.service = service;
    }

    @PostMapping("/_search")
    @Operation(summary = "知识库检索")
    @RequiresPermission("knowledge:search")
    @AuditLog(action = "kb_search", resourceType = "knowledge_base", module = "knowledge", category = "skill_invocation")
    public Result<KnowledgeSearchResponse> search(@Valid @RequestBody KnowledgeSearchRequest req) {
        return Result.ok(service.search(req));
    }

    @GetMapping("/search-history")
    @Operation(summary = "检索历史")
    @RequiresPermission("knowledge:search")
    public Result<PageResult<Map<String, Object>>> history(@RequestParam(defaultValue = "1") long page,
                                                           @RequestParam(defaultValue = "50") long size,
                                                           @RequestParam(required = false) Long kbId,
                                                           @RequestParam(required = false) String q) {
        return Result.ok(service.history(page, size, kbId, q));
    }
}
