package cn.chocwell.inpatient.cohort;

import cn.chocwell.inpatient.cohort.dto.CohortDetailDto;
import cn.chocwell.inpatient.cohort.dto.CohortDto;
import cn.chocwell.inpatient.cohort.dto.CohortRunDto;
import cn.chocwell.inpatient.cohort.dto.CohortSnapshotDto;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class CohortDtoTest {

    @Test
    void cohortDtoBasicAccessors() {
        CohortDto d = new CohortDto();
        d.setId(1L);
        d.setName("CKD 抗菌药使用");
        d.setType("dynamic");
        d.setVisibility("department");
        d.setRiskDistribution(Map.of("high", 5, "medium", 10));
        d.setMemberCount(15);

        assertEquals(1L, d.getId());
        assertEquals("CKD 抗菌药使用", d.getName());
        assertEquals("dynamic", d.getType());
        assertEquals("department", d.getVisibility());
        assertEquals(15, d.getMemberCount());
        assertEquals(2, d.getRiskDistribution().size());
    }

    @Test
    void cohortDetailExtendsCohortDto() {
        CohortDetailDto d = new CohortDetailDto();
        d.setId(2L);
        d.setName("test");

        CohortSnapshotDto snap = new CohortSnapshotDto();
        snap.setCohortId(2L);
        snap.setMemberCount(7);
        d.setLatestSnapshot(snap);
        d.setConditions(List.of());

        assertEquals(2L, d.getId());
        assertEquals(7, d.getLatestSnapshot().getMemberCount());
        assertTrue(d.getConditions().isEmpty());
    }

    @Test
    void cohortRunDtoAccessors() {
        CohortRunDto r = new CohortRunDto();
        r.setId(1L);
        r.setCohortId(2L);
        r.setStatus("running");
        r.setMembersTotal(20);
        r.setSuccessCount(15);
        r.setFailedCount(2);
        r.setAttentionCount(3);

        assertEquals("running", r.getStatus());
        assertEquals(20, r.getMembersTotal());
        assertEquals(15, r.getSuccessCount());
        assertEquals(2, r.getFailedCount());
        assertEquals(3, r.getAttentionCount());
    }
}
