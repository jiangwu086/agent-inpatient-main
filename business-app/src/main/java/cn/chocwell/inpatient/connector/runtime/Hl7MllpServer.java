package cn.chocwell.inpatient.connector.runtime;

import cn.chocwell.inpatient.common.util.IdGenerator;
import cn.chocwell.inpatient.connector.entity.ConnectorEndpoint;
import cn.chocwell.inpatient.connector.entity.ConnectorSource;
import cn.chocwell.inpatient.connector.mapper.ConnectorEndpointMapper;
import cn.chocwell.inpatient.connector.mapper.ConnectorSourceMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.OffsetDateTime;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * HL7 MLLP TCP 监听器。
 *
 * MLLP 帧格式：
 *   START (0x0B) | message body | END_BLOCK (0x1C) | CR (0x0D)
 *
 * 每个 source_type='hl7_mllp' 的 Connector 占一个端口（webhookConfig.mllpPort，或 hl7Config.port）。
 * 启动时扫一次，运行中每分钟 reconcile：新增 active connector 起 server，被停用的关掉。
 *
 * 一连接一线程（医院 LIS 连接数都很少，几十到几百峰值，单线程就够；高并发再切 NIO）。
 */
@Component
public class Hl7MllpServer {
    private static final Logger log = LoggerFactory.getLogger(Hl7MllpServer.class);
    private static final byte VT = 0x0B;
    private static final byte FS = 0x1C;
    private static final byte CR = 0x0D;
    private static final long DEDUP_WINDOW_SEC = 86_400L;

    private final ConnectorSourceMapper connectorMapper;
    private final ConnectorEndpointMapper endpointMapper;
    private final Hl7v2Parser parser;
    private final MappingExecutor mapper;
    private final CdrWriter cdr;
    private final CdrDispatcher dispatcher;
    private final JdbcTemplate jdbc;
    private final IdGenerator idGen;
    private final ObjectMapper json = new ObjectMapper();

    private final ConcurrentHashMap<Long, Listener> listeners = new ConcurrentHashMap<>();
    private final ExecutorService acceptorPool = Executors.newCachedThreadPool(r -> {
        Thread t = new Thread(r, "hl7-mllp-acceptor");
        t.setDaemon(true);
        return t;
    });

    public Hl7MllpServer(ConnectorSourceMapper connectorMapper,
                         ConnectorEndpointMapper endpointMapper,
                         Hl7v2Parser parser,
                         MappingExecutor mapper,
                         CdrWriter cdr,
                         CdrDispatcher dispatcher,
                         JdbcTemplate jdbc,
                         IdGenerator idGen) {
        this.connectorMapper = connectorMapper;
        this.endpointMapper = endpointMapper;
        this.parser = parser;
        this.mapper = mapper;
        this.cdr = cdr;
        this.dispatcher = dispatcher;
        this.jdbc = jdbc;
        this.idGen = idGen;
    }

    @PostConstruct
    public void start() {
        // 启动时延迟一次 reconcile，让 Flyway 跑完
        new Thread(() -> {
            try { Thread.sleep(5_000); reconcile(); }
            catch (InterruptedException ignore) {}
        }, "hl7-mllp-bootstrap").start();
    }

    @PreDestroy
    public void shutdown() {
        for (Listener l : listeners.values()) l.stop();
        listeners.clear();
        acceptorPool.shutdownNow();
    }

    @Scheduled(fixedDelay = 60_000L, initialDelay = 90_000L)
    public void reconcile() {
        try {
            List<ConnectorSource> wanted = connectorMapper.selectList(
                new QueryWrapper<ConnectorSource>().eq("source_type", "hl7_mllp").isNull("deleted_at"));
            java.util.Set<Long> alive = new java.util.HashSet<>();
            for (ConnectorSource c : wanted) {
                if (c.getStatus() != null && !"active".equalsIgnoreCase(c.getStatus())) continue;
                Integer port = readPort(c.getId());
                if (port == null) continue;
                alive.add(c.getId());
                Listener cur = listeners.get(c.getId());
                if (cur != null && cur.port == port) continue;
                if (cur != null) cur.stop();
                startListener(c, port);
            }
            // 关掉已经不该跑的
            for (Long id : new java.util.ArrayList<>(listeners.keySet())) {
                if (!alive.contains(id)) {
                    Listener gone = listeners.remove(id);
                    if (gone != null) gone.stop();
                }
            }
        } catch (Exception e) {
            log.warn("[mllp] reconcile failed: {}", e.getMessage());
        }
    }

    private Integer readPort(Long connectorId) {
        try {
            String cfg = jdbc.queryForObject(
                "SELECT config_json::text FROM connector_source WHERE id = ?",
                String.class, connectorId);
            if (cfg == null) return null;
            JsonNode root = json.readTree(cfg);
            JsonNode hl7 = root.get("hl7Config");
            JsonNode use = (hl7 != null && hl7.isObject()) ? hl7 : root;
            JsonNode p = use.get("mllpPort");
            if (p == null) p = use.get("port");
            if (p == null || !p.isInt()) return null;
            return p.asInt();
        } catch (Exception e) { return null; }
    }

    private void startListener(ConnectorSource conn, int port) {
        try {
            ServerSocket socket = new ServerSocket(port);
            Listener l = new Listener(conn.getId(), conn.getCode(), port, socket);
            listeners.put(conn.getId(), l);
            acceptorPool.submit(l::loop);
            log.info("[mllp] connector#{} ({}) listening on :{}", conn.getId(), conn.getCode(), port);
        } catch (IOException e) {
            log.warn("[mllp] bind :{} failed for connector#{}: {}", port, conn.getId(), e.getMessage());
        }
    }

    // ============================== 单个监听器 ==============================
    private class Listener {
        final Long connectorId;
        final String connectorCode;
        final int port;
        final ServerSocket server;
        volatile boolean running = true;

        Listener(Long id, String code, int port, ServerSocket s) {
            this.connectorId = id; this.connectorCode = code; this.port = port; this.server = s;
        }

        void loop() {
            while (running) {
                try {
                    Socket conn = server.accept();
                    conn.setSoTimeout(60_000);
                    acceptorPool.submit(() -> handle(conn));
                } catch (IOException e) {
                    if (running) log.warn("[mllp] accept :{} failed: {}", port, e.getMessage());
                }
            }
        }

        void stop() {
            running = false;
            try { server.close(); } catch (Exception ignore) {}
            log.info("[mllp] connector#{} :{} stopped", connectorId, port);
        }

        void handle(Socket sock) {
            try (Socket s = sock;
                 InputStream in = s.getInputStream();
                 OutputStream out = s.getOutputStream()) {
                while (true) {
                    String msg = readMllpFrame(in);
                    if (msg == null) break;
                    String ack = processMessage(msg);
                    writeMllpFrame(out, ack);
                }
            } catch (Exception e) {
                log.debug("[mllp] connection closed: {}", e.getMessage());
            }
        }

        String processMessage(String msg) {
            try {
                ObjectNode parsed = parser.parse(msg);
                String controlId = textAt(parsed.get("MSH"), "10");
                String rawHash = sha256Hex(msg);

                // 去重（24h 窗口内同 hash 跳过）
                Integer dup = jdbc.queryForObject(
                    "SELECT COUNT(*) FROM raw_event WHERE source_id = ? AND raw_hash = ? " +
                    " AND received_at > now() - (? || ' seconds')::interval",
                    Integer.class, connectorId, rawHash, DEDUP_WINDOW_SEC);
                if (dup != null && dup > 0) {
                    return parser.buildAck(parsed, true, "deduped");
                }

                Long eventId = idGen.nextId();
                OffsetDateTime now = OffsetDateTime.now();
                String eventType = textAt(parsed.get("MSH"), "9");
                jdbc.update(
                    "INSERT INTO raw_event (id, source_id, event_type, raw_payload, raw_hash, received_at) " +
                    "VALUES (?, ?, ?, ?::jsonb, ?, ?)",
                    eventId, connectorId, nz(eventType, "HL7"),
                    parsed.toString(), rawHash, now);

                ConnectorEndpoint ep = resolveEndpoint(connectorId);
                int rowsWritten = 0;
                if (ep != null && ep.getMappingId() != null) {
                    List<MappingExecutor.FieldRule> rules = loadMappingRules(ep.getMappingId());
                    ObjectNode mapped = mapper.apply(parsed, rules);
                    rowsWritten = writeToCdr(ep.getResourceType(), connectorCode, parsed, mapped);
                }
                jdbc.update("UPDATE raw_event SET process_status='processed', processed_at = ? " +
                            "WHERE id = ? AND received_at = ?", OffsetDateTime.now(), eventId, now);

                logEvent(connectorId, "hl7_mllp", true, "rows=" + rowsWritten + " controlId=" + controlId, eventId);
                return parser.buildAck(parsed, true, null);
            } catch (Exception e) {
                log.warn("[mllp] process failed: {}", e.getMessage());
                logEvent(connectorId, "hl7_mllp", false, "process failed: " + e.getMessage(), null);
                // 解析失败也尝试拼一个最小 ACK
                return "MSH|^~\\&|AGENT|CHOCWELL|||" +
                       java.time.LocalDateTime.now().format(java.time.format.DateTimeFormatter.ofPattern("yyyyMMddHHmmss")) +
                       "||ACK|||2.5\rMSA|AE||" + e.getMessage().replace('|', ' ') + "\r";
            }
        }
    }

    // ============================== MLLP I/O ==============================

    private String readMllpFrame(InputStream in) throws IOException {
        // 跳过 noise 直到 0x0B
        int b;
        do {
            b = in.read();
            if (b == -1) return null;
        } while (b != VT);
        ByteArrayOutputStream buf = new ByteArrayOutputStream();
        while (true) {
            b = in.read();
            if (b == -1) return null;
            if (b == FS) {
                int cr = in.read();
                if (cr != CR) {
                    // 容错：有些实现少了 CR
                }
                return buf.toString(StandardCharsets.UTF_8);
            }
            buf.write(b);
            if (buf.size() > 1_048_576) throw new IOException("HL7 frame > 1MB, abort");
        }
    }

    private void writeMllpFrame(OutputStream out, String body) throws IOException {
        out.write(VT);
        out.write(body.getBytes(StandardCharsets.UTF_8));
        out.write(FS);
        out.write(CR);
        out.flush();
    }

    // ============================== shared with WebhookReceiver ==============================

    private ConnectorEndpoint resolveEndpoint(Long connectorId) {
        List<ConnectorEndpoint> eps = endpointMapper.selectList(
            new QueryWrapper<ConnectorEndpoint>().eq("connector_id", connectorId).eq("enabled", true)
                .orderByAsc("sort_order"));
        return eps.isEmpty() ? null : eps.get(0);
    }

    private List<MappingExecutor.FieldRule> loadMappingRules(Long mappingId) {
        return jdbc.query(
            "SELECT source_field, target_field, rule_type, transformation, default_value " +
            "FROM connector_mapping_field WHERE mapping_id = ? ORDER BY sort_order",
            ps -> ps.setLong(1, mappingId),
            (rs, i) -> new MappingExecutor.FieldRule(
                rs.getString("source_field"), rs.getString("target_field"),
                rs.getString("rule_type"), rs.getString("transformation"), rs.getString("default_value")));
    }

    private int writeToCdr(String resourceType, String sourceSystem, JsonNode raw, ObjectNode mapped) {
        if (resourceType == null) return 0;
        if (mapped != null && mapped.has("__skipped")) return 0;   // filter 规则跳过
        String src = pickSourceId(raw, mapped);
        if (src == null) return 0;
        return dispatcher.dispatch(resourceType, sourceSystem, src, mapped);
    }

    private String pickSourceId(JsonNode raw, ObjectNode mapped) {
        if (mapped.has("id")) return mapped.get("id").asText();
        JsonNode pid = mapped.path("patient").path("id");
        if (!pid.isMissingNode() && !pid.isNull()) return pid.asText();
        // HL7：取 PID-3.1（病人 ID）或 OBR-3（订单号）
        JsonNode pidSeg = raw.path("PID").path("3");
        if (pidSeg.isObject() && pidSeg.path("1").isTextual()) return pidSeg.path("1").asText();
        if (pidSeg.isTextual()) return pidSeg.asText();
        return null;
    }

    private String textAt(JsonNode node, String key) {
        if (node == null) return null;
        JsonNode v = node.path(key);
        if (v.isTextual()) return v.asText();
        if (v.isObject() && v.path("1").isTextual()) return v.path("1").asText();
        return null;
    }

    private String sha256Hex(String s) {
        try {
            return HexFormat.of().formatHex(
                MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) { return ""; }
    }

    private String nz(String s, String d) { return s == null || s.isBlank() ? d : s; }

    private void logEvent(Long connectorId, String evType, boolean ok, String msg, Long eventId) {
        try {
            jdbc.update(
                "INSERT INTO connector_event_log (connector_id, ts, level, event_type, message, raw_payload) " +
                "VALUES (?, ?, ?, ?, ?, ?::jsonb)",
                connectorId, OffsetDateTime.now(),
                ok ? "info" : "warning", evType, msg,
                "{\"eventId\":" + (eventId == null ? "null" : eventId) + "}");
        } catch (Exception ignore) {}
    }
}
