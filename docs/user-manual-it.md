# 信息科 / IT 手册

> 适用版本：agent-inpatient v1.0.0
> 适用对象：医院信息科工程师、运维工程师、DBA、网络管理员、厂商一线
> 文档版本：2026-05-21

> 部署步骤详见 `docs/deployment-guide.md`；本手册聚焦"日常运维 / 故障排查"。

---

## 第一章 部署架构

### 1.1 总体拓扑

```
┌────────────────────────────────────────────────────────────────┐
│ 院内网（10.10.0.0/16）                                           │
│                                                                 │
│  药师 PC                  HIS / LIS / 病历系统                   │
│   │                          │                                  │
│   │ HTTPS 443                │ DBLink / HL7 / WebHook            │
│   ▼                          ▼                                  │
│  ┌──────────────┐    ┌──────────────────────┐                   │
│  │  nginx      │    │   business-app(Java)  │                   │
│  │ (TLS 终止)   │◄──►│   Spring Boot 3       │                   │
│  └──────────────┘    │   端口 8080           │                   │
│         │            └────┬───────────┬─────┘                   │
│         │                 │           │                          │
│         ▼ /api/*          │           │                          │
│  ┌──────────────┐         ▼           ▼                          │
│  │  React 前端   │   ┌────────┐  ┌────────┐                     │
│  │  静态资源     │   │ PG 16  │  │ Redis 7│                     │
│  └──────────────┘   │ +pgvec │  └────────┘                      │
│                     └────────┘                                    │
│                          ▲                                        │
│                          │                                        │
│              ┌───────────┴────────────┐                          │
│              │   ai-engine (Python)    │                          │
│              │   FastAPI 8000          │                          │
│              └────────────┬────────────┘                          │
│                           │                                       │
│                           ▼                                       │
│              ┌──────────────────────────┐                        │
│              │  vLLM / MindIE GPU 节点  │                        │
│              │  Qwen2.5-72B-Instruct    │                        │
│              └──────────────────────────┘                        │
│                                                                  │
│  Prometheus + Grafana + AlertManager  (单独子网或同节点)         │
└────────────────────────────────────────────────────────────────┘
```

### 1.2 节点规格（最小生产配置）

| 节点 | 角色 | CPU | 内存 | 磁盘 | 备注 |
|------|------|-----|------|------|------|
| app-1 | business-app + ai-engine + frontend + nginx | 16C | 64G | 500G SSD | 单节点 |
| db-1 | PostgreSQL 16 + Redis | 16C | 128G | 2T SSD（NVMe）| RAID10 |
| gpu-1 | vLLM + Qwen2.5 | 16C | 128G | 1T SSD + 4×80G A100/910B | 推理 |
| mon-1 | Prometheus + Grafana + AlertManager | 4C | 16G | 500G | 可与 app-1 合并 |

> 标准与信创：标准走 vLLM + A100/4090；信创走 MindIE + 昇腾 910B + 金仓 V9。

### 1.3 高可用建议

- v1.0.0 单实例部署（满足 95% 院内场景）
- 关键 SLA：业务 99.5% / 月，灾备 RTO 4h / RPO 1h
- PG 推荐主备热备（流复制 + 手动切换）；Redis 推荐 Sentinel 三节点
- 同城双机房（v1.2 规划）

---

## 第二章 容器拓扑

### 2.1 docker-compose 服务

| 服务名 | 镜像 | 端口（外/内） | 持久卷 |
|--------|------|---------------|--------|
| nginx | nginx:1.27-alpine | 80 / 443 | nginx_conf, certs, frontend_dist |
| frontend | （静态打包） | – | – |
| business-app | inpatient/business-app:v1.0.0 | 18080 / 8080 | logs, evidence |
| ai-engine | inpatient/ai-engine:v1.0.0 | 18000 / 8000 | logs |
| postgres | postgres:16-alpine + pgvector | 15432 / 5432 | pg_data |
| redis | redis:7-alpine | 16379 / 6379 | redis_data |
| prometheus | prom/prometheus:v2.54 | 19090 / 9090 | prom_data |
| grafana | grafana/grafana:11 | 13000 / 3000 | grafana_data |
| alertmanager | prom/alertmanager:v0.27 | 19093 / 9093 | am_data |

### 2.2 网络

- 默认网络 `inpatient_net`（bridge）
- 生产建议 host 模式或 macvlan，便于纳入院内 NAC
- 仅 nginx 80/443 对外暴露

### 2.3 资源限制

每个容器设置 `mem_limit / cpus`：

```yaml
business-app:
  mem_limit: 16g
  cpus: 8
ai-engine:
  mem_limit: 8g
  cpus: 4
postgres:
  mem_limit: 64g
  cpus: 12
```

### 2.4 启停顺序

`postgres → redis → ai-engine → business-app → nginx`

docker-compose 已通过 `depends_on + healthcheck` 表达，运维直接 `docker compose up -d` 即可。

---

## 第三章 数据库 Schema 概览

### 3.1 主要 Schema

| Schema | 用途 |
|--------|------|
| `public` | 系统基础（用户 / 角色 / 权限 / 字典 / 配置） |
| `cdr` | 临床数据中心（患者 / 医嘱 / 检验 / 病程） |
| `agent` | 智能体定义、运行实例、prompt 版本 |
| `workbench` | 工作台任务、签字流、ADR、出院教育 |
| `mapping` | Mapping 引擎配置 |
| `connector` | Connector 元数据 + 死信 |
| `audit` | 审计日志（追加写） |
| `monitoring` | 告警、指标快照 |

### 3.2 关键表

| 表 | 行数预估（300 床医院 / 年） | 备注 |
|----|------------------------------|------|
| cdr.patient | ~50k | 主键 patient_id |
| cdr.encounter | ~120k | 一次住院/门诊 |
| cdr.medication_order | ~3M | 医嘱 |
| cdr.lab_result | ~5M | LIS 结果 |
| audit.audit_log | ~10M / 年 | 5 年归档 |
| workbench.approval_task | ~500k | 审方任务 |

### 3.3 Flyway 迁移

- 路径：`business-app/src/main/resources/db/migration/V*__*.sql`
- 启动时自动跑（看 `flyway_schema_history` 表）
- **禁止手工 DDL**；所有变更走迁移脚本

### 3.4 索引与分区

- 高写表（cdr.medication_order、audit.audit_log）按月分区
- 检验结果按 `result_time` BRIN 索引
- 全文 / 语义检索走 pgvector（`embedding vector(1024)`）

### 3.5 pgvector 用法

```sql
CREATE INDEX ON kb.snippet USING ivfflat (embedding vector_cosine_ops) WITH (lists=200);
```

- lists 取 `√n`；定期 `ANALYZE`

---

## 第四章 Connector 接入流程

### 4.1 接入清单

| 系统 | 协议 | 难度 | 备注 |
|------|------|------|------|
| HIS | DBLink（视图） / 中间表 / WebService | 中 | 通常厂商配合 1-2 周 |
| LIS | DBLink / HL7 v2 | 中 | 检验结果延迟 5 分钟内 |
| PACS | DICOM Worklist / DICOMweb | 低 | v1.0 仅读检查报告 |
| 电子病历 | DBLink / FHIR R4 | 中 | 病程文本是核心 |
| 药库 | DBLink | 低 | 主要用于药品字典 |

### 4.2 HIS 接入步骤

1. 双方需求会：确认医嘱表、字段、字典编码
2. HIS 厂商开视图（只读）+ 账号
3. 信息科网络放行（端口 1521 / 1433 / 5432）
4. 本系统配置 Connector：
   ```yaml
   id: his.order.v1
   type: DBLINK
   driver: oracle
   jdbcUrl: jdbc:oracle:thin:@his-host:1521/ORCL
   user: inpatient_ro
   pollInterval: 60s
   incrementalColumn: UPDATE_TIME
   sourceQuery: |
     SELECT * FROM V_ORDER_MEDICATION
     WHERE UPDATE_TIME > :last_ts
   ```
5. 写 Mapping（见管理员手册第五章）
6. 试运行 → 数据质量验收 → 上线

### 4.3 LIS 接入步骤

类似 HIS；若走 HL7：

- 接收端：本系统 ai-engine 暴露 MLLP TCP 端口（默认 7301）
- LIS 推送 ORU^R01 消息
- 解析模块在 `ai-engine/parsers/hl7/`

### 4.4 HL7 / FHIR 注意点

- HL7 字符集：GB18030（国内）+ UTF-8 兼容处理
- FHIR：仅实现 R4，资源类型限定 Patient / Encounter / MedicationRequest / Observation / DiagnosticReport
- 时区：HIS 多为 Asia/Shanghai 无 TZ 信息，统一假设

### 4.5 故障重连

- DBLink：30s 探活，连续 3 次失败置 Connector "错误"，触发告警
- HL7 MLLP：keepalive + 心跳 ACK
- WebHook：429/5xx 指数退避，最多重试 5 次入死信

---

## 第五章 日志查询

### 5.1 日志位置

| 服务 | 容器内路径 | 主机挂载 |
|------|------------|----------|
| business-app | `/app/logs/*.log` | `/var/lib/inpatient/logs/business-app/` |
| ai-engine | `/app/logs/*.log` | `/var/lib/inpatient/logs/ai-engine/` |
| nginx | `/var/log/nginx/*.log` | `/var/lib/inpatient/logs/nginx/` |
| postgres | `/var/lib/postgresql/data/log/*.log` | `/var/lib/inpatient/pg/log/` |

### 5.2 日志规范

- 业务日志：JSON 行（包含 traceId、userId、tenantId 始终为院内固定）
- 访问日志：nginx combined + traceId
- 错误日志：异常堆栈完整

### 5.3 查询方式

#### 5.3.1 命令行

```bash
docker logs -f --tail 200 business-app
docker exec -it business-app tail -F /app/logs/error.log
```

#### 5.3.2 按 traceId 关联

- 前端 console / 后端日志均带 `X-Trace-Id`
- 在日志中 `grep "<traceId>"` 可串联全链路

### 5.4 归档

- 容器侧 logrotate 每日切割，保留 30 天
- 30 天后 gzip 归档到 `/backup/logs/`，保留 5 年（合规）

---

## 第六章 监控告警

### 6.1 Prometheus 抓取

- 抓 `business-app:8080/actuator/prometheus`
- 抓 `ai-engine:8000/metrics`
- 抓 `postgres_exporter:9187`
- 抓 `redis_exporter:9121`
- 抓 `node_exporter:9100`（每节点）

### 6.2 Grafana Dashboard

预置 5 个 Dashboard（位于 `deploy/grafana/dashboards/`）：

1. Overview（全局健康）
2. business-app JVM / HTTP / SQL
3. ai-engine LLM / RAG
4. PostgreSQL（连接 / 慢查 / 复制）
5. Connector 吞吐与失败率

### 6.3 AlertManager 规则

主要规则（位于 `deploy/prometheus/rules/`）：

| 告警名 | 表达式（简化） | 级别 |
|--------|----------------|------|
| AppDown | `up{job="business-app"} == 0` | critical |
| HighHttp5xx | `rate(http_server_errors_total[5m]) > 5` | warning |
| LlmSlow | `histogram_quantile(0.95, rate(llm_latency_bucket[5m])) > 15` | warning |
| PgConnNear | `pg_stat_activity_count / pg_settings_max_connections > 0.85` | warning |
| QueueBacklog | `approval_queue_size > 500` | warning |
| ConnectorDown | `connector_up == 0` | critical |

### 6.4 告警接收

- AlertManager → webhook → business-app `/api/alert/webhook` → 写 `sys_alert` 表 → 短信 / 钉钉 / 邮件
- 工程师 ack / resolve 在管理后台"告警中心"

### 6.5 处置 SOP（示例：LlmSlow）

1. 看 Grafana ai-engine 面板，确认是否 LLM 全局慢还是单一 Provider
2. 看 vLLM `/v1/models` 是否健康
3. 看 GPU 利用率（`nvidia-smi` 或 `npu-smi`）
4. 临时切换备用 Provider（管理后台 → LLM 设置）
5. 通知厂商
6. 在 sys_alert 标 resolve

---

## 第七章 性能调优

### 7.1 JVM（business-app）

- 推荐 `-Xms8g -Xmx16g -XX:+UseG1GC -XX:MaxGCPauseMillis=200`
- 关闭 explicit GC
- 启用 JFR：`-XX:StartFlightRecording=duration=2h,filename=jfr.jfr`

### 7.2 PostgreSQL

| 参数 | 推荐 |
|------|------|
| shared_buffers | 内存 25% |
| effective_cache_size | 内存 75% |
| work_mem | 32MB |
| maintenance_work_mem | 1GB |
| wal_compression | on |
| checkpoint_timeout | 15min |
| max_connections | 300（业务 + 监控） |
| autovacuum | aggressive |

### 7.3 Redis

- maxmemory 8GB
- maxmemory-policy allkeys-lru
- appendonly yes
- save 900 1（兜底 RDB）

### 7.4 LLM 并发

- vLLM `--max-num-seqs 64`
- ai-engine 配置 semaphore 限流（默认 32 并发）
- 长 prompt 走流式

### 7.5 慢 SQL 排查

```sql
SELECT * FROM pg_stat_statements ORDER BY mean_exec_time DESC LIMIT 20;
```

慢 SQL 处置：加索引 / 改写 / 拆分大事务 / 加缓存

### 7.6 缓存策略

- 字典 / 配置 / Mapping：Redis + 本地 Caffeine 二级
- 患者档案：Redis 5 分钟 TTL，写穿
- LLM Prompt 模板：本地内存（启动加载）

---

## 第八章 故障排查

### 8.1 故障树

| 现象 | 第一直觉 | 第二排查 | 第三排查 |
|------|----------|----------|----------|
| 全站打不开 | nginx 容器 down | TLS 证书过期 | DNS / 网络 |
| 前端登录转圈 | business-app down | PG 连接 | Redis 锁 |
| 审方任务不进来 | Connector 状态 | Mapping 报错 | AgentEngine 队列 |
| AI 建议为空 | ai-engine 状态 | vLLM 连接 | Prompt 模板缺失 |
| 数据库 CPU 飙高 | 慢 SQL | 死锁 | autovacuum 卡死 |
| Redis OOM | 内存上限 / key 爆炸 | 大 key | 持久化失败 |
| 三方签字卡在第二签 | 任务流转 bug | 通知短信网关 | 用户权限 |

### 8.2 常用命令

```bash
# 容器健康
docker compose ps
docker stats --no-stream

# 进入容器
docker exec -it business-app /bin/sh

# 端口
ss -lntp | grep -E '8080|8000|5432|6379'

# PG 排查
docker exec -it postgres psql -U inpatient -d inpatient \
  -c "SELECT pid, query, state, wait_event FROM pg_stat_activity WHERE state != 'idle';"

# Redis 大 key
docker exec -it redis redis-cli --bigkeys

# vLLM 健康
curl http://gpu-1:8000/v1/models

# 看 JVM
docker exec -it business-app jstack 1 > /tmp/jstack.txt
docker exec -it business-app jcmd 1 GC.heap_info
```

### 8.3 应急回滚

- 镜像回滚：`docker compose pull <旧版本> && docker compose up -d`
- 配置回滚：`/admin/<module>/rollback`
- 数据回滚：从最近备份恢复（PG `pg_restore`；详见部署手册）

### 8.4 工单流程

1. 现场记录：现象、时间、影响范围、紧急程度
2. 自查（5 分钟）：上面 8.2 命令组
3. 通知：药剂科信息员、医务、医院总值班
4. 升级厂商：电话 + 工单（携带日志包：`scripts/collect-logs.sh`）
5. 闭环：复盘 RCA，归档到 `docs/postmortem/<date>.md`

### 8.5 日志收集脚本

`deploy/scripts/collect-logs.sh` 一键打包：

- docker compose ps
- docker stats
- 各容器最近 1000 行日志
- PG 配置 + 当前活动 SQL
- Redis info
- 系统 dmesg + iostat + top

输出 `inpatient-logs-<timestamp>.tar.gz`，发给厂商。

---

## 附录 A 端口清单

| 端口 | 服务 | 来源 |
|------|------|------|
| 443 | nginx HTTPS | 内网用户 |
| 80 | nginx 重定向 → 443 | 内网用户 |
| 18080 | business-app | 本机 / 监控 |
| 18000 | ai-engine | 本机 / 监控 |
| 15432 | PostgreSQL | DBA / 应用 |
| 16379 | Redis | 应用 |
| 19090 | Prometheus | 监控 |
| 13000 | Grafana | 监控 |
| 19093 | AlertManager | 监控 |
| 7301 | HL7 MLLP（如启用） | LIS |

## 附录 B 文件位置

| 类型 | 路径 |
|------|------|
| 配置 .env | `/opt/inpatient/.env` |
| docker-compose | `/opt/inpatient/docker-compose.yml` |
| 数据卷 | `/var/lib/inpatient/` |
| 备份 | `/backup/inpatient/` |
| 日志 | `/var/lib/inpatient/logs/` |
| 证书 | `/etc/inpatient/certs/` |

## 附录 C 版本

- v1.0.0（2026-05-21）首版
