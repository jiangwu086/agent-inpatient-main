package cn.chocwell.inpatient.connector;

import cn.chocwell.inpatient.connector.dto.ConnectorConfigDto;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class ConnectorConfigDtoTest {
    private final ObjectMapper om = new ObjectMapper();

    @Test
    void dbConfigRoundTrip() throws Exception {
        String json = "{\"dbConfig\":{\"host\":\"10.10.5.32\",\"port\":5432,\"database\":\"his_prod\",\"schema\":\"public\",\"username\":\"reader\",\"sslMode\":\"require\"}}";
        ConnectorConfigDto cfg = om.readValue(json, ConnectorConfigDto.class);
        assertNotNull(cfg.getDbConfig());
        assertEquals("10.10.5.32", cfg.getDbConfig().getHost());
        assertEquals(5432, cfg.getDbConfig().getPort());
        assertEquals("require", cfg.getDbConfig().getSslMode());
    }

    @Test
    void hl7ConfigRoundTrip() throws Exception {
        String json = "{\"hl7Config\":{\"listenHost\":\"0.0.0.0\",\"listenPort\":2575,\"encoding\":\"UTF-8\",\"ackMode\":\"AL\"}}";
        ConnectorConfigDto cfg = om.readValue(json, ConnectorConfigDto.class);
        assertNotNull(cfg.getHl7Config());
        assertEquals(2575, cfg.getHl7Config().getListenPort());
        assertEquals("AL", cfg.getHl7Config().getAckMode());
    }

    @Test
    void webhookConfigRoundTrip() throws Exception {
        String json = "{\"webhookConfig\":{\"path\":\"/api/x\",\"secret\":\"s\",\"signatureHeader\":\"X-Sig\"}}";
        ConnectorConfigDto cfg = om.readValue(json, ConnectorConfigDto.class);
        assertNotNull(cfg.getWebhookConfig());
        assertEquals("X-Sig", cfg.getWebhookConfig().getSignatureHeader());
    }

    @Test
    void fileConfigRoundTrip() throws Exception {
        String json = "{\"fileConfig\":{\"watchDir\":\"/data/in\",\"pattern\":\"*.csv\",\"pollIntervalSec\":60,\"archiveDir\":\"/data/done\"}}";
        ConnectorConfigDto cfg = om.readValue(json, ConnectorConfigDto.class);
        assertNotNull(cfg.getFileConfig());
        assertEquals(60, cfg.getFileConfig().getPollIntervalSec());
    }
}
