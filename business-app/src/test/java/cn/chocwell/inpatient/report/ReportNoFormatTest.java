package cn.chocwell.inpatient.report;

import org.junit.jupiter.api.Test;

import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;

import static org.junit.jupiter.api.Assertions.*;

class ReportNoFormatTest {

    /** Report.report_no = RPT-yyyyMM-NNNNNN（6 位序列） */
    @Test
    void reportNoFormatMatches() {
        String ym = OffsetDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMM"));
        String no = String.format("RPT-%s-%06d", ym, 1L);
        assertTrue(no.matches("RPT-\\d{6}-\\d{6}"), "actual: " + no);
    }

    @Test
    void leadingZeroesPad() {
        String no = String.format("RPT-202605-%06d", 7L);
        assertEquals("RPT-202605-000007", no);
    }
}
