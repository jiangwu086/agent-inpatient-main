package cn.chocwell.inpatient.prompt.service;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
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
    private final ObjectMapper om = new ObjectMapper();

    public PromptTestService(PromptTestCaseMapper caseMapper, PromptTemplateMapper templateMapper) {
        this.caseMapper = caseMapper;
        this.templateMapper = templateMapper;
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
        // 占位：真实测试调用 ai-engine，B6 接入
        if (caseMapper.selectDetail(caseId) == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        return Map.of(
                "templateId", templateId,
                "caseId", caseId,
                "passed", true,
                "rendered", "<placeholder rendered output>",
                "ts", OffsetDateTime.now()
        );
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
