package cn.chocwell.inpatient.settings.service;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.settings.entity.SysSmsTemplate;
import cn.chocwell.inpatient.settings.mapper.SysSmsTemplateMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class SmsTemplateService {
    private static final Pattern PLACEHOLDER = Pattern.compile("\\{\\{\\s*(\\w+)\\s*\\}\\}");

    private final SysSmsTemplateMapper mapper;

    public SmsTemplateService(SysSmsTemplateMapper mapper) {
        this.mapper = mapper;
    }

    public List<SysSmsTemplate> list() {
        return mapper.selectList(new QueryWrapper<SysSmsTemplate>().orderByAsc("id"));
    }

    public SysSmsTemplate get(Long id) {
        SysSmsTemplate t = mapper.selectById(id);
        if (t == null) throw new BusinessException(ErrorCode.NOT_FOUND, "短信模板不存在");
        return t;
    }

    public SysSmsTemplate getByCode(String code) {
        return mapper.selectOne(new QueryWrapper<SysSmsTemplate>().eq("code", code));
    }

    @Transactional
    public SysSmsTemplate create(SysSmsTemplate req) {
        if (req.getCode() == null || req.getCode().isBlank()) throw new BusinessException(ErrorCode.VALIDATION, "code 必填");
        if (mapper.selectCount(new QueryWrapper<SysSmsTemplate>().eq("code", req.getCode())) > 0) {
            throw new BusinessException(ErrorCode.CONFLICT, "code 已存在");
        }
        if (req.getEnabled() == null) req.setEnabled(true);
        req.setCreatedAt(OffsetDateTime.now());
        req.setUpdatedAt(OffsetDateTime.now());
        req.setOrgId(1L);
        mapper.insert(req);
        return req;
    }

    @Transactional
    public SysSmsTemplate update(Long id, SysSmsTemplate req) {
        SysSmsTemplate cur = get(id);
        if (req.getName() != null) cur.setName(req.getName());
        if (req.getChannel() != null) cur.setChannel(req.getChannel());
        if (req.getTarget() != null) cur.setTarget(req.getTarget());
        if (req.getBody() != null) cur.setBody(req.getBody());
        if (req.getEnabled() != null) cur.setEnabled(req.getEnabled());
        cur.setUpdatedAt(OffsetDateTime.now());
        mapper.updateById(cur);
        return cur;
    }

    @Transactional
    public void delete(Long id) {
        if (mapper.selectById(id) == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        mapper.deleteById(id);
    }

    /** mustache 风格 {{key}} 占位渲染 */
    public String render(String template, Map<String, ?> vars) {
        if (template == null) return "";
        Matcher m = PLACEHOLDER.matcher(template);
        StringBuilder sb = new StringBuilder();
        while (m.find()) {
            String k = m.group(1);
            Object v = vars == null ? null : vars.get(k);
            m.appendReplacement(sb, Matcher.quoteReplacement(v == null ? "" : v.toString()));
        }
        m.appendTail(sb);
        return sb.toString();
    }
}
