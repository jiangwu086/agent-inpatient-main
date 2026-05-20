package cn.chocwell.inpatient.his;

import cn.chocwell.inpatient.his.adapter.HisPushResult;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class HisPushResultTest {

    @Test
    void okBuildsSuccessResult() {
        HisPushResult r = HisPushResult.ok("HIS-1", "{}");
        assertTrue(r.isSuccess());
        assertEquals(200, r.getHttpStatus());
        assertEquals("HIS-1", r.getHisRefNo());
        assertNotNull(r.getOccurredAt());
    }

    @Test
    void failBuildsFailureResult() {
        HisPushResult r = HisPushResult.fail(500, "boom");
        assertFalse(r.isSuccess());
        assertEquals(500, r.getHttpStatus());
        assertEquals("boom", r.getErrorMessage());
    }
}
