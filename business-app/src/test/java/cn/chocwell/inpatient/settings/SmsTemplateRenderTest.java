package cn.chocwell.inpatient.settings;

import cn.chocwell.inpatient.settings.service.SmsTemplateService;
import org.junit.jupiter.api.Test;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class SmsTemplateRenderTest {

    private final SmsTemplateService svc = new SmsTemplateService(null);

    @Test
    void renderSubstitutesPlaceholders() {
        String tpl = "尊敬的 {{ name }}，您的验证码是 {{code}}，5 分钟内有效。";
        String out = svc.render(tpl, Map.of("name", "张医生", "code", "123456"));
        assertEquals("尊敬的 张医生，您的验证码是 123456，5 分钟内有效。", out);
    }

    @Test
    void renderHandlesMissingValues() {
        String tpl = "Hi {{user}}, your task {{task}} is ready.";
        String out = svc.render(tpl, Map.of("user", "pharmacist"));
        assertEquals("Hi pharmacist, your task  is ready.", out);
    }

    @Test
    void renderHandlesNullTemplate() {
        assertEquals("", svc.render(null, Map.of()));
    }
}
