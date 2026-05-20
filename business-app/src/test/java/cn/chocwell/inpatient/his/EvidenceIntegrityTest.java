package cn.chocwell.inpatient.his;

import cn.chocwell.inpatient.his.entity.PrescriptionSignoff;
import cn.chocwell.inpatient.his.service.EvidenceBundleService;
import org.junit.jupiter.api.Test;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

/**
 * 测试证据链完整性重算逻辑（不依赖 DB，只看 recheckIntegrity 行为）。
 */
class EvidenceIntegrityTest {

    private final EvidenceBundleService svc = new EvidenceBundleService(null, null, null, null);

    @Test
    void allHashesPresentMeansVerifiable() {
        PrescriptionSignoff s = new PrescriptionSignoff();
        s.setAiSignHash("abc");
        s.setPharmacistSignHash("def");
        s.setPharmacistSsoTicketEnc("enc:xx");
        s.setPhysicianSignHash("ghi");
        s.setPhysicianSsoTicketEnc("enc:yy");
        Map<String, Object> r = svc.recheckIntegrity(s);
        assertEquals(Boolean.TRUE, r.get("aiOk"));
        assertEquals(Boolean.TRUE, r.get("pharmacistVerifiable"));
        assertEquals(Boolean.TRUE, r.get("physicianVerifiable"));
    }

    @Test
    void missingTicketEncMarkedUnverifiable() {
        PrescriptionSignoff s = new PrescriptionSignoff();
        s.setAiSignHash("abc");
        s.setPharmacistSignHash("def");
        // pharmacist ticket_enc null
        s.setPhysicianSignHash("ghi");
        s.setPhysicianSsoTicketEnc("enc:yy");
        Map<String, Object> r = svc.recheckIntegrity(s);
        assertEquals(Boolean.FALSE, r.get("pharmacistVerifiable"));
        assertEquals(Boolean.TRUE, r.get("physicianVerifiable"));
    }

    @Test
    void buildAndArchiveReturnsUri() {
        String uri = svc.buildAndArchive(42L);
        assertNotNull(uri);
        assertTrue(uri.startsWith("minio://"));
        assertTrue(uri.contains("42"));
    }
}
