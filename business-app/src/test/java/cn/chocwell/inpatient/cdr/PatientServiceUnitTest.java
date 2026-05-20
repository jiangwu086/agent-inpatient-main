package cn.chocwell.inpatient.cdr;

import cn.chocwell.inpatient.cdr.service.PatientService;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;

import static org.junit.jupiter.api.Assertions.*;

class PatientServiceUnitTest {

    @Test
    void calcAgeFromBirthDate() {
        LocalDate birth = LocalDate.now(ZoneOffset.UTC).minusYears(45).minusMonths(2);
        Integer age = PatientService.calcAge(birth);
        assertNotNull(age);
        assertTrue(age >= 45 && age <= 46);
    }

    @Test
    void calcAgeNullSafe() {
        assertNull(PatientService.calcAge(null));
    }

    @Test
    void calcLosForOngoingEncounter() {
        OffsetDateTime admitted = OffsetDateTime.now().minusDays(7);
        Integer los = PatientService.calcLos(admitted, null);
        assertNotNull(los);
        assertTrue(los == 6 || los == 7);
    }

    @Test
    void calcLosForDischargedEncounter() {
        OffsetDateTime admitted = OffsetDateTime.now().minusDays(10);
        OffsetDateTime discharged = OffsetDateTime.now().minusDays(3);
        Integer los = PatientService.calcLos(admitted, discharged);
        assertEquals(7, los);
    }

    @Test
    void calcLosNullAdmitted() {
        assertNull(PatientService.calcLos(null, null));
    }
}
