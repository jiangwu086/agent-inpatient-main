package cn.chocwell.inpatient;

import org.junit.jupiter.api.Test;

/**
 * Sanity test: ensure compile + basic classloading without bringing up Spring context (which would
 * require Postgres + Redis). Real Spring integration tests should run inside docker-compose env.
 */
class BusinessAppApplicationTest {
    @Test
    void smoke() {
        // intentionally empty
    }
}
