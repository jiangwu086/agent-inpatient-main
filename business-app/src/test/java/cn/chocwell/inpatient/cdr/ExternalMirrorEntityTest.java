package cn.chocwell.inpatient.cdr;

import cn.chocwell.inpatient.cdr.entity.*;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;

import static org.junit.jupiter.api.Assertions.*;

class ExternalMirrorEntityTest {

    @Test
    void wardStatusDailyHoldsAllFields() {
        WardStatusDaily w = new WardStatusDaily();
        w.setDeptId(101L);
        w.setDeptName("心血管内科");
        w.setWardCode("CARD-01");
        w.setDate(LocalDate.of(2026, 5, 20));
        w.setTotalBeds(60);
        w.setOccupiedBeds(57);
        w.setOccupancyPct(new BigDecimal("0.9500"));
        w.setIcuPatients(3);
        w.setAvgLosDay(new BigDecimal("6.40"));
        w.setSourceSystem("HIS");

        assertEquals(101L, w.getDeptId());
        assertEquals("CARD-01", w.getWardCode());
        assertEquals(57, w.getOccupiedBeds());
        assertEquals(new BigDecimal("0.9500"), w.getOccupancyPct());
        assertEquals(3, w.getIcuPatients());
    }

    @Test
    void businessVolumeKeyedByDateAndSource() {
        BusinessVolumeDaily v = new BusinessVolumeDaily();
        v.setDate(LocalDate.of(2026, 5, 20));
        v.setSource("his_surgery");
        v.setCountValue(42);
        v.setAmountCents(123_456L);

        assertEquals("his_surgery", v.getSource());
        assertEquals(42, v.getCountValue());
        assertEquals(123_456L, v.getAmountCents());
    }

    @Test
    void securityEventMirrorHoldsSeverity() {
        SecurityEventMirror s = new SecurityEventMirror();
        s.setOccurredAt(OffsetDateTime.now());
        s.setEventType("brute_force");
        s.setSeverity("critical");
        s.setSource("waf");
        s.setIp("10.0.0.5");
        s.setDescription("多次失败登录");

        assertEquals("critical", s.getSeverity());
        assertEquals("waf", s.getSource());
        assertEquals("brute_force", s.getEventType());
    }

    @Test
    void complianceEventCarriesDetailJson() {
        ComplianceEvent c = new ComplianceEvent();
        c.setDate(LocalDate.now());
        c.setCategory("antibiotic_rational");
        c.setPassed(false);
        c.setCountValue(5);
        c.setDetailJson("{\"violations\":5}");
        assertFalse(c.getPassed());
        assertTrue(c.getDetailJson().contains("violations"));
    }

    @Test
    void financeDrugRevenueCentralizedFlag() {
        FinanceDrugRevenue r = new FinanceDrugRevenue();
        r.setDate(LocalDate.now());
        r.setDrugName("头孢哌酮舒巴坦");
        r.setAtcCode("J01DD62");
        r.setIsCentralized(true);
        r.setRevenueCents(5_000_00L);
        assertTrue(r.getIsCentralized());
        assertEquals(500_000L, r.getRevenueCents());
    }
}
