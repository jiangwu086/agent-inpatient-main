package cn.chocwell.inpatient.connector.dto;

import com.fasterxml.jackson.databind.JsonNode;
import lombok.Data;

/**
 * Connector 联合配置（落 connector_source.config_json）。
 * 客户端按 sourceType 提交对应子配置即可，其余字段为 null。
 */
@Data
public class ConnectorConfigDto {
    /** db_pull */
    private DbConfig dbConfig;
    private String dbPullSql;

    /** hl7_mllp */
    private Hl7Config hl7Config;

    /** fhir_subscription */
    private FhirConfig fhirConfig;

    /** webhook */
    private WebhookConfig webhookConfig;

    /** file_watch */
    private FileConfig fileConfig;

    /** 容错：未明确归类的扩展 */
    private JsonNode extra;

    @Data
    public static class DbConfig {
        private String host;
        private Integer port;
        private String database;
        private String schema;
        private String username;
        private String sslMode;     // disable / require / verify-ca
    }

    @Data
    public static class Hl7Config {
        private String listenHost;
        private Integer listenPort;
        private String encoding;    // UTF-8 / GB18030
        private String ackMode;     // AL / AE / NE
    }

    @Data
    public static class FhirConfig {
        private String baseUrl;
        private String authType;    // none / basic / oauth2 / apikey
        private String subscriptionId;
        private java.util.List<String> resources;
    }

    @Data
    public static class WebhookConfig {
        private String path;
        private String secret;
        private String signatureHeader;
    }

    @Data
    public static class FileConfig {
        private String watchDir;
        private String pattern;
        private Integer pollIntervalSec;
        private String archiveDir;
    }
}
