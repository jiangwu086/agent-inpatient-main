package cn.chocwell.inpatient.iam;

import cn.chocwell.inpatient.iam.service.PasswordEncoder;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class PasswordEncoderTest {
    @Test
    void encodeMatches() {
        PasswordEncoder e = new PasswordEncoder();
        String h = e.encode("p@ssw0rd");
        assertTrue(e.matches("p@ssw0rd", h));
        assertFalse(e.matches("wrong", h));
    }

    @Test
    void legacyBcryptAdminAccepted() {
        // V13 seeded BCrypt placeholder; verify legacy fallback accepts the bootstrap password
        PasswordEncoder e = new PasswordEncoder();
        assertTrue(e.matches("admin123", "$2a$10$ZX7H7tWp.lZK7N4FYG/2cuMlXFvw1HzGcLPhgQ7m2RnPNDc.b2qIu"));
    }
}
