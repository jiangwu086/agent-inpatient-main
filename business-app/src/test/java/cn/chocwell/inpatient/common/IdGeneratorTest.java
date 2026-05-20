package cn.chocwell.inpatient.common;

import cn.chocwell.inpatient.common.util.IdGenerator;
import org.junit.jupiter.api.Test;

import java.util.HashSet;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class IdGeneratorTest {
    @Test
    void idsAreMonotonicAndUnique() {
        IdGenerator g = new IdGenerator();
        Set<Long> ids = new HashSet<>();
        long prev = 0;
        for (int i = 0; i < 5000; i++) {
            long id = g.nextId();
            assertTrue(id > prev, "id should be monotonic");
            prev = id;
            ids.add(id);
        }
        assertEquals(5000, ids.size());
    }
}
