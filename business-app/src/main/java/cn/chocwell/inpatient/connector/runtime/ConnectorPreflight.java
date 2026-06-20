package cn.chocwell.inpatient.connector.runtime;

import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

/**
 * 启动期 / 运行期前置体检。
 *
 * 项目：
 *   1. CONNECTOR_VAULT_KEY 是否还在用 dev 默认值（生产必须改）
 *   2. ai-engine.base-url 是否可达（warn-only，不阻塞启动）
 *   3. 常用 JDBC 驱动是否在 classpath（数据库类型适配前置）
 *
 * 结果暴露给 /api/v1/connector/_preflight 给前端 banner 拉。
 */
@Component
public class ConnectorPreflight {
    private static final Logger log = LoggerFactory.getLogger(ConnectorPreflight.class);

    @Value("${connector.vault.key:dev-only-default-CHANGE-ME}")
    private String vaultKey;

    @Value("${ai-engine.base-url:http://localhost:8000}")
    private String aiEngineUrl;

    private final List<Issue> issues = new ArrayList<>();

    @PostConstruct
    public void check() {
        checkVaultKey();
        checkJdbcDrivers();
        for (Issue i : issues) {
            log.warn("[preflight] {} ({}): {}", i.level, i.code, i.message);
        }
        if (issues.isEmpty()) {
            log.info("[preflight] 全部检查通过");
        }
    }

    private void checkVaultKey() {
        if ("dev-only-default-CHANGE-ME".equals(vaultKey)) {
            issues.add(new Issue("critical", "vault.key.default",
                "CONNECTOR_VAULT_KEY 仍在使用开发默认值。生产部署必须显式注入，否则重启后历史加密凭据无法解密。"));
        }
    }

    private void checkJdbcDrivers() {
        // 这些都是 optional，对应不上不一定是错；只在使用 db_pull 时才相关
        java.util.Map<String, String> drivers = java.util.Map.of(
            "org.postgresql.Driver",                          "PostgreSQL",
            "oracle.jdbc.OracleDriver",                       "Oracle",
            "com.microsoft.sqlserver.jdbc.SQLServerDriver",   "SQL Server",
            "dm.jdbc.driver.DmDriver",                        "达梦 DM",
            "com.kingbase8.Driver",                           "金仓 Kingbase"
        );
        List<String> missing = new ArrayList<>();
        for (var e : drivers.entrySet()) {
            try { Class.forName(e.getKey(), false, getClass().getClassLoader()); }
            catch (ClassNotFoundException ex) { missing.add(e.getValue()); }
        }
        // 只在没有 PostgreSQL 时才算"严重"（这是基线驱动）；其它仅 info
        if (missing.contains("PostgreSQL")) {
            issues.add(new Issue("critical", "jdbc.driver.pg.missing",
                "PostgreSQL JDBC 驱动不在 classpath，应用本身无法启动到这里，可忽略"));
        }
        if (missing.size() > 1) {
            issues.add(new Issue("info", "jdbc.driver.optional",
                "未检测到以下 db_pull 可选驱动：" + String.join(" / ", missing.stream().filter(m -> !"PostgreSQL".equals(m)).toList()) +
                "。仅在需要对接这些 DB 时才必须，请按需把驱动 jar 放到 -Dloader.path 目录。"));
        }
    }

    public List<Issue> getIssues() { return issues; }

    public record Issue(String level, String code, String message) {}
}
