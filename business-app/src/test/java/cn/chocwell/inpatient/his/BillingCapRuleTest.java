package cn.chocwell.inpatient.his;

import cn.chocwell.inpatient.his.service.BillingCapRule;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.*;

class BillingCapRuleTest {

    @Test
    void within30DaysWithinCap() {
        LocalDate adm = LocalDate.of(2026, 5, 1);
        LocalDate today = LocalDate.of(2026, 5, 10);
        BillingCapRule.Outcome r = BillingCapRule.evaluate(adm, today, 4500L, 1500L);
        assertEquals("within_cap", r.getStatus());
        assertEquals(1500L, r.getAllowedCents());
    }

    @Test
    void within30DaysExceeded() {
        LocalDate adm = LocalDate.of(2026, 5, 1);
        LocalDate today = LocalDate.of(2026, 5, 7);
        // 已收 9000 cents (=90 元)，再收 1500 → 超出
        BillingCapRule.Outcome r = BillingCapRule.evaluate(adm, today, 9000L, 1500L);
        assertEquals("waived", r.getStatus());
        assertEquals(0L, r.getAllowedCents());
        assertNotNull(r.getReason());
    }

    @Test
    void within30DaysPartialAllowed() {
        LocalDate adm = LocalDate.of(2026, 5, 1);
        LocalDate today = LocalDate.of(2026, 5, 7);
        // 已收 8000 cents，再收 1500 → 部分允许 1000 cents
        BillingCapRule.Outcome r = BillingCapRule.evaluate(adm, today, 8000L, 1500L);
        assertEquals("exceeded", r.getStatus());
        assertEquals(1000L, r.getAllowedCents());
    }

    @Test
    void after30DaysHigherCap() {
        LocalDate adm = LocalDate.of(2026, 4, 1);
        LocalDate today = LocalDate.of(2026, 5, 10);  // 39 天
        BillingCapRule.Outcome r = BillingCapRule.evaluate(adm, today, 9000L, 1500L);
        assertEquals("within_cap", r.getStatus());
        assertEquals(1500L, r.getAllowedCents());
    }

    @Test
    void after30DaysExceedTotalCap() {
        LocalDate adm = LocalDate.of(2026, 4, 1);
        LocalDate today = LocalDate.of(2026, 5, 30); // 59 天
        BillingCapRule.Outcome r = BillingCapRule.evaluate(adm, today, 15000L, 1500L);
        assertEquals("waived", r.getStatus());
        assertEquals(0L, r.getAllowedCents());
    }

    @Test
    void nullAdmittedDateTreatedAsToday() {
        LocalDate today = LocalDate.of(2026, 5, 20);
        BillingCapRule.Outcome r = BillingCapRule.evaluate(null, today, 0L, 1500L);
        assertEquals("within_cap", r.getStatus());
        assertEquals(1500L, r.getAllowedCents());
    }
}
