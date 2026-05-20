package cn.chocwell.inpatient.his;

import cn.chocwell.inpatient.his.service.SsoSignService;
import cn.chocwell.inpatient.settings.util.CryptoUtil;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class SsoSignServiceTest {

    private final CryptoUtil crypto = new CryptoUtil("test-master-key-please-32-bytes-long");
    private final SsoSignService svc = new SsoSignService(crypto);

    @Test
    void hashIsConsistentForSameInput() {
        String iso = "2026-05-20T10:00:00Z";
        String h1 = svc.sign("tk-123", "approve|备注", iso);
        String h2 = svc.sign("tk-123", "approve|备注", iso);
        assertEquals(h1, h2);
        assertEquals(64, h1.length()); // SHA-256 hex
    }

    @Test
    void hashDiffersIfTicketOrPayloadOrTsChanges() {
        String iso = "2026-05-20T10:00:00Z";
        String base = svc.sign("tk-123", "approve|备注", iso);
        assertNotEquals(base, svc.sign("tk-999", "approve|备注", iso));
        assertNotEquals(base, svc.sign("tk-123", "reject|备注", iso));
        assertNotEquals(base, svc.sign("tk-123", "approve|备注", "2026-05-20T10:00:01Z"));
    }

    @Test
    void encryptTicketRoundTrip() {
        String enc = svc.encryptTicket("tk-secret");
        assertNotNull(enc);
        assertTrue(enc.startsWith(CryptoUtil.PREFIX));
        assertEquals("tk-secret", svc.decryptTicket(enc));
    }

    @Test
    void verifyMatchesSign() {
        String iso = "2026-05-20T10:00:00Z";
        String h = svc.sign("tk", "payload", iso);
        assertTrue(svc.verify(h, "tk", "payload", iso));
        assertFalse(svc.verify(h, "tk", "payload-modified", iso));
        assertFalse(svc.verify(h, "tk-other", "payload", iso));
    }

    @Test
    void nullPayloadIsSafe() {
        String h = svc.sign(null, null, "ts");
        assertEquals(64, h.length());
    }
}
