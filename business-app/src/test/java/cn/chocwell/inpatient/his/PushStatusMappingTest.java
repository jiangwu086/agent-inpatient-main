package cn.chocwell.inpatient.his;

import cn.chocwell.inpatient.his.service.ConnectorPushService;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class PushStatusMappingTest {

    @Test
    void queuedToPending() {
        assertEquals("pending", ConnectorPushService.mapStatusToHisPushStatus("queued"));
        assertEquals("pending", ConnectorPushService.mapStatusToHisPushStatus("sending"));
    }

    @Test
    void ackedAndSent() {
        assertEquals("acked", ConnectorPushService.mapStatusToHisPushStatus("acked"));
        assertEquals("sent", ConnectorPushService.mapStatusToHisPushStatus("sent"));
    }

    @Test
    void retryingAndFailedToFailed() {
        assertEquals("failed", ConnectorPushService.mapStatusToHisPushStatus("retrying"));
        assertEquals("failed", ConnectorPushService.mapStatusToHisPushStatus("failed"));
    }

    @Test
    void deadStaysDead() {
        assertEquals("dead", ConnectorPushService.mapStatusToHisPushStatus("dead"));
    }

    @Test
    void nullToPending() {
        assertEquals("pending", ConnectorPushService.mapStatusToHisPushStatus(null));
        assertEquals("pending", ConnectorPushService.mapStatusToHisPushStatus("anything-weird"));
    }
}
