# Mock HIS · 仅用于本地开发演示

> **红线**：本目录所有数据均为合成数据。**禁止填入真实患者 / 真实医师 / 真实病例**。
> 部署到医院时**不要**携带本目录、不要使用 `docker-compose.dev.yml`、不要将 mock-his 镜像推送到任何生产 registry。

## 这是什么

模拟一家"轻量级 HIS"，承载住院业务核心数据：患者主索引、住院记录、医嘱、处方、检验、影像、病程、会诊、体征、收费等。共 16 张表，数据规模约 3000+ 行（覆盖 5 名虚拟患者的不同住院时长）。

## 三个容器

| 容器 | 端口 | 角色 |
|---|---|---|
| `inpatient-mock-his` | 5433（仅本机回环） | PostgreSQL，模拟 HIS 数据库 |
| `inpatient-mock-his-api` | 内部 3000 | PostgREST，把表自动暴露为 REST，**只给 HIS UI 用** |
| `inpatient-mock-his-ui` | 18099（仅本机回环） | nginx + 静态 HTML，**模拟医生工作站界面**（http://localhost:18099） |

## 启动

```bash
# 第一次 build + 起
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --build

# 看启动状态
docker compose -f docker-compose.yml -f docker-compose.dev.yml ps
```

## 数据流向（关键）

```
┌─────────────────┐       ┌─────────────────────┐
│   HIS UI 演示页  │       │  药学平台 (本系统)  │
│  localhost:18099 │       │  localhost:18800   │
└────────┬────────┘       └──────────┬──────────┘
         │                            │
         │ PostgREST 自动 REST        │ JDBC db_pull
         │ 仅渲染用                    │ 走 /admin/connectors
         ▼                            ▼
   ┌─────────────────────────────────────────┐
   │     mock-his PostgreSQL (mock_his DB)   │
   │     合成数据，5 名虚拟患者              │
   └─────────────────────────────────────────┘
```

**HIS UI** 和 **药学平台** 之间**不直接连**。要让药学平台拉到数据，必须按医院真实对接流程操作：

## 怎么在药学平台对接 mock-his（演练真实流程）

1. 浏览器进 http://localhost:18800
2. admin / admin 登录
3. 进 `/admin/connectors` → 新建
4. 选 **DB Pull**
5. 填：
   - JDBC URL: `jdbc:postgresql://inpatient-mock-his:5432/mock_his`
   - 驱动: PostgreSQL（自动）
   - 账号: `mockhis`
   - 密码: `mockhis_dev_only`
   - 心跳 SQL: `SELECT 1`
6. 点测试连接 → 通
7. 保存 → 进 Connector 详情 → 「接口列表」 → 加 endpoint：

   | 资源 | SELECT SQL（示例） | cron |
   |---|---|---|
   | 患者 | `SELECT * FROM mock_his.patient` | `0 */5 * * * ?` |
   | 入院 | `SELECT * FROM mock_his.admission WHERE admit_date > {{lastSync}}` | `0 */5 * * * ?` |
   | 长期医嘱 | `SELECT * FROM mock_his.order_long WHERE signed_at > {{lastSync}}` | `0 */1 * * * ?` |
   | 处方 | `SELECT * FROM mock_his.prescription WHERE prescribed_at > {{lastSync}}` | `0 */1 * * * ?` |
   | 检验报告 | `SELECT * FROM mock_his.lab_report WHERE reported_at > {{lastSync}}` | `0 */5 * * * ?` |
   | 检验明细 | `SELECT li.* FROM mock_his.lab_item li JOIN mock_his.lab_report lr ON lr.id=li.report_id WHERE lr.reported_at > {{lastSync}}` | `0 */5 * * * ?` |
   | 影像报告 | `SELECT * FROM mock_his.exam_report WHERE reported_at > {{lastSync}}` | `0 */10 * * * ?` |
   | 病程 | `SELECT * FROM mock_his.progress_note WHERE recorded_at > {{lastSync}}` | `0 */10 * * * ?` |
   | 收费 | `SELECT * FROM mock_his.charge_item WHERE charged_at > {{lastSync}}` | `0 */15 * * * ?` |
   | 体征 | `SELECT * FROM mock_his.vital_sign WHERE measured_at > {{lastSync}}` | `0 */30 * * * ?` |

8. 每个 endpoint 绑定一个 Mapping（在 `/admin/mappings` 里定义）
9. 启用 Connector → 跑 preflight → 看数据落地到 CDR

## 测患矩阵

| ID | 姓名 | 入院时长 | 主诊断 | 关键场景 |
|---|---|---|---|---|
| 1001 | 测患001 | 30 天 | 肺恶性肿瘤（IIIB） | TC 化疗 + 粒缺发热 + 抗菌审方 |
| 1002 | 测患002 | 3 天 | ACS | 入院评估 + 监护 |
| 1003 | 测患003 | 180 天 | ARDS + MODS | ICU 长程 + 频繁血气 |
| 1004 | 测患004 | 1 年+ | 糖尿病肾病 | 慢病随访 + 多次入院 |
| 1005 | 测患005 | 2 天（再入院） | 社区获得性肺炎 | 抗菌药使用，AI 审方场景 |

## 重置

```bash
# 关停 + 删卷（会清空所有 mock 数据）
docker compose -f docker-compose.yml -f docker-compose.dev.yml down -v
# 再起一次会重新跑 init/*.sql
```

## 红线（再强调一次）

- 本目录 SQL 中**禁止**出现真实姓名、真实身份证（除"110000\*\*\*\*"形式的脱敏号）、真实手机号（除 138-0000-xxxx 预留段）、真实病历片段
- 部署脚本中**禁止**引用 `docker-compose.dev.yml`
- 镜像构建上下文中**禁止**包含 `mock-his/` 目录（根目录已加 `.dockerignore`）
- 审查 PR 时如发现疑似真数据，必须打回
