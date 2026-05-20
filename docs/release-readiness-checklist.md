# L20 商业化上线就绪 Checklist

> 评估时间：2026-05-21  
> 评估对象：agent-inpatient v1.0.0（B1–B8 全部实施完毕，e2e 159/159 PASS）  
> 评估范围：私有化部署单院上线（首单客户）  
> 标记说明：✅ 已完成 ｜ ⚠️ 待完成（部分或在做） ｜ ❌ 未开始

---

## 1. 基础设施

| # | 项 | 状态 | 实际情况 |
|---|---|---|---|
| 1.1 | docker-compose.yml 生产配置（healthcheck / restart / volumes） | ⚠️ | 根 `docker-compose.yml` 已具备：postgres / redis 健康检查、`restart: unless-stopped`、pg_data / redis_data 命名卷。但仍是**开发态**：端口暴露 15432/16379/18080/18000/18800、密码明文、缺 `compose.prod.yml` |
| 1.2 | PG 备份脚本（每日全量 + 增量 WAL） | ❌ | 未发现 `deploy/backup/` 或 `cron` 脚本；postgres 未开启 `archive_mode` |
| 1.3 | Redis 持久化（AOF） | ❌ | redis 容器仅默认 RDB；未挂 `redis.conf`，未开 `appendonly yes` |
| 1.4 | 日志归档（stdout → log volume，5 年保留） | ❌ | compose 未配置 `logging:` driver；无日志卷；无 logrotate |
| 1.5 | 镜像 tag 规范（v1.0.0 不用 latest） | ❌ | compose 用 `build:` 本地构建，无 image tag 推送规范；Harbor 仓未接入 |

**小结**：1/5 部分达标。生产 compose、备份、AOF、日志归档均缺失，是 P0 级阻塞。

---

## 2. 安全

| # | 项 | 状态 | 实际情况 |
|---|---|---|---|
| 2.1 | HTTPS / TLS 1.3 | ❌ | frontend 暴露 80，未配 nginx TLS 终止；无证书签发流程 |
| 2.2 | CSP / X-Frame-Options / HSTS 头 | ❌ | frontend nginx 默认配置，无安全响应头 |
| 2.3 | JWT secret 真实随机 | ⚠️ | `application.yml` 走 `${JWT_SECRET:change-me-in-prod-...}`，**代码侧已就绪**，但生产 .env 模板未提供 |
| 2.4 | CRYPTO_MASTER_KEY 生产配置 | ⚠️ | 同上：`${CRYPTO_MASTER_KEY:change-me-in-prod-...}`，需在部署阶段注入 |
| 2.5 | DB 密码不在 compose 硬编码 | ❌ | 当前 `POSTGRES_PASSWORD: inpatient_dev_pwd` 硬编码；无 `.env` 文件分离 |
| 2.6 | 敏感字段加密验证（phone_encrypted / id_card_hash） | ✅ | `V4__cdr.sql` 已定义 `phone_encrypted VARCHAR(512)` / `id_card_hash VARCHAR(64)`；`CryptoService` 单测通过 |

**小结**：1 ✅ / 2 ⚠️ / 3 ❌。TLS、安全头、密码外置必须解决。

---

## 3. 合规

| # | 项 | 状态 | 实际情况 |
|---|---|---|---|
| 3.1 | 等保三级测评准备 | ❌ | 无测评机构对接记录；密码策略 / 双因子 / 日志审计字段已具备但未走外部测评 |
| 3.2 | HIMSS / 互联互通成熟度 | ❌ | 不在 v1.0.0 范围 |
| 3.3 | 医保飞检证据包 5 年归档 | ⚠️ | B5/B7 已有 `evidence_pack` 表结构，但未与 MinIO/OSS 打通，落地仅本地 |
| 3.4 | GDPR / 个保法 | ⚠️ | 加密字段 + 审计日志 + RBAC 三件套齐，但缺《隐私政策》《数据处理协议》文档与"用户数据导出/删除"接口 |

**小结**：0 ✅ / 2 ⚠️ / 2 ❌。等保三级通常上线后启动，可作为 P2；合同/政策文档作为 P1。

---

## 4. 监控告警

| # | 项 | 状态 | 实际情况 |
|---|---|---|---|
| 4.1 | Prometheus + Grafana 部署 | ⚠️ | 业务侧 `monitoring/` 模块已有 `PrometheusClient` + `PromQl`，能查 vLLM / pg 指标；但 compose 内未编排 prom / grafana 容器 |
| 4.2 | PG / Redis / business-app / ai-engine 健康度 | ⚠️ | 容器 healthcheck OK；缺 prom 抓 actuator/metrics endpoint 与默认 Dashboard |
| 4.3 | sys_alert webhook 接收 Prom 告警 | ✅ | `V33__sys_alert.sql` 表 + `AlertWebhookController` + ack/resolve 工作流均到位 |
| 4.4 | 短信/钉钉/邮件通知 | ⚠️ | `settings` 模块有 `SmsService` 单测，钉钉/邮件 channel 未实现 |

**小结**：1 ✅ / 3 ⚠️。代码侧就位 70%，部署侧 0%。

---

## 5. 备份恢复

| # | 项 | 状态 | 实际情况 |
|---|---|---|---|
| 5.1 | 数据库恢复演练（drop → restore） | ❌ | 无演练记录 |
| 5.2 | 抽查证据包 5 年归档到 MinIO/OSS | ❌ | MinIO 未启用（CLAUDE.md 已注明） |

---

## 6. 性能

| # | 项 | 状态 | 实际情况 |
|---|---|---|---|
| 6.1 | 列表 P95 < 1s | ⚠️ | `preflight-audit.md` 第 11 维度 sanity PASS，无正式压测报告 |
| 6.2 | 详情 P95 < 2s | ⚠️ | 同上 |
| 6.3 | 患者 360 P95 < 3s | ⚠️ | 同上 |
| 6.4 | 驾驶舱物化视图 1h 刷新 + Redis 60s 缓存 | ✅ | B7 cockpit 3 个物化视图 + Redis cache 已 e2e 验证 |

**小结**：基线测试缺失，但架构已按要求设计。

---

## 7. 文档

| # | 项 | 状态 | 实际情况 |
|---|---|---|---|
| 7.1 | 用户手册（药师/管理员/信息科 3 本） | ❌ | 未发现 `docs/manual/` |
| 7.2 | 部署文档 | ❌ | README 仅本地启动，无 `docs/deployment.md` |
| 7.3 | API 文档（Swagger UI 内置） | ⚠️ | springdoc 依赖通常已引入，需上线时确认 `/swagger-ui.html` 可访问且鉴权放行 |
| 7.4 | 字段级合同 `docs/data-model.md`（4676 行） | ✅ | 已存在 |
| 7.5 | 联调计划 `docs/integration-plan.md`（1775 行） | ✅ | 已存在 |
| 7.6 | ADR `docs/adr/001-tech-stack.md` | ✅ | 已存在 |

---

## 8. 运维

| # | 项 | 状态 | 实际情况 |
|---|---|---|---|
| 8.1 | 一键部署脚本（deploy/） | ❌ | 项目根无 `deploy/` 目录（CLAUDE.md 标注"待加"） |
| 8.2 | Flyway 迁移升级脚本（baseline） | ✅ | 46 个 V*.sql 迁移文件，幂等性审计 PASS |
| 8.3 | 灰度发布策略 | ❌ | 单院私有化，"灰度"实际是分模块开关；未制定 |
| 8.4 | 回滚预案 | ❌ | 未文档化 |

---

## 9. 测试

| # | 项 | 状态 | 实际情况 |
|---|---|---|---|
| 9.1 | 后端 e2e 159/159 PASS | ✅ | `docs/e2e-test-results.md` 全 PASS（B1 19 / B2-B7 共 124 / B8 16） |
| 9.2 | 前端 smoke 测试 | ❌ | 未发现 playwright/cypress 套件 |
| 9.3 | 性能基线 | ❌ | 无 JMeter/k6 脚本 |
| 9.4 | 安全审计 | ⚠️ | `docs/preflight-audit.md` 12 维度 GREEN（0 P0 / 5 P1 / 7 P2），但非第三方安全审计 |

---

## 10. 商业化

| # | 项 | 状态 | 实际情况 |
|---|---|---|---|
| 10.1 | 软件著作权 | ❌ | 未申请 |
| 10.2 | 软件买断合同模板 | ❌ | 销售/法务侧，研发未涉及 |
| 10.3 | 客户验收标准（UAT 清单） | ❌ | 未输出 |
| 10.4 | 培训计划 | ❌ | 未输出 |

---

## 汇总

| 区块 | 总项 | ✅ | ⚠️ | ❌ |
|---|---|---|---|---|
| 1. 基础设施 | 5 | 0 | 1 | 4 |
| 2. 安全 | 6 | 1 | 2 | 3 |
| 3. 合规 | 4 | 0 | 2 | 2 |
| 4. 监控告警 | 4 | 1 | 3 | 0 |
| 5. 备份恢复 | 2 | 0 | 0 | 2 |
| 6. 性能 | 4 | 1 | 3 | 0 |
| 7. 文档 | 6 | 3 | 1 | 2 |
| 8. 运维 | 4 | 1 | 0 | 3 |
| 9. 测试 | 4 | 1 | 1 | 2 |
| 10. 商业化 | 4 | 0 | 0 | 4 |
| **合计** | **43** | **8** | **13** | **22** |

**完成度：8/43 = 18.6% 已完成 ｜ 加上"待完成"部分计：(8 + 13×0.5)/43 ≈ 33.7% 实质完成**

研发实施面（B1–B8 + 数据模型 + 单/集成测试）质量极高，但**部署/运维/合规/商业化四线**几乎为零。
