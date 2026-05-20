package cn.chocwell.inpatient.settings;

import cn.chocwell.inpatient.settings.service.LicenseService;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class LicenseHashTest {

    @Test
    void hashIsDeterministic() {
        String a = LicenseService.hash("CHOCWELL-LIC-2026-A1B2");
        String b = LicenseService.hash("CHOCWELL-LIC-2026-A1B2");
        assertEquals(a, b);
        assertEquals(64, a.length());
    }

    @Test
    void hashIsDifferentForDifferentKeys() {
        assertNotEquals(LicenseService.hash("A"), LicenseService.hash("B"));
    }
}
