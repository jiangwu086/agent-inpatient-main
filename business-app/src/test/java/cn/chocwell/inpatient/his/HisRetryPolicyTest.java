package cn.chocwell.inpatient.his;

import cn.chocwell.inpatient.his.service.HisRetryPolicy;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.OffsetDateTime;

import static org.junit.jupiter.api.Assertions.*;

class HisRetryPolicyTest {

    @Test
    void defaultIntervalsAre5Levels() {
        HisRetryPolicy p = new HisRetryPolicy(5, "60,300,1800,7200,43200");
        assertEquals(5, p.getMaxRetries());
        assertEquals(5, p.getIntervalsSec().size());
        assertEquals(60, p.getIntervalsSec().get(0));
        assertEquals(43200, p.getIntervalsSec().get(4));
    }

    @Test
    void shouldGoDeadAtMax() {
        HisRetryPolicy p = new HisRetryPolicy(5, "60,300,1800,7200,43200");
        assertFalse(p.shouldGoDead(4));
        assertTrue(p.shouldGoDead(5));
        assertTrue(p.shouldGoDead(99));
    }

    @Test
    void nextRetryUsesExpBackoff() {
        HisRetryPolicy p = new HisRetryPolicy(5, "60,300,1800,7200,43200");
        OffsetDateTime t1 = p.computeNextRetryAt(0);
        OffsetDateTime t2 = p.computeNextRetryAt(2);
        assertTrue(Duration.between(OffsetDateTime.now(), t1).getSeconds() >= 59);
        assertTrue(Duration.between(OffsetDateTime.now(), t1).getSeconds() <= 65);
        // 第 3 次（idx=2）= 1800s
        long s = Duration.between(OffsetDateTime.now(), t2).getSeconds();
        assertTrue(s >= 1795 && s <= 1810);
    }

    @Test
    void outOfRangeClampsToLast() {
        HisRetryPolicy p = new HisRetryPolicy(5, "60,300");
        OffsetDateTime t = p.computeNextRetryAt(10);
        long s = Duration.between(OffsetDateTime.now(), t).getSeconds();
        assertTrue(s >= 295 && s <= 310);
    }

    @Test
    void blankCsvFallsBackToDefaults() {
        HisRetryPolicy p = new HisRetryPolicy(5, "");
        assertEquals(5, p.getIntervalsSec().size());
        assertEquals(60, p.getIntervalsSec().get(0));
    }
}
