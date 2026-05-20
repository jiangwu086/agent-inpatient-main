package cn.chocwell.inpatient.iam;

import cn.chocwell.inpatient.common.web.JwtService;
import io.jsonwebtoken.Claims;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class JwtServiceTest {
    @Test
    void issueAndParse() {
        JwtService j = new JwtService("test-secret-key-with-enough-length-32bytes!!", 3600);
        String token = j.issue(42L, "alice", "sid-1", null);
        Claims c = j.parse(token);
        assertEquals(42L, c.get("uid", Long.class));
        assertEquals("alice", c.get("usr", String.class));
        assertEquals("sid-1", c.get("sid", String.class));
        assertNotNull(c.getId());
    }
}
