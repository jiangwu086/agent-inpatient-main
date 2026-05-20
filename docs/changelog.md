# 版本历史 Changelog

> 项目：agent-inpatient（院内 AI 系统）
> 维护：研发团队
> 文档版本：2026-05-21

---

## v1.0.0 — 2026-05-21（首版，商业化上线 ready）

### 总览

本版本是 agent-inpatient 的首个商业化可上线版本，覆盖**药师工作台主干能力 + 管理后台 + 院内系统集成 + 部署运维**全栈，可在医院私有化部署支撑首单客户上线。

### 新增

#### B1 数据接入与 Mapping

- Connector 框架：支持 DBLink / HL7 v2 / FHIR R4 / WebHook 四种接入协议
- Mapping 引擎：YAML DSL，支持字段映射、字典翻译、规则化派生、版本化与回滚
- 字典模块：药品 / ICD-10 / ICD-9-CM-3 / LOINC / UCUM / 给药途径 / 频次 / 科室 8 大类
- 历史回灌：支持指定时间窗 + 并行度的 HIS / LIS 历史数据反结构化
- 数据质量监控：字段空率、字典命中率、时效、异常增量、主键重复率 5 维度指标 + 阈值告警

#### B2 CDR 临床数据中心

- FHIR 风格 + 卫健委 WS445 双轨数据模型
- 主要资源：Patient / Encounter / MedicationOrder / Observation（检验）/ DiagnosticReport / ProgressNote
- 敏感字段加密：phone_encrypted、id_card_hash、address_encrypted；CryptoService 单测覆盖
- 患者档案前端：基本信息 / 既往史 / 诊断 / 医嘱 / 用药轨迹 / 检验 / 检查 / 病程 / 审方 / ADR 十大标签

#### B3 智能体编排

- 自研 WorkflowEngine：状态机 + DAG 二合一抽象
- 智能体目录：抗菌药审方 / 高危药审方 / 抗肿瘤审方 / TDM 监护 / ADR 识别 / 出院教育 6 个内置智能体
- Prompt 版本化（V0 已实现，V1 计划 v1.1）
- Skill 注册：异步调用外部 Skill 平台，回调 + 死信处理

#### B4 工作台主流程

- 工作台首页：今日任务 / 关注群组 / 预警通知 / 快捷入口四区
- 全局搜索：患者 / 医嘱 / 药品 模糊检索
- 审方主流程：事件触发 + 人工抽审 + 批量审方三入口
- 三方签字：第二签 / 第三签 / 加急例外 / 退回 / 撤回 / 超时升级全套
- 15 元加收：规则触发 + 服务费事件表 + 月末 HIS 推送
- 用药监护：TDM / 肝肾功能 / 高危 / 新医嘱自动监护
- 联系医师：站内信 / 短信 / 钉钉三通道
- ADR 上报：NMPA 模板 + AI 起草 + 关联性评价 + 院内审核 + 推送 + PDF 兜底
- 出院教育：LLM 生成 + 通俗化 + 多渠道交付 + 签收回执
- 报告中心：工作量 / DDD / ADR 月报 / 合规季报 / 服务费 / 自定义专项
- 群组订阅：多维筛选 + 联动审方 + 分享

#### B5 合规与审计

- 操作审计：登录登出、敏感字段访问、业务操作、配置变更、数据导出 5 大类
- 审计 5 年留存 + 物理热冷分层（PG + 对象存储归档）
- evidence_pack：审方 / ADR 关键场景的"证据包"打包结构（与 MinIO 打通在 v1.1）
- 操作回放：按时间快照 + 表单数据重现

#### B6 权限与组织

- RBAC：用户 × 角色 × 权限 × 数据范围四元组
- 预置 7 个角色
- 双因子：TOTP / SMS 两种
- SSO：OAuth2 / OIDC / SAML2 / LDAP（基础支持）
- 密码策略可调（长度 / 复杂度 / 历史 / 有效期）
- 离职即停用、自动停用、批量导入

#### B7 经营与质量

- 驾驶舱：审方量 / 拦截率 / ADR / 工作量分布 / 服务费收入
- 抗菌药 DDD 计算引擎
- 服务费对账
- 三方签字合规率统计

#### B8 监控与运维

- Prometheus 集成：business-app `/actuator/prometheus` + ai-engine `/metrics`
- 5 套 Grafana Dashboard：Overview / business-app / ai-engine / PostgreSQL / Connector
- AlertManager：6 条告警规则（AppDown / Http5xx / LlmSlow / PgConnNear / QueueBacklog / ConnectorDown）
- sys_alert 表 + Webhook 接收 + ack / resolve 工作流
- 短信 / 钉钉 / 邮件三通道分发（短信 + 邮件已完成，钉钉在 v1.1）
- 日志规范：JSON 行 + traceId + logrotate 30 天 + 5 年归档
- 备份脚本：每日全量 + WAL 归档 + NAS 同步 + 季度演练

#### L1-L20 上线就绪联调

- L1-L10：内部联调、性能压测、安全扫描、灰度方案
- L11-L20：UAT 联调、首单客户演练、合规走查、上线 Runbook、培训物料、运维 SOP、发布日 checklist

### 技术栈固化

| 层 | 选型 |
|----|------|
| 前端 | React 18 + TypeScript + Vite + AntD + TanStack Query + Zustand |
| 业务后端 | Java 17 + Spring Boot 3 + MyBatis-Plus + Flyway |
| AI 后端 | Python 3.11 + FastAPI + Pydantic |
| 数据库 | PostgreSQL 16 + pgvector |
| 缓存 | Redis 7 |
| LLM | vLLM + Qwen2.5（标准）/ MindIE + Qwen2.5（信创） |
| 部署 | Docker Compose + Harbor + Ansible |

### 文档清单

- `docs/user-manual-pharmacist.md` 药师用户手册
- `docs/user-manual-admin.md` 管理员手册
- `docs/user-manual-it.md` 信息科 / IT 手册
- `docs/deployment-guide.md` 部署文档
- `docs/uat-checklist.md` UAT 验收清单（92 项）
- `docs/training-plan.md` 培训计划（4 周）
- `docs/changelog.md` 本文件
- `docs/release-readiness-checklist.md` 上线就绪评估
- `docs/production-readiness-report.md` 生产就绪报告
- `docs/perf-security-audit.md` 性能与安全审计
- `docs/preflight-audit.md` 起飞前审计
- `docs/data-flow-verification.md` 数据流验证
- `docs/data-model.md` 数据模型
- `docs/e2e-test-results.md` 端到端测试结果（159/159 PASS）
- `docs/integration-plan.md` 集成计划
- `docs/adr/001-tech-stack.md` 技术栈 ADR
- `docs/product/*` 产品设计文档
- `docs/backend/*` 后端设计文档

### 端到端测试

- e2e 用例总数：159
- 通过：159 / 159（100%）
- 覆盖：登录 / 审方 / 三方签字 / ADR / 监护 / 出院教育 / 报告 / 群组 / 权限 / 审计 / Connector / Mapping / 字典 / 监控

### 已知问题与限制

| 编号 | 描述 | 计划 |
|------|------|------|
| K-001 | docker-compose.yml 当前为开发态（端口暴露 / 密码明文），生产部署需用 compose.prod.yml override | v1.0.1（已规划） |
| K-002 | 钉钉告警通道未实现 | v1.1 |
| K-003 | evidence_pack 未与 MinIO 打通，证据落本地 | v1.1 |
| K-004 | 移动端不支持 | v1.2 |
| K-005 | 主备 PG 流复制需手工切换，无自动故障切换 | v1.2 |
| K-006 | Prompt 版本化只到 V0（运行时配置 + 代码灰度切换），缺独立审批工作流 | v1.1 |
| K-007 | NMPA 网报对接依赖各省 ADR 中心接口；未对接省份只能下载 PDF | 持续推进 |

### 安全公告

- JWT_SECRET、CRYPTO_MASTER_KEY 必须在 .env.production 中替换为 32 字节随机串
- 默认 PG / Redis 密码必须在部署时改为强密码
- TLS 证书必须使用商业证书或院内 CA 自签，**禁止裸 HTTP 上线**

### 升级与回滚

- 本版本为首版，无升级路径
- 上线后回滚：保留旧系统并行运行 30 天

---

## 路线图（非承诺）

### v1.0.x（2026 Q2 末-Q3 初，小版本迭代）

- 修复 UAT 与首单客户上线发现的缺陷
- 完善 compose.prod.yml、备份脚本、运维 SOP
- 文档完善

### v1.1（2026 Q3-Q4）

- 钉钉 / 企微告警通道
- MinIO 对象存储接入 evidence_pack
- Prompt 版本化 V1（独立审批 + 灰度发布）
- 报告模板可视化编辑器
- 群组高级条件（嵌套逻辑）

### v1.2（2027 Q1）

- 移动端（H5 + 微信小程序）
- PG 主备自动切换（基于 Patroni 或类似）
- 同城双机房灾备

### v2.0（2027）

- 多模态（影像辅助阅读、语音录入）
- 多智能体协作框架升级
- 患者教育主动学习反馈闭环

---

## 文档维护约定

- 每次发布版本时在此文件 prepend 一个段落
- 严格按 [Keep a Changelog](https://keepachangelog.com/) 风格组织：Added / Changed / Fixed / Removed / Security
- 不修改历史段落（仅 typo 修正）
- 与 `release-readiness-checklist.md` 对应版本同步更新

---

## 变更类型图例

- **Added** 新增
- **Changed** 变更
- **Fixed** 修复
- **Removed** 移除
- **Security** 安全
- **Deprecated** 计划废弃

> 本版本首次发布，分类聚合到"新增"。后续版本严格按图例分组。
