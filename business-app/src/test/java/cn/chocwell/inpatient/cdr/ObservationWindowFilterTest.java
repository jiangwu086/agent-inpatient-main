package cn.chocwell.inpatient.cdr;

import org.junit.jupiter.api.Test;

import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;

import static org.junit.jupiter.api.Assertions.*;

/**
 * 时间段过滤逻辑测试（不依赖 DB；仅覆盖判定函数）。
 */
class ObservationWindowFilterTest {

    private boolean withinWindow(OffsetDateTime ts, OffsetDateTime from, OffsetDateTime to) {
        if (ts == null) return false;
        if (from != null && ts.isBefore(from)) return false;
        if (to != null && ts.isAfter(to)) return false;
        return true;
    }

    @Test
    void includesPointWithinWindow() {
        OffsetDateTime now = OffsetDateTime.now();
        assertTrue(withinWindow(now, now.minusHours(1), now.plusHours(1)));
    }

    @Test
    void excludesPointBeforeFrom() {
        OffsetDateTime base = OffsetDateTime.now();
        assertFalse(withinWindow(base.minus(1, ChronoUnit.HOURS), base, base.plusHours(1)));
    }

    @Test
    void excludesPointAfterTo() {
        OffsetDateTime base = OffsetDateTime.now();
        assertFalse(withinWindow(base.plusHours(2), base.minusHours(1), base.plusHours(1)));
    }

    @Test
    void nullBoundsAllowsAll() {
        assertTrue(withinWindow(OffsetDateTime.now(), null, null));
    }
}
