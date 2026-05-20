package cn.chocwell.inpatient.settings;

import cn.chocwell.inpatient.settings.util.CryptoUtil;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class CryptoUtilTest {

    private final CryptoUtil crypto = new CryptoUtil("test-master-key-please-32-bytes-long");

    @Test
    void encryptDecryptRoundTrip() {
        String plain = "smtp-password-Su!per$ecret";
        String enc = crypto.encrypt(plain);
        assertTrue(crypto.isEncrypted(enc));
        assertTrue(enc.startsWith(CryptoUtil.PREFIX));
        assertNotEquals(plain, enc);
        assertEquals(plain, crypto.decrypt(enc));
    }

    @Test
    void doubleEncryptIsIdempotent() {
        String enc1 = crypto.encrypt("hello");
        String enc2 = crypto.encrypt(enc1);
        assertEquals(enc1, enc2);
    }

    @Test
    void maskHidesValue() {
        assertEquals("****", crypto.mask("ab"));
        assertEquals("ab****yz", crypto.mask("abcxyz"));
        assertEquals("******", crypto.mask(crypto.encrypt("secret")));
    }

    @Test
    void decryptOfPlainReturnsAsIs() {
        assertEquals("plain", crypto.decrypt("plain"));
        assertNull(crypto.decrypt(null));
        assertEquals("", crypto.decrypt(""));
    }
}
