package cn.chocwell.inpatient.connector.runtime;

import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 按 Connector 维度的 JDBC 连接池管理器。
 *
 * 设计点：
 *   - 每个 (jdbcUrl + username) 一份 HikariDataSource，10 条连接封顶（医院 HIS 大多不让我们多开）
 *   - 配置变了（指纹变）→ 旧池关掉，新池建起来
 *   - 失败的池保留，避免风暴重连
 *
 * 支持的驱动：
 *   - jdbc:postgresql:...     → org.postgresql.Driver        (基线就有)
 *   - jdbc:oracle:thin:...    → oracle.jdbc.OracleDriver     (optional 依赖)
 *   - jdbc:sqlserver:...      → com.microsoft.sqlserver.jdbc.SQLServerDriver (optional 依赖)
 *   - jdbc:dm:... / 金仓       → 用户在 lib/ 放 dm-jdbc / kingbase8 即可，driverClassName 显式传
 */
@Component
public class JdbcDataSourceManager {
    private static final Logger log = LoggerFactory.getLogger(JdbcDataSourceManager.class);
    private final ConcurrentHashMap<String, Entry> pools = new ConcurrentHashMap<>();

    /**
     * cfg 期望字段（顶层或 dbConfig 子对象，调用方负责扁平化后传进来）：
     *   - jdbcUrl                必填
     *   - username               必填
     *   - password               必填（外层已 vault.decrypt）
     *   - driverClassName        可选，省略则按 jdbcUrl 前缀推断
     *   - maxPoolSize            可选，默认 5
     *   - connectionTimeoutMs    可选，默认 10000
     *   - validationQuery        可选，达梦 / 金仓建议显式给
     */
    public DataSource acquire(Long connectorId, Map<String, Object> cfg) {
        String jdbcUrl  = (String) cfg.get("jdbcUrl");
        String username = (String) cfg.get("username");
        String password = (String) cfg.get("password");
        if (jdbcUrl == null || jdbcUrl.isBlank() || username == null) {
            throw new IllegalArgumentException("db_pull 缺少 jdbcUrl / username");
        }
        String driver = (String) cfg.get("driverClassName");
        if (driver == null || driver.isBlank()) driver = guessDriver(jdbcUrl);
        Integer maxPool = readInt(cfg.get("maxPoolSize"), 5);
        Integer connTimeout = readInt(cfg.get("connectionTimeoutMs"), 10_000);
        String validationQuery = (String) cfg.get("validationQuery");

        String fp = fingerprint(jdbcUrl, username, password, driver, String.valueOf(maxPool));
        Entry e = pools.get(connectorId.toString());
        if (e != null && e.fingerprint.equals(fp)) return e.dataSource;
        if (e != null) {
            log.info("[jdbc-pool] connector#{} 配置变更，重建池", connectorId);
            try { e.dataSource.close(); } catch (Exception ignore) {}
        }
        HikariConfig hc = new HikariConfig();
        hc.setJdbcUrl(jdbcUrl);
        hc.setUsername(username);
        hc.setPassword(password);
        if (driver != null) hc.setDriverClassName(driver);
        hc.setMaximumPoolSize(maxPool);
        hc.setMinimumIdle(0);                      // 不空养连接，医院 HIS 节流严
        hc.setConnectionTimeout(connTimeout);
        hc.setIdleTimeout(60_000);
        hc.setMaxLifetime(600_000);
        hc.setPoolName("his-pull-" + connectorId);
        hc.setReadOnly(true);                      // 只读视角，防误写
        if (validationQuery != null && !validationQuery.isBlank()) {
            hc.setConnectionTestQuery(validationQuery);
        }
        HikariDataSource ds = new HikariDataSource(hc);
        pools.put(connectorId.toString(), new Entry(fp, ds));
        log.info("[jdbc-pool] connector#{} 池已建立 → {} (driver={}, max={})", connectorId, jdbcUrl, driver, maxPool);
        return ds;
    }

    public void evict(Long connectorId) {
        Entry e = pools.remove(connectorId.toString());
        if (e != null) try { e.dataSource.close(); } catch (Exception ignore) {}
    }

    @PreDestroy
    public void closeAll() {
        for (Entry e : pools.values()) {
            try { e.dataSource.close(); } catch (Exception ignore) {}
        }
        pools.clear();
    }

    private String guessDriver(String url) {
        if (url == null) return null;
        if (url.startsWith("jdbc:postgresql:")) return "org.postgresql.Driver";
        if (url.startsWith("jdbc:oracle:"))     return "oracle.jdbc.OracleDriver";
        if (url.startsWith("jdbc:sqlserver:"))  return "com.microsoft.sqlserver.jdbc.SQLServerDriver";
        if (url.startsWith("jdbc:dm:"))         return "dm.jdbc.driver.DmDriver";
        if (url.startsWith("jdbc:kingbase"))    return "com.kingbase8.Driver";
        if (url.startsWith("jdbc:mysql:"))      return "com.mysql.cj.jdbc.Driver";
        return null;
    }

    private Integer readInt(Object v, int def) {
        if (v instanceof Number n) return n.intValue();
        if (v instanceof String s) try { return Integer.parseInt(s); } catch (Exception ignore) {}
        return def;
    }

    private String fingerprint(String... parts) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            for (String p : parts) if (p != null) md.update(p.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(md.digest());
        } catch (Exception e) {
            return String.join("|", parts);
        }
    }

    private record Entry(String fingerprint, HikariDataSource dataSource) {}
}
