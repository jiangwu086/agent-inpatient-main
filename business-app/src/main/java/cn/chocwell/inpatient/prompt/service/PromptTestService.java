package cn.chocwell.inpatient.prompt.service;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.aiengine.AiEngineClient;
import cn.chocwell.inpatient.common.web.CurrentUser;
import cn.chocwell.inpatient.common.web.CurrentUserHolder;
import cn.chocwell.inpatient.prompt.dto.PromptTestCaseDto;
import cn.chocwell.inpatient.prompt.dto.PromptTestCaseRequest;
import cn.chocwell.inpatient.prompt.entity.PromptTestCase;
import cn.chocwell.inpatient.prompt.mapper.PromptTemplateMapper;
import cn.chocwell.inpatient.prompt.mapper.PromptTestCaseMapper;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
public class PromptTestService {
    private final PromptTestCaseMapper caseMapper;
    private final PromptTemplateMapper templateMapper;
    private final AiEngineClient aiEngine;
    private final ObjectMapper om = new ObjectMapper();

    public PromptTestService(PromptTestCaseMapper caseMapper, PromptTemplateMapper templateMapper, AiEngineClient aiEngine) {
        this.caseMapper = caseMapper;
        this.templateMapper = templateMapper;
        this.aiEngine = aiEngine;
    }

    public List<PromptTestCaseDto> list(Long templateId) {
        List<PromptTestCaseDto> list = new ArrayList<>();
        for (Map<String, Object> row : caseMapper.selectByTemplate(templateId)) {
            list.add(rowToDto(row));
        }
        return list;
    }

    @Transactional
    public PromptTestCaseDto create(Long templateId, PromptTestCaseRequest req) {
        if (templateMapper.selectById(templateId) == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        PromptTestCase c = new PromptTestCase();
        c.setTemplateId(templateId);
        c.setName(req.getName());
        c.setDescription(req.getDescription());
        try {
            c.setInputJson(om.writeValueAsString(req.getInput() == null ? Map.of() : req.getInput()));
            c.setExpectedKeywordsJson(om.writeValueAsString(req.getExpectedKeywords() == null ? List.of() : req.getExpectedKeywords()));
        } catch (Exception e) {
            c.setInputJson("{}");
            c.setExpectedKeywordsJson("[]");
        }
        CurrentUser u = CurrentUserHolder.get();
        c.setCreatedBy(u == null ? null : u.getId());
        c.setOrgId(1L);
        caseMapper.insertCase(c);
        return rowToDto(caseMapper.selectDetail(c.getId()));
    }

    public Map<String, Object> run(Long templateId, Long caseId) {
        Map<String, Object> row = caseMapper.selectDetail(caseId);
        if (row == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        Object tid = row.get("templateId");
        if (tid instanceof Number n && !templateId.equals(n.longValue())) {
            throw new BusinessException(ErrorCode.NOT_FOUND);
        }
        Map<String, Object> version = templateMapper.selectCurrentVersionForTest(templateId);
        if (version == null) {
            throw new BusinessException(ErrorCode.VALIDATION, "Prompt 未发布当前版本，无法运行测试");
        }
        Map<String, String> input = readStringMap((String) row.get("inputJson"));
        List<String> expectedKeywords = readStringList((String) row.get("expectedKeywordsJson"));
        String rendered = render((String) version.get("content"), input);
        String systemPrompt = (String) version.get("systemPrompt");
        long start = System.currentTimeMillis();
        AiEngineClient.ReviewResult result = aiEngine.chat(systemPrompt, rendered, 1200);
        if (!result.ok()) {
            throw new BusinessException(ErrorCode.BUSINESS, "Prompt 测试调用 ai-engine 失败：" + result.error());
        }
        String output = extractChatOutput(result.rawJson());
        List<String> matched = expectedKeywords.stream()
            .filter(k -> k != null && !k.isBlank() && output.contains(k))
            .toList();
        return Map.of(
                "templateId", templateId,
                "caseId", caseId,
                "passed", matched.size() == expectedKeywords.size(),
                "rendered", rendered,
                "output", output,
                "matchedKeywords", matched,
                "durationMs", System.currentTimeMillis() - start,
                "ts", OffsetDateTime.now()
        );
    }

    @SuppressWarnings("unchecked")
    private Map<String, String> readStringMap(String raw) {
        if (raw == null || raw.isBlank()) return Map.of();
        try {
            Map<String, Object> parsed = om.readValue(raw, Map.class);
            java.util.LinkedHashMap<String, String> out = new java.util.LinkedHashMap<>();
            parsed.forEach((k, v) -> out.put(k, v == null ? "" : String.valueOf(v)));
            return out;
        } catch (Exception e) {
            return Map.of();
        }
    }

    @SuppressWarnings("unchecked")
    private List<String> readStringList(String raw) {
        if (raw == null || raw.isBlank()) return List.of();
        try {
            return ((List<Object>) om.readValue(raw, List.class)).stream()
                .map(v -> v == null ? "" : String.valueOf(v))
                .filter(v -> !v.isBlank())
                .toList();
        } catch (Exception e) {
            return List.of();
        }
    }

    private String render(String template, Map<String, String> input) {
        String out = template == null ? "" : template;
        for (Map.Entry<String, String> e : input.entrySet()) {
            out = out.replace("{{" + e.getKey() + "}}", e.getValue() == null ? "" : e.getValue());
        }
        return out;
    }

    private String extractChatOutput(String raw) {
        if (raw == null || raw.isBlank()) return "";
        try {
            var node = om.readTree(raw);
            for (String key : List.of("content", "output", "text", "message", "raw")) {
                String v = node.path(key).asText("");
                if (!v.isBlank()) return v;
            }
            var choices = node.path("choices");
            if (choices.isArray() && choices.size() > 0) {
                String v = choices.get(0).path("message").path("content").asText("");
                if (!v.isBlank()) return v;
            }
        } catch (Exception ignored) {
            return raw;
        }
        return raw;
    }

    @SuppressWarnings("unchecked")
    private PromptTestCaseDto rowToDto(Map<String, Object> row) {
        PromptTestCaseDto d = new PromptTestCaseDto();
        Object id = row.get("id"); if (id != null) d.setId(String.valueOf(id));
        d.setName((String) row.get("name"));
        d.setDescription((String) row.get("description"));
        String ij = (String) row.get("inputJson");
        if (ij != null) {
            try { d.setInput(om.readValue(ij, Map.class)); } catch (Exception ignored) {}
        }
        String ek = (String) row.get("expectedKeywordsJson");
        if (ek != null) {
            try { d.setExpectedKeywords(om.readValue(ek, List.class)); } catch (Exception ignored) {}
        }
        return d;
    }
}
