package cn.chocwell.inpatient.connector.runtime;

import cn.chocwell.inpatient.common.util.IdGenerator;
import cn.chocwell.inpatient.connector.entity.ConnectorEndpoint;
import cn.chocwell.inpatient.connector.entity.ConnectorSource;
import cn.chocwell.inpatient.connector.mapper.ConnectorEndpointMapper;
import cn.chocwell.inpatient.connector.mapper.ConnectorSourceMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.security.MessageDigest;
import java.time.OffsetDateTime;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;

/**
 * file_watch 适配器：定时扫指定目录新文件 → 解析 → 落 raw_event + CDR → 归档。
 *
 * 支持格式（按 endpoint.extra_json.fileFormat 区分）：
 *   - json    : 单 JSON 对象 / 数组
 *   - jsonl   : 每行一个 JSON
 *   - csv     : 第一行表头，逗号分隔（GB18030/UTF-8 自动按 encoding 配置切）
 *   - hl7     : 文本 HL7 v2（多段 \r 分隔）
 *
 * 安全：
 *   - 文件路径强制在 connector.fileConfig.watchDir 之下，不允许 .. 穿越
 *   - 处理完按 fileConfig.archiveDir 移走；同名冲突追加时间戳
 *   - 单次扫描最多处理 100 个文件，避免大批量挂死
 *
 * 配置示例（connector_source.config_json.fileConfig）：
 *   { "watchDir":"/data/in", "archiveDir":"/data/archive", "pattern":"*.json",
 *     "encoding":"UTF-8", "fileFormat":"jsonl", "failedDir":"/data/failed" }
 */
@Component
public class FileWatchScanner {
    private static final Logger log = LoggerFactory.getLogger(FileWatchScanner.class);
    private static final int MAX_FILES_PER_TICK = 100;
    private static final long DEDUP_WINDOW_SEC = 86_400L;

    private final ConnectorSourceMapper connectorMapper;
    private final ConnectorEndpointMapper endpointMapper;
    private final MappingExecutor mapper;
    private final CdrWriter cdr;
    private final CdrDispatcher dispatcher;
    private final Hl7v2Parser hl7;
    private final JdbcTemplate jdbc;
    private final IdGenerator idGen;
    private final ObjectMapper json = new ObjectMapper();

    public FileWatchScanner(ConnectorSourceMapper connectorMapper,
                            ConnectorEndpointMapper endpointMapper,
                            MappingExecutor mapper,
                            CdrWriter cdr,
                            CdrDispatcher dispatcher,
                            Hl7v2Parser hl7,
                            JdbcTemplate jdbc,
                            IdGenerator idGen) {
        this.connectorMapper = connectorMapper;
        this.endpointMapper = endpointMapper;
        this.mapper = mapper;
        this.cdr = cdr;
        this.dispatcher = dispatcher;
        this.hl7 = hl7;
        this.jdbc = jdbc;
        this.idGen = idGen;
    }

    @Scheduled(fixedDelay = 30_000L, initialDelay = 45_000L)
    public void tick() {
        try {
            List<ConnectorSource> all = connectorMapper.selectList(
                new QueryWrapper<ConnectorSource>()
                    .eq("source_type", "file_watch")
                    .eq("status", "active")
                    .isNull("deleted_at"));
            for (ConnectorSource c : all) {
                try { scanOne(c); }
                catch (Exception e) { log.warn("[file_watch] connector#{} 扫描失败: {}", c.getId(), e.getMessage()); }
            }
        } catch (Exception e) {
            log.warn("[file_watch] tick failed: {}", e.getMessage());
        }
    }

    private void scanOne(ConnectorSource conn) throws IOException {
        Map<String, Object> cfg = loadFileCfg(conn.getId());
        String watchDir   = (String) cfg.get("watchDir");
        String archiveDir = (String) cfg.get("archiveDir");
        String failedDir  = (String) cfg.get("failedDir");
        String pattern    = (String) cfg.getOrDefault("pattern", "*");
        String encoding   = (String) cfg.getOrDefault("encoding", "UTF-8");
        String format     = (String) cfg.getOrDefault("fileFormat", "json");
        if (watchDir == null || watchDir.isBlank()) return;

        Path root = Paths.get(watchDir).toAbsolutePath().normalize();
        if (!Files.isDirectory(root)) {
            log.debug("[file_watch] connector#{} watchDir 不存在或不是目录: {}", conn.getId(), root);
            return;
        }

        PathMatcher matcher = root.getFileSystem().getPathMatcher("glob:" + pattern);
        Charset cs;
        try { cs = Charset.forName(encoding); } catch (Exception e) { cs = StandardCharsets.UTF_8; }

        int processed = 0;
        try (Stream<Path> stream = Files.list(root)) {
            var files = stream.filter(Files::isRegularFile).filter(p -> matcher.matches(p.getFileName())).sorted().toList();
            for (Path p : files) {
                if (processed >= MAX_FILES_PER_TICK) break;
                // 防穿越
                if (!p.toAbsolutePath().normalize().startsWith(root)) continue;
                try {
                    handleFile(conn, p, format, cs, archiveDir);
                    processed++;
                } catch (Exception e) {
                    log.warn("[file_watch] connector#{} 文件 {} 处理失败: {}", conn.getId(), p.getFileName(), e.getMessage());
                    if (failedDir != null && !failedDir.isBlank()) moveTo(p, Paths.get(failedDir));
                    logEvent(conn.getId(), false, "file " + p.getFileName() + " failed: " + e.getMessage());
                }
            }
        }
        if (processed > 0) {
            logEvent(conn.getId(), true, "scanned " + processed + " files");
        }
    }

    private void handleFile(ConnectorSource conn, Path file, String format, Charset cs, String archiveDir) throws Exception {
        byte[] raw = Files.readAllBytes(file);
        String text = new String(raw, cs);
        String rawHash = sha256Hex(text);

        Integer dup = jdbc.queryForObject(
            "SELECT COUNT(*) FROM raw_event WHERE source_id = ? AND raw_hash = ? " +
            " AND received_at > now() - (? || ' seconds')::interval",
            Integer.class, conn.getId(), rawHash, DEDUP_WINDOW_SEC);
        if (dup != null && dup > 0) {
            log.info("[file_watch] connector#{} {} 命中去重 24h", conn.getId(), file.getFileName());
            if (archiveDir != null) moveTo(file, Paths.get(archiveDir));
            return;
        }

        ArrayNode rows = parseFile(text, format);
        Long eventId = idGen.nextId();
        OffsetDateTime now = OffsetDateTime.now();
        jdbc.update(
            "INSERT INTO raw_event (id, source_id, event_type, raw_payload, raw_hash, received_at) " +
            "VALUES (?, ?, ?, ?::jsonb, ?, ?)",
            eventId, conn.getId(), "file_" + format,
            rows.toString(), rawHash, now);

        ConnectorEndpoint ep = resolveEndpoint(conn.getId());
        int rowsWritten = 0;
        if (ep != null && ep.getMappingId() != null) {
            List<MappingExecutor.FieldRule> rules = loadMappingRules(ep.getMappingId());
            for (JsonNode row : rows) {
                ObjectNode mapped = mapper.apply(row, rules);
                rowsWritten += writeToCdr(ep.getResourceType(), conn.getCode(), row, mapped);
            }
        }
        jdbc.update("UPDATE raw_event SET process_status='processed', processed_at = ? WHERE id = ? AND received_at = ?",
            OffsetDateTime.now(), eventId, now);

        if (archiveDir != null && !archiveDir.isBlank()) moveTo(file, Paths.get(archiveDir));
        else try { Files.delete(file); } catch (Exception ignore) {}

        log.info("[file_watch] connector#{} {} rows={} written={}",
            conn.getId(), file.getFileName(), rows.size(), rowsWritten);
    }

    private ArrayNode parseFile(String text, String format) throws Exception {
        ArrayNode out = json.createArrayNode();
        switch (format == null ? "json" : format.toLowerCase()) {
            case "jsonl" -> {
                for (String line : text.split("\r\n|\r|\n")) {
                    if (line.isBlank()) continue;
                    out.add(json.readTree(line));
                }
            }
            case "csv" -> {
                String[] lines = text.split("\r\n|\r|\n");
                if (lines.length < 2) return out;
                String[] headers = splitCsv(lines[0]);
                for (int i = 1; i < lines.length; i++) {
                    if (lines[i].isBlank()) continue;
                    String[] cells = splitCsv(lines[i]);
                    ObjectNode row = json.createObjectNode();
                    for (int j = 0; j < headers.length && j < cells.length; j++) {
                        row.put(headers[j], cells[j]);
                    }
                    out.add(row);
                }
            }
            case "hl7" -> out.add(hl7.parse(text));
            case "json" -> {
                JsonNode node = json.readTree(text);
                if (node.isArray()) out.addAll((ArrayNode) node);
                else out.add(node);
            }
            default -> throw new IllegalArgumentException("不支持的 fileFormat: " + format);
        }
        return out;
    }

    private String[] splitCsv(String line) {
        // 极简 CSV：双引号转义 ""，引号内逗号忽略。完整 RFC4180 暂不实现。
        java.util.List<String> out = new java.util.ArrayList<>();
        StringBuilder cur = new StringBuilder();
        boolean inQ = false;
        for (int i = 0; i < line.length(); i++) {
            char ch = line.charAt(i);
            if (inQ) {
                if (ch == '"') {
                    if (i + 1 < line.length() && line.charAt(i + 1) == '"') { cur.append('"'); i++; }
                    else inQ = false;
                } else cur.append(ch);
            } else {
                if (ch == ',') { out.add(cur.toString()); cur.setLength(0); }
                else if (ch == '"') inQ = true;
                else cur.append(ch);
            }
        }
        out.add(cur.toString());
        return out.toArray(new String[0]);
    }

    private void moveTo(Path file, Path dir) {
        try {
            Files.createDirectories(dir);
            Path target = dir.resolve(file.getFileName());
            if (Files.exists(target)) {
                String name = file.getFileName().toString();
                int dot = name.lastIndexOf('.');
                String base = dot > 0 ? name.substring(0, dot) : name;
                String ext  = dot > 0 ? name.substring(dot) : "";
                String stamp = String.valueOf(System.currentTimeMillis());
                target = dir.resolve(base + "." + stamp + ext);
            }
            Files.move(file, target, StandardCopyOption.REPLACE_EXISTING);
        } catch (Exception e) {
            log.warn("[file_watch] move {} → {} failed: {}", file, dir, e.getMessage());
        }
    }

    private Map<String, Object> loadFileCfg(Long connectorId) {
        try {
            String cfgJson = jdbc.queryForObject(
                "SELECT config_json::text FROM connector_source WHERE id = ?",
                String.class, connectorId);
            if (cfgJson == null) return Map.of();
            JsonNode root = json.readTree(cfgJson);
            JsonNode f = root.get("fileConfig");
            JsonNode use = (f != null && f.isObject()) ? f : root;
            Map<String, Object> out = new java.util.LinkedHashMap<>();
            use.fieldNames().forEachRemaining(k -> out.put(k, use.get(k).isValueNode() ? use.get(k).asText() : use.get(k).toString()));
            return out;
        } catch (Exception e) { return Map.of(); }
    }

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
        if (mapped != null && mapped.has("__skipped")) return 0;
        String src = pickSourceId(raw, mapped);
        if (src == null) return 0;
        return dispatcher.dispatch(resourceType, sourceSystem, src, mapped);
    }

    private String pickSourceId(JsonNode raw, ObjectNode mapped) {
        if (mapped.has("id")) return mapped.get("id").asText();
        JsonNode pid = mapped.path("patient").path("id");
        if (!pid.isMissingNode() && !pid.isNull()) return pid.asText();
        for (String key : new String[]{"id", "ID", "PAT_ID", "patient_id", "patientId"}) {
            JsonNode v = raw.get(key);
            if (v != null && !v.isNull()) return v.asText();
        }
        return null;
    }

    private String sha256Hex(String s) {
        try {
            return HexFormat.of().formatHex(
                MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) { return ""; }
    }

    private void logEvent(Long connectorId, boolean ok, String msg) {
        try {
            jdbc.update(
                "INSERT INTO connector_event_log (connector_id, ts, level, event_type, message, raw_payload) " +
                "VALUES (?, ?, ?, ?, ?, ?::jsonb)",
                connectorId, OffsetDateTime.now(),
                ok ? "info" : "warning", "file_watch", msg, "{}");
        } catch (Exception ignore) {}
    }
}
