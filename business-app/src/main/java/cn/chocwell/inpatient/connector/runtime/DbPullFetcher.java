package cn.chocwell.inpatient.connector.runtime;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.math.BigDecimal;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.ResultSetMetaData;
import java.sql.Timestamp;
import java.sql.Types;
import java.time.OffsetDateTime;
import java.util.Map;

/**
 * db_pull 执行器：从 HIS DB 视图 / 表 SELECT 一批数据，转 JSON 数组。
 *
 * 工作流：
 *   1. 替换 SQL 中的 {{lastSync}} / {{since}} 占位
 *   2. setFetchSize 流式读，最多 fetchSize × maxBatchMultiplier 行（防表全扫炸内存）
 *   3. 每行 → ObjectNode（列名 → 值，类型保留 Number / Boolean / Timestamp / String）
 *   4. 返回 ArrayNode + 行数 + 耗时
 *
 * 安全：
 *   - HikariDataSource 设置了 readOnly=true，业务层再用 PreparedStatement 不传 SQL 参数（占位符直接字符串替换），
 *     上线前 dry-run 会拦截高危 SQL；上线后建议 HIS 给只读账号。
 */
@Component
public class DbPullFetcher {
    private static final Logger log = LoggerFactory.getLogger(DbPullFetcher.class);
    private static final int MAX_ROWS_HARD_CAP = 50_000;   // 单次拉取硬上限，防误配把全表拽爆
    private final ObjectMapper json = new ObjectMapper();

    public Result fetch(DataSource ds, String sqlTemplate, OffsetDateTime lastSync, int fetchSize) {
        long start = System.currentTimeMillis();
        if (sqlTemplate == null || sqlTemplate.isBlank()) {
            return new Result(false, 0, null, "query_template 为空", 0);
        }
        String sql = interpolate(sqlTemplate, lastSync);
        ArrayNode rows = json.createArrayNode();
        int count = 0;
        try (Connection c = ds.getConnection();
             PreparedStatement ps = c.prepareStatement(sql, ResultSet.TYPE_FORWARD_ONLY, ResultSet.CONCUR_READ_ONLY)) {

            ps.setFetchSize(Math.max(1, fetchSize));
            try (ResultSet rs = ps.executeQuery()) {
                ResultSetMetaData md = rs.getMetaData();
                int cols = md.getColumnCount();
                String[] names = new String[cols];
                int[] types = new int[cols];
                for (int i = 1; i <= cols; i++) {
                    names[i - 1] = md.getColumnLabel(i);
                    types[i - 1] = md.getColumnType(i);
                }
                while (rs.next()) {
                    ObjectNode row = json.createObjectNode();
                    for (int i = 1; i <= cols; i++) {
                        putColumn(row, names[i - 1], rs, i, types[i - 1]);
                    }
                    rows.add(row);
                    count++;
                    if (count >= MAX_ROWS_HARD_CAP) {
                        log.warn("[db-pull] 命中硬上限 {} 行，截断（SQL: {}...）", MAX_ROWS_HARD_CAP, truncate(sql));
                        break;
                    }
                }
            }
            long ms = System.currentTimeMillis() - start;
            return new Result(true, count, rows, null, ms);
        } catch (Exception e) {
            long ms = System.currentTimeMillis() - start;
            log.warn("[db-pull] failed sql={}, err={}", truncate(sql), e.getMessage());
            return new Result(false, count, rows, e.getClass().getSimpleName() + ": " + e.getMessage(), ms);
        }
    }

    private String interpolate(String sql, OffsetDateTime lastSync) {
        String ls = lastSync == null
            ? "1970-01-01 00:00:00"
            : lastSync.toLocalDateTime().toString().replace('T', ' ');
        // 防 SQL 注入：lastSync 来源是我们自己的 endpoint.last_pulled_at，且只允许 ISO 时间，
        // 但仍做最保守替换 —— 单引号 escape 一下。
        ls = ls.replace("'", "''");
        return sql.replace("{{lastSync}}", "'" + ls + "'")
                  .replace("{{since}}",    "'" + ls + "'");
    }

    private void putColumn(ObjectNode row, String name, ResultSet rs, int idx, int sqlType) throws java.sql.SQLException {
        if (rs.getObject(idx) == null) { row.putNull(name); return; }
        switch (sqlType) {
            case Types.INTEGER, Types.SMALLINT, Types.TINYINT -> row.put(name, rs.getInt(idx));
            case Types.BIGINT -> row.put(name, rs.getLong(idx));
            case Types.DECIMAL, Types.NUMERIC -> {
                BigDecimal bd = rs.getBigDecimal(idx);
                if (bd == null) row.putNull(name);
                else row.put(name, bd);
            }
            case Types.FLOAT, Types.DOUBLE, Types.REAL -> row.put(name, rs.getDouble(idx));
            case Types.BOOLEAN, Types.BIT -> row.put(name, rs.getBoolean(idx));
            case Types.DATE -> row.put(name, rs.getDate(idx).toString());
            case Types.TIME -> row.put(name, rs.getTime(idx).toString());
            case Types.TIMESTAMP, Types.TIMESTAMP_WITH_TIMEZONE -> {
                Timestamp t = rs.getTimestamp(idx);
                row.put(name, t == null ? null : t.toInstant().toString());
            }
            default -> row.put(name, rs.getString(idx));
        }
    }

    private String truncate(String s) {
        if (s == null) return "";
        return s.length() > 256 ? s.substring(0, 256) + "..." : s;
    }

    public record Result(boolean ok, int rowCount, ArrayNode rows, String error, long durationMs) {
        public JsonNode payload() { return rows; }
    }
}
