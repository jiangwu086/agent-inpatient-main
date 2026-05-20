package cn.chocwell.inpatient.message;

import cn.chocwell.inpatient.message.service.MessageService;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class MessageSendRequestTest {

    @Test
    void sendRequestFactoryFillsCategoryAndDefaults() {
        MessageService.SendMessageRequest r = MessageService.SendMessageRequest.of(
                "alert", 1001L, "重要告警", "审方拦截 1 条"
        );
        assertEquals("alert", r.category);
        assertEquals(1001L, r.recipientId);
        assertEquals("重要告警", r.title);
        assertEquals("审方拦截 1 条", r.summary);
        // 没有 CurrentUser 时回退为系统
        assertEquals("系统", r.senderName);
        assertNull(r.senderId);
        // priority 默认值发生在 service.send 里，DTO 此处仍为 null
        assertNull(r.priority);
    }
}
