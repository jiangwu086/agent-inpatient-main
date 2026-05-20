# 部署文档

> 适用版本：agent-inpatient v1.0.0
> 适用对象：医院信息科运维工程师、厂商交付工程师
> 文档版本：2026-05-21

> 本手册覆盖**从零部署到首次业务上线**全过程；日常运维与故障排查见 `docs/user-manual-it.md`。

---

## 第一章 部署前置准备

### 1.1 硬件需求（最小生产配置）

| 节点 | 角色 | CPU | 内存 | 系统盘 | 数据盘 | 网络 | 备注 |
|------|------|-----|------|--------|--------|------|------|
| app-1 | 业务 + 前端 + ai-engine | 16C | 64G | 200G SSD | – | 千兆 ×2 bond | 可与 db 合并（小院） |
| db-1 | PG + Redis | 16C | 128G | 200G SSD | 2T NVMe RAID10 | 千兆 ×2 bond | 主库 |
| db-2（可选） | PG 备库 | 16C | 128G | 200G SSD | 2T NVMe RAID10 | 千兆 ×2 bond | 流复制 |
| gpu-1 | vLLM / MindIE | 16C | 128G | 500G SSD | 1T SSD | 万兆 | 4×A100 80G 或 4×昇腾 910B |
| mon-1（可选） | Prometheus / Grafana | 4C | 16G | 500G SSD | – | 千兆 | 可合并到 app-1 |

**最小可用（300 床医院 POC）**：app + db + gpu 三节点；推理可放 gpu 单卡 A100 / 4090 24G + Qwen2.5-14B。

**信创替换**：
- CPU：鲲鹏 920（aarch64）
- OS：麒麟 V10 / UOS V20
- DB：金仓 V9 / 神通
- GPU：昇腾 910B + MindIE
- 容器：Docker → Podman（如等保要求）

### 1.2 软件依赖

| 软件 | 最低版本 | 推荐 |
|------|----------|------|
| Linux | CentOS 7.9 / Ubuntu 22.04 / 麒麟 V10 SP3 | Ubuntu 22.04 LTS |
| Docker | 24.0 | 27.x |
| docker compose | v2.20 | v2.29+ |
| Nginx | 1.24（容器内置） | 1.27（容器内置） |
| PostgreSQL | 16（容器内置） | 16.4 + pgvector 0.7 |
| Redis | 7（容器内置） | 7.4 |
| Python | 3.11（容器内置） | – |
| Java | 17（容器内置） | – |

### 1.3 网络规划

- 院内办公网 → 系统：HTTPS 443
- 系统 → HIS / LIS：单向 TCP 1521 / 1433 / 5432 / 7301（HL7 MLLP）
- 系统 → 短信网关：80 / 443
- 系统 → 时间服务器：NTP 123
- 监控告警：内网邮件 / 钉钉 / 短信
- **不需要公网出站**（信创要求）

### 1.4 域名与证书

- 内网 DNS：`yaoshi.<hospital>.cn` → 反向代理节点 IP
- 证书来源：
  - 商业证书（推荐）：DigiCert / 沃通 / 锐成等
  - 院内自签 CA（次选）：需在客户端导入 CA
  - Let's Encrypt：仅当 HTTPS 入口可被公网验证；多数医院不可用

### 1.5 账户与权限

- 部署用户：`inpatient`，sudo 权限有限度（仅 docker / 启动停服务 / 备份脚本）
- 应用容器内统一 UID 1000，避免 root
- DB 账号：`inpatient_app`（业务）、`inpatient_ro`（只读）、`inpatient_dba`（运维）

---

## 第二章 安装步骤

### 2.1 介质获取

厂商交付的离线介质包 `inpatient-v1.0.0-offline.tar.gz` 含：

```
inpatient-v1.0.0/
├── images/                   # Docker 镜像 .tar
│   ├── business-app.tar
│   ├── ai-engine.tar
│   ├── frontend.tar
│   ├── nginx.tar
│   ├── postgres-pgvector.tar
│   ├── redis.tar
│   ├── vllm.tar               # 或 mindie.tar（信创）
│   └── observability.tar      # prom / grafana / am
├── deploy/
│   ├── docker-compose.yml
│   ├── compose.prod.yml       # 生产 override
│   ├── install.sh
│   ├── upgrade.sh
│   ├── uninstall.sh
│   ├── env.template
│   ├── nginx/
│   ├── prometheus/
│   ├── grafana/
│   ├── alertmanager/
│   └── scripts/
│       ├── pre-check.sh
│       ├── post-check.sh
│       ├── backup.sh
│       ├── restore.sh
│       └── collect-logs.sh
├── docs/
└── CHECKSUMS.sha256
```

### 2.2 预检

```bash
cd /opt
sudo tar xzvf inpatient-v1.0.0-offline.tar.gz
cd inpatient-v1.0.0/deploy
sudo bash scripts/pre-check.sh
```

`pre-check.sh` 检测：

- OS / 内核 / 架构
- 是否安装 docker / compose 及版本
- 端口是否被占用（80/443/18080/18000/15432/16379/19090/13000）
- 磁盘空间（要求 ≥ 1T 可用于 `/var/lib/inpatient`）
- 内核参数（vm.max_map_count ≥ 262144 / file-max ≥ 65535）
- GPU 驱动（nvidia-smi / npu-smi）
- 时区 / NTP

任何 ❌ 项必须修复后再继续。

### 2.3 装载镜像

```bash
sudo bash deploy/install.sh load-images
```

或手动：

```bash
for img in images/*.tar; do
  sudo docker load -i "$img"
done
docker images | grep inpatient
```

### 2.4 配置 .env.production

```bash
cp deploy/env.template /opt/inpatient/.env
chmod 600 /opt/inpatient/.env
vim /opt/inpatient/.env
```

关键变量：

```bash
# 院内域名
DOMAIN=yaoshi.example-hospital.cn

# DB
POSTGRES_PASSWORD=<32 位随机>
DB_HOST=db-1
DB_PORT=5432
DB_NAME=inpatient
DB_USER=inpatient_app

# Redis
REDIS_PASSWORD=<32 位随机>

# 安全
JWT_SECRET=<生成 openssl rand -hex 32>
CRYPTO_MASTER_KEY=<生成 openssl rand -hex 32>

# LLM
LLM_PROVIDER=vllm           # vllm / mindie / deepseek
LLM_BASE_URL=http://gpu-1:8000/v1
LLM_API_KEY=EMPTY
LLM_MODEL=Qwen2.5-72B-Instruct

# 短信
SMS_PROVIDER=aliyun         # aliyun / tencent / local
SMS_ACCESS_KEY=...
SMS_SECRET=...
SMS_SIGN=院内药学
SMS_TEMPLATE_VERIFY=SMS_...

# SMTP
SMTP_HOST=mail.hospital.local
SMTP_PORT=465
SMTP_USER=noreply@hospital.cn
SMTP_PASS=...
SMTP_TLS=true

# 备份
BACKUP_DIR=/backup/inpatient
BACKUP_RETAIN_DAYS=30
```

> 强烈建议把 `.env` 放入院内密钥管理系统（KMS / Vault）并通过 systemd EnvironmentFile 注入，避免明文落盘。

### 2.5 准备数据卷

```bash
sudo mkdir -p /var/lib/inpatient/{pg,redis,logs,evidence}
sudo mkdir -p /backup/inpatient
sudo chown -R 1000:1000 /var/lib/inpatient
```

### 2.6 一键启动

```bash
cd /opt/inpatient
sudo docker compose --env-file .env -f deploy/docker-compose.yml -f deploy/compose.prod.yml up -d
```

或：

```bash
sudo bash deploy/install.sh start
```

预计 2-5 分钟所有服务进入 healthy。

### 2.7 启动后校验

```bash
sudo bash deploy/scripts/post-check.sh
```

`post-check.sh` 检查：

- 所有容器 `State=running, Health=healthy`
- business-app `/actuator/health` = UP
- ai-engine `/health` = ok
- PG `SELECT 1` 通过
- Redis `PING` 通过
- 前端首页 200
- LLM `/v1/models` 列出预期模型
- Flyway 已跑到最新版本（迁移 V1…V40+）

### 2.8 首次登录

- 浏览器 https://<DOMAIN>
- 默认管理员：`admin` / 安装脚本生成的临时密码（位于 `/opt/inpatient/initial-admin.txt`，**首次登录后立即销毁**）
- 强制改密 + 启用 TOTP

---

## 第三章 TLS 证书

### 3.1 商业证书

1. 院方向证书厂商提交 CSR：
   ```bash
   openssl req -new -newkey rsa:2048 -nodes \
     -keyout yaoshi.key -out yaoshi.csr \
     -subj "/C=CN/ST=Beijing/L=Beijing/O=Hospital/OU=IT/CN=yaoshi.example-hospital.cn"
   ```
2. 拿到 `yaoshi.crt` + 中间证书链 `chain.crt`
3. 合并：`cat yaoshi.crt chain.crt > yaoshi-fullchain.crt`
4. 放入 `/etc/inpatient/certs/`：
   - `yaoshi-fullchain.crt`
   - `yaoshi.key`
5. 修改 `deploy/nginx/conf.d/inpatient.conf` 证书路径，重启 nginx：
   ```bash
   docker compose restart nginx
   ```
6. 浏览器访问验证：`https://yaoshi.example-hospital.cn` 应锁形小绿

### 3.2 院内 CA 自签

1. 信息科 PKI 系统签发服务器证书（含 SAN：DNS:yaoshi.example-hospital.cn）
2. 同上放入 `/etc/inpatient/certs/`
3. 客户端：把院内 CA 根证书推送到所有终端（域控 GPO 或手工导入）

### 3.3 Let's Encrypt（少见）

仅当 HTTPS 入口可被公网验证（HTTP-01）。命令：

```bash
sudo docker run --rm -v /etc/inpatient/certs:/etc/letsencrypt certbot/certbot \
  certonly --standalone -d yaoshi.example-hospital.cn -m it@hospital.cn --agree-tos -n
```

到期前 30 天自动续：

```bash
0 3 * * * /usr/bin/docker run --rm -v /etc/inpatient/certs:/etc/letsencrypt certbot/certbot renew --quiet
```

### 3.4 TLS 配置基线

`deploy/nginx/conf.d/inpatient.conf` 必备：

```nginx
ssl_protocols TLSv1.2 TLSv1.3;
ssl_ciphers ECDHE-RSA-AES256-GCM-SHA384:ECDHE-RSA-AES128-GCM-SHA256:...;
ssl_prefer_server_ciphers on;
ssl_session_cache shared:SSL:10m;
ssl_session_timeout 1h;
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
add_header X-Frame-Options DENY always;
add_header X-Content-Type-Options nosniff always;
add_header Referrer-Policy strict-origin-when-cross-origin always;
add_header Content-Security-Policy "default-src 'self'; ..." always;
```

证书 / SSL Labs 期望评级 A。

---

## 第四章 首次启动验证

| 验证项 | 命令 / 操作 | 期望 |
|--------|-------------|------|
| 容器 | `docker compose ps` | 全 healthy |
| 反向代理 | `curl -kI https://<DOMAIN>` | 200 / 301 |
| API | `curl https://<DOMAIN>/api/health` | `{"status":"UP"}` |
| 前端 | 浏览器登录 | 登录页正常 |
| LLM | 管理后台 → LLM → 测试 | 返回 sample |
| 短信 | 管理后台 → SMS → 测试 | 收到 |
| 邮件 | 管理后台 → SMTP → 测试 | 收到 |
| 字典 | `/admin/dict/drug.code` | 内置 ≥ 1000 条 |
| Mapping | `/admin/mapping` | 内置示例可见 |
| Connector | `/admin/connectors` | 内置空，待接入 |
| 审计 | 改密码 / 登出 → `/admin/audit` | 有记录 |

---

## 第五章 数据迁移

### 5.1 旧系统数据范围

通常需要迁移：

- 用户与角色（如有旧的药学系统）
- 历史审方记录（用于趋势统计）
- 历史 ADR 上报（合规需要）
- HIS / LIS 历史数据通过"历史回灌"模块拉取，不算"迁移"

### 5.2 迁移流程

1. 与院方约定迁移时间窗（建议双休日 22:00-次日 6:00）
2. 厂商提供迁移脚本 `migrate/v0_x-to-v1.sql`（按旧系统厂商定制）
3. 干跑（dry-run）→ 报告差异
4. 正式跑 → 比对 → 验收
5. 旧系统降级为只读 30 天 → 完全停用

### 5.3 历史回灌（HIS / LIS）

- 见管理员手册第八章
- 推荐时间窗：1 年（满足大部分用药轨迹分析；3-5 年用于学术则按需）

### 5.4 验收 SQL 模板

```sql
-- 用户数
SELECT count(*) FROM public.sys_user WHERE status='enabled';

-- 历史审方
SELECT count(*), date_trunc('month', signed_at) m
FROM workbench.approval_task
GROUP BY m ORDER BY m;

-- ADR
SELECT count(*) FROM workbench.adr_report;
```

---

## 第六章 HIS / LIS 接入

### 6.1 准备清单

| 物件 | 来源 |
|------|------|
| HIS 视图清单 + 字段说明 | HIS 厂商 |
| HIS 只读账号 | HIS 厂商 |
| 网络放行（防火墙工单） | 信息科 |
| 字典对照表（药品 / ICD / 单位 / 频次 / 路径） | 药剂科 + 信息科 |
| Mapping YAML 草稿 | 我方 + 信息科 |

### 6.2 步骤

1. 配置 Connector（管理员手册第四章）
2. 配置 Mapping（管理员手册第五章）
3. 同步字典
4. 试运行 24 小时（双轨：旧系统继续审方，新系统只读跑）
5. 数据质量验收（管理员手册第七章）
6. 切流（小流量 → 全量）

### 6.3 回写 HIS

- 病程书写：调用 HIS 的 `WS_AddProgressNote(...)` SOAP 接口
- 加收事件：写入 HIS 中间表 `INPATIENT_FEE_BATCH`
- 配置在 `/admin/connectors/his.writeback`

### 6.4 LIS HL7

启用 MLLP：

```bash
docker compose -f deploy/compose.prod.yml -f deploy/compose.hl7.yml up -d
```

LIS 推送地址：`tcp://<app-1>:7301`，编码 GB18030。

---

## 第七章 监控部署（Prometheus + Grafana）

### 7.1 启动

```bash
docker compose -f deploy/compose.observability.yml up -d
```

包含 prometheus / grafana / alertmanager / node-exporter / pg-exporter / redis-exporter。

### 7.2 接入应用

- business-app 通过 `/actuator/prometheus` 默认开启
- ai-engine 通过 `prometheus_client` 暴露 `/metrics`
- prom 配置 `deploy/prometheus/prometheus.yml` 已预填 scrape job

### 7.3 Grafana 初始化

- 默认账号 `admin` / 安装时生成（写入 `initial-grafana.txt`）
- 首次登录强制改密
- Datasource → Prometheus（http://prometheus:9090，pre-provisioned）
- Dashboard → import `deploy/grafana/dashboards/*.json`

### 7.4 AlertManager

- 配置接收方：webhook → business-app `/api/alert/webhook`（携带 token 校验）
- 抑制规则：维护窗口期间静默
- 测试：手工触发 `amtool alert add Critical alertname=Test instance=demo`

### 7.5 节点监控

每节点装 node-exporter（compose 已包含）：

```yaml
node-exporter:
  image: prom/node-exporter:v1.8
  network_mode: host
  pid: host
  restart: unless-stopped
```

---

## 第八章 备份恢复 SOP

### 8.1 备份策略

- 每日 02:00 全量 PG `pg_basebackup` → `/backup/inpatient/pg/YYYY-MM-DD/`
- WAL 归档：`archive_command='cp %p /backup/inpatient/wal/%f'`
- Redis：每 6 小时 BGSAVE → `/backup/inpatient/redis/`
- 配置 / 证书：每日打包 → `/backup/inpatient/conf/`
- 远端：每日凌晨 sync 到 NAS `/mnt/nas/inpatient/`

### 8.2 备份脚本

`deploy/scripts/backup.sh`：

```bash
#!/bin/bash
set -euo pipefail
DATE=$(date +%F)
DEST=/backup/inpatient
docker exec postgres pg_basebackup -U inpatient_dba -Ft -X stream -D - | \
  gzip > "$DEST/pg/$DATE.tar.gz"
docker exec redis redis-cli -a "$REDIS_PASSWORD" BGSAVE
sleep 5
cp /var/lib/inpatient/redis/dump.rdb "$DEST/redis/$DATE.rdb"
tar czf "$DEST/conf/$DATE.tar.gz" /opt/inpatient/.env /etc/inpatient/certs
find "$DEST" -mtime +$BACKUP_RETAIN_DAYS -delete
rsync -a "$DEST/" /mnt/nas/inpatient/
```

cron：

```cron
0 2 * * * /opt/inpatient/deploy/scripts/backup.sh >> /var/log/inpatient-backup.log 2>&1
```

### 8.3 恢复 PG（基础）

```bash
docker compose stop business-app ai-engine
docker compose stop postgres
sudo rm -rf /var/lib/inpatient/pg/*
sudo tar xzf /backup/inpatient/pg/2026-05-20.tar.gz -C /var/lib/inpatient/pg/
docker compose start postgres
# 应用 WAL（PITR 略）
docker compose start business-app ai-engine
```

### 8.4 恢复演练

- 每季度一次（强制）
- 在隔离的演练环境恢复
- 验证：审方 / ADR / 报告生成 demo
- 演练记录归档 `docs/recovery-drill/<date>.md`

### 8.5 灾备目标

| 项 | 目标 |
|----|------|
| RTO（恢复时间）| ≤ 4 小时 |
| RPO（数据丢失）| ≤ 1 小时（WAL 归档保证） |
| 演练频次 | 季度 |
| 异地保留 | NAS（同院异机房）+ 可选 OSS |

---

## 第九章 升级

### 9.1 小版本（patch）

```bash
sudo bash deploy/upgrade.sh v1.0.1
```

脚本：拉新镜像 → 滚动重启（先 ai-engine → 后 business-app）→ 健康检查。

### 9.2 大版本

- 阅读 release notes
- 数据库变更：Flyway 自动迁移；预跑 dry-run
- 配置变更：以 `compose.prod.yml.diff` 为准
- 回滚预案：保留旧镜像 / 旧 PG 备份至少 7 天

---

## 第十章 卸载

```bash
sudo bash deploy/uninstall.sh --backup-data
```

- `--backup-data` 保留 `/var/lib/inpatient` 与 `/backup`，仅卸载容器与镜像
- 不加该参数将彻底清除（需二次确认）

---

## 附录 A 文件清单

| 文件 | 用途 |
|------|------|
| `/opt/inpatient/.env` | 环境变量 |
| `/opt/inpatient/deploy/docker-compose.yml` | 主 compose |
| `/opt/inpatient/deploy/compose.prod.yml` | 生产 override |
| `/etc/inpatient/certs/` | TLS 证书 |
| `/var/lib/inpatient/` | 数据卷 |
| `/backup/inpatient/` | 备份 |

## 附录 B 常见安装错误

| 错误 | 原因 | 解决 |
|------|------|------|
| 端口已占用 | 旧服务未停 | `ss -lntp` 找进程 kill |
| docker pull 失败 | 离线场景需 docker load | 手动 load images |
| pgvector extension 找不到 | 用了官方 postgres 镜像 | 用 `inpatient/postgres-pgvector` |
| 前端 502 | business-app 未起 | 看 `docker logs business-app` |
| LLM 报 connection refused | gpu-1 未通 | 检查防火墙 + vLLM 启动日志 |
| 容器 OOM Killed | 内存上限太低 | 调整 `mem_limit` |
| Flyway 找不到迁移 | 镜像版本不一致 | 重 pull |

## 附录 C 版本

- v1.0.0（2026-05-21）首版
