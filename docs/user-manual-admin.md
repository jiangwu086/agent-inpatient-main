# 管理员手册

> 适用版本：agent-inpatient v1.0.0
> 适用对象：药剂科管理员、临床药学组组长、医务质控、运营管理员
> 文档版本：2026-05-21

> 信息科 / IT 角色请参阅 `docs/user-manual-it.md`；本手册聚焦"业务管理员"。

---

## 第一章 管理后台总览

### 1.1 进入方式

- 浏览器登录系统 → 顶部右上角"管理后台"图标 → 进入 `/admin`
- 仅"系统管理员"或具有 `admin.*` 权限角色可见
- 二次验证：管理员身份需开启 TOTP / U-Key（默认强制）

[TODO: 截图 管理后台主页]

### 1.2 模块清单

| 一级模块 | 二级 | 主要职责 |
|----------|------|----------|
| 组织与权限 | 用户 / 角色 / 权限 / 科室树 | RBAC + 组织架构 |
| 数据接入 | Connector / Mapping / 字典 / 历史回灌 | 院内外数据接入与结构化 |
| 智能体 | 智能体目录 / 编排 / Prompt 版本 / Skill 注册 | AI 工作流配置 |
| 业务配置 | 审方规则 / 监护规则 / ADR 模板 / 报告模板 | 业务侧规则 |
| 质量与审计 | 数据质量 / 审计日志 / 操作回放 | 合规与质量 |
| 监控运维 | 系统设置 / Monitoring / HIS 集成监控 | 运行态可观测 |
| 经营 | 服务费收入 / 工作量 / 驾驶舱 | 经营分析 |

---

## 第二章 用户与角色管理

### 2.1 用户列表

- 路径：`/admin/users`
- 列：工号、姓名、手机、邮箱、所属科室、角色、状态（在职 / 停用 / 离职）、最近登录
- 支持搜索：工号 / 姓名 / 手机 / 部门
- 新建用户：单条 / Excel 批量导入（模板见"下载导入模板"按钮）
- 用户来源：
  - **本地账户**：系统直接创建
  - **HIS 同步**：通过 HIS Connector 每日同步
  - **AD/LDAP / OAuth**：SSO 模式自动创建

### 2.2 用户字段

| 字段 | 说明 |
|------|------|
| 工号 | 主键，需与 HIS 一致 |
| 姓名 | 真实姓名 |
| 手机 / 邮箱 | 用于短信、找回密码、通知 |
| 科室 | 多选，支持主科室 + 协同科室 |
| 角色 | 多选 |
| 双因子 | 是否启用 TOTP / SMS |
| 状态 | enabled / disabled / locked |
| 入职日期 / 离职日期 | 用于自动停用 |

### 2.3 用户生命周期

- 新增 → 启用 → 离职 → 停用 → 归档（保留审计 5 年）
- 停用立即清除所有 session
- 离职日期到达时定时任务自动停用

### 2.4 角色管理

- 路径：`/admin/roles`
- 系统预置 7 个角色：
  1. 普通药师（pharmacist）
  2. 高级药师（pharmacist.senior）
  3. 药剂科主任（pharmacy.director）
  4. ADR 监测员（adr.monitor）
  5. 临床药学组长（clinical.lead）
  6. 信息科（it.admin）
  7. 系统管理员（sys.admin）
- 可自定义角色：组合细粒度权限
- 角色变更立即生效（清 session 缓存）

### 2.5 权限矩阵

- 路径：`/admin/permissions`
- 二维矩阵：左侧资源（patient / order / approval / report / agent / mapping / settings…），上侧操作（view / edit / sign / approve / delete / export）
- 通过"角色 × 资源 × 操作"勾选
- 数据范围控制：全院 / 本科室 / 本人；多个数据范围取并集

[TODO: 截图 权限矩阵]

### 2.6 双因子与密码策略

- 路径：`/admin/security/password-policy`
- 可调：最小长度、字符类别要求、有效期、历史不重复 N 次
- 双因子：禁用 / 可选 / 强制三档
- 锁定策略：连续 N 次失败锁定 M 分钟

---

## 第三章 科室树维护

### 3.1 结构

- 路径：`/admin/orgs`
- 三层：医院 → 院区 → 科室；最大支持 6 层
- 字段：编码（与 HIS 一致）、名称、上级、负责人、电话、状态、排序
- 支持拖拽调整层级

### 3.2 同步策略

- 若 HIS Connector 启用"组织同步"：每日凌晨自动拉取，新增 / 改名同步，**不自动删除**
- 删除需管理员手工确认（避免误删导致引用断裂）

### 3.3 科室属性

- 病区 / 门诊 / 医技 / 行政 标签
- 是否纳入审方范围
- 是否有 ICU / 抢救室标记
- 默认审方药师组

---

## 第四章 Connector 配置

> 注：Connector 涉及与 HIS / LIS / 检验 / 药库系统对接，**强烈建议信息科或厂商工程师操作**。本节仅介绍管理员可见维度。

### 4.1 Connector 列表

- 路径：`/admin/connectors`
- 列：名称、类型（HIS / LIS / PACS / HL7 / FHIR / DBLink / Webhook）、状态（运行中 / 暂停 / 错误）、最近成功时间、最近失败时间、当日吞吐

### 4.2 状态指标

每个 Connector 卡片显示：

- 实时吞吐（条 / 分钟）
- 成功率（近 1 小时 / 24 小时）
- 平均延迟（端到端）
- 失败原因 Top 5

### 4.3 暂停 / 启动

- 管理员可暂停某 Connector（如 HIS 维护）
- 启动后会从断点续传（基于 offset 表）

### 4.4 重试与死信

- 失败消息进入 `connector_dead_letter` 表
- 管理员可手工"重试"或"丢弃"
- 推荐：先在沙箱重放、确认成功后再批量"重试"

### 4.5 接入新 Connector

详见 `docs/user-manual-it.md` 第四章。

---

## 第五章 Mapping 配置

### 5.1 概念

Mapping 把"院内业务系统"的字段、字典、单位映射到本系统的标准 CDR 模型（FHIR 风格 + 卫健委 WS445）。

### 5.2 Mapping 文件结构

- 路径：`/admin/mapping`
- 每个 Mapping 一个 YAML 配置，主要字段：

```yaml
id: his.order.medication.v1
source:
  system: HIS
  table: ORDER_MEDICATION
target: CDR.MedicationOrder
fields:
  - source: PAT_ID
    target: patient.id
  - source: DRUG_NAME
    target: medication.display
  - source: DRUG_CODE
    target: medication.code
    dict: drug.code   # 走字典翻译
  - source: DOSE
    target: dose.value
  - source: DOSE_UNIT
    target: dose.unit
    dict: unit.code
rules:
  - when: DRUG_CODE STARTS WITH "ANTI"
    set: medication.category = "antibiotic"
version: 1
```

### 5.3 编辑流程

1. 复制现有 Mapping → 修改 → 保存为草稿
2. "试运行"：选最近 24h 数据 → 看结构化结果 + 差异
3. 评审：药剂科 + 信息科会签
4. 上线：版本号 +1，旧版本保留可回滚

### 5.4 版本与回滚

- 每个 Mapping 保留近 20 个版本
- 上线后 24h 内可一键回滚
- 超过 24h 需新建版本反向修改

### 5.5 试运行

- 选数据范围（如最近 1000 条）
- 输出：成功条数、字段空率、字典命中率、规则触发统计
- 对比线上版本差异（diff 视图）

[TODO: 截图 Mapping 试运行]

---

## 第六章 字典维护

### 6.1 字典分类

| 字典编码 | 中文名 | 标准源 |
|----------|--------|--------|
| drug.code | 药品编码 | YPID + 院内自编 |
| icd.10 | 疾病分类 | ICD-10 + 国标 |
| icd.9-cm-3 | 手术操作 | ICD-9-CM-3 |
| loinc | 检验项目 | LOINC |
| unit.code | 计量单位 | UCUM |
| route | 给药途径 | NCCD |
| frequency | 给药频次 | NCCD |
| department | 科室 | 卫健委 + 院内 |

### 6.2 维护操作

- 路径：`/admin/dict/<code>`
- 列：标准码、标准名、院内码、院内名、状态、生效日期、失效日期
- 新增：单条 / Excel 批量
- 别名管理：每条字典支持多个别名（应对历史 HIS 多种写法）
- 变更生效：实时（Mapping 引擎热加载）

### 6.3 字典与 Mapping 解耦

- Mapping 只引用字典编码，不写死映射
- 字典更新立即作用于所有引用它的 Mapping

### 6.4 字典审核

- 高频变更字典（drug.code、icd.10）的"删除 / 失效"动作走"双人复核"

[TODO: 截图 药品字典]

---

## 第七章 数据质量监控

### 7.1 入口

- 路径：`/admin/data-quality`
- 卡片化：每个 Connector × 每张关键表

### 7.2 指标体系

| 指标 | 阈值参考 |
|------|----------|
| 字段空率 | < 5%（关键字段 < 1%） |
| 字典命中率 | > 95% |
| 时效（事件到达 - 业务发生） | P95 < 5 分钟 |
| 异常增量 | 同比波动 < ±30% |
| 主键重复率 | = 0 |
| 时间穿越（业务时间 > 当前） | = 0 |

### 7.3 告警

- 阈值越线 → sys_alert 表生成告警 → 管理员通知（短信 / 钉钉 / 邮件）
- 路径：`/admin/data-quality/alerts`

### 7.4 异常处置

- 单条异常：查看原始报文 + 错误堆栈
- 批量异常：触发数据修复任务（重跑 Mapping、字典补录、原始数据修正）

[TODO: 截图 数据质量驾驶舱]

---

## 第八章 历史数据回灌

### 8.1 适用场景

- 上线首次：将上线日往前 1 年的医嘱 / 检验等历史数据导入 CDR
- 重构 Mapping 后：旧数据按新 Mapping 重算

### 8.2 回灌任务

- 路径：`/admin/backfill`
- 配置：源系统 + 表 + 时间范围 + Mapping 版本 + 并行度
- 任务进度：已读、已写、失败、ETA
- 失败行下载 CSV

### 8.3 注意事项

- 建议在业务低峰（22:00-6:00）执行
- 历史回灌**不触发智能体**（避免重复审方）
- 并行度默认 4，过高会拖垮 HIS

---

## 第九章 审计日志

### 9.1 日志范围

| 类别 | 内容 |
|------|------|
| 登录登出 | 谁 / 何时 / IP / 设备 / 成功失败 |
| 敏感字段访问 | 谁解密了哪患者哪字段 |
| 业务操作 | 审方签字、ADR 上报、医嘱拦截 |
| 配置变更 | 用户、角色、权限、字典、Mapping、Prompt |
| 数据导出 | 谁导出了什么、范围 |

### 9.2 查询

- 路径：`/admin/audit`
- 过滤：时间、用户、操作类型、资源、关键字
- 导出 CSV / Excel（导出动作本身也会被审计）

### 9.3 保留

- 默认保留 5 年（医疗合规刚需）
- 物理存储分热（PG）+ 冷（每月归档到对象存储）
- **任何人无权删除审计日志，只能"标记作废"**

### 9.4 操作回放

- 选中某次操作 → "回放" → 前端按当时数据 + 当时界面快照重现（含表单内容、签字流）
- 主要用于纠纷场景

[TODO: 截图 审计日志查询]

---

## 第十章 系统设置

### 10.1 LLM 配置

- 路径：`/admin/settings/llm`
- 字段：Provider（vLLM / MindIE / DeepSeek / OpenAI 兼容）、Base URL、API Key、模型名、并发上限、超时
- 多 Provider：主备容灾，自动 failover
- 健康检查：每 30 秒 ping `/v1/models`

### 10.2 SMTP（邮件）

- 路径：`/admin/settings/smtp`
- 字段：Host / Port / User / Password / From / TLS
- 测试发送

### 10.3 SMS（短信）

- 路径：`/admin/settings/sms`
- Provider：阿里云 / 腾讯云 / 院内短信网关
- 模板管理：登录验证码、找回密码、严重 ADR 提醒、审方超时

### 10.4 SSO

- 路径：`/admin/settings/sso`
- 支持：OAuth2 / OIDC / SAML2 / LDAP
- 字段映射：external_id → user.username
- 启用后本地账号仍保留作"应急通道"

### 10.5 备份策略

- 路径：`/admin/settings/backup`
- 字段：每日全量时间、增量频率、保留天数、远端目的地（NAS / OSS / MinIO）
- 手工"立即备份"按钮
- 恢复演练记录表

### 10.6 安全策略

- 密码策略（见 2.6）
- 会话超时（默认 30 分钟无操作登出）
- IP 白名单（管理后台 / 全系统）
- 二次验证策略

[TODO: 截图 LLM 配置页]

---

## 第十一章 Monitoring（监控）

### 11.1 接入 Prometheus

- 系统暴露 `/actuator/prometheus`（business-app）与 `/metrics`（ai-engine）
- Grafana 面板见 `docs/user-manual-it.md` 部署章节

### 11.2 关键指标

| 指标 | 期望 | 越线告警 |
|------|------|----------|
| business-app HTTP P95 | < 500ms | > 1s 持续 5 分钟 |
| ai-engine LLM 调用 P95 | < 8s | > 15s 持续 5 分钟 |
| PG CPU | < 70% | > 85% 持续 10 分钟 |
| Redis 内存 | < 70% | > 85% |
| 队列堆积（审方任务） | < 200 | > 500 |
| Connector 失败率 | < 0.5% | > 2% 持续 1 小时 |

### 11.3 告警接收

- sys_alert 表 → 管理员"告警中心"`/admin/alerts`
- 同步短信 / 钉钉 / 邮件（根据 10.x 配置）
- 支持 ack / resolve / 转单

---

## 第十二章 HIS 集成监控

### 12.1 监控维度

- 各 HIS Connector 实时连通性
- 关键事件流（医嘱 / 检验 / 出入院）的端到端时延
- 回写 HIS 成功率（病程书写、加收事件）

### 12.2 故障处置

- 失败回写：自动重试 5 次 → 仍失败入死信
- 管理员可批量"重发"或"标记人工处理"
- 与 HIS 厂商对接的工单一键生成

[TODO: 截图 HIS 监控面板]

---

## 第十三章 服务费收入查看

### 13.1 加收来源

- 审方完成且满足"医保药事服务"规则时自动触发 15 元加收
- 写入 `service_fee_event` 表
- 每月 1 日推送至 HIS 收费

### 13.2 报表

- 路径：`/admin/finance/service-fee`
- 维度：药师 / 科室 / 月份 / 病种
- 字段：触发次数、单价、合计金额、HIS 入账状态、退费数

### 13.3 对账

- 月末与 HIS 收费明细对账（系统自动 + 人工抽查）
- 差异处理：标记类型（重复 / 漏推 / 退费）+ 处理记录

---

## 第十四章 业务配置（规则模板）

### 14.1 审方规则模板

- 路径：`/admin/rules/approval`
- 规则按"药品类别 × 患者属性 × 临床场景"组合
- 例：万古霉素 + 肌酐 > 1.5 → 调整剂量建议（CrCl 公式）
- 模板字段：触发条件、动作（拦截 / 警告 / 建议）、引用指南

### 14.2 监护规则模板

- 类似 14.1，按指标趋势 / 频率组合
- 例：使用万古第 3 天未做血药浓度 → TDM 提醒

### 14.3 ADR 模板

- NMPA 标准表单字段 + 院内补充字段
- 严重度判定规则

### 14.4 报告模板

- 模板引擎：Markdown + 占位符（如 `{{月份}}` `{{本科室抗菌 DDD}}`）
- 可视化模块：表格、柱状图、折线图
- 模板版本化

---

## 附录 A 权限速查

| 操作 | 默认角色 |
|------|----------|
| 创建用户 | sys.admin |
| 编辑科室树 | sys.admin / it.admin |
| 修改 Mapping | it.admin |
| 修改字典 | it.admin / clinical.lead（部分） |
| 审方签字（第二/三签）| pharmacist.senior / pharmacy.director |
| ADR 院内审核 | pharmacy.director |
| 查看服务费 | pharmacy.director / 财务（独立账号） |
| 导出审计日志 | sys.admin（强制二次验证） |

## 附录 B 常见任务 SOP

1. 新员工入职
   - HIS 录入 → 等次日同步；或在系统直接新建 → 关联科室与角色 → 邮件 + 短信通知初始密码 → 强制双因子
2. 离职
   - HIS 标记离职 → 次日自动停用；如需立即停用，管理员手工切状态
3. 药品字典批量更新
   - 维护组导出当前字典 → Excel 编辑 → 上传 → 试运行 → 评审 → 发布
4. 历史回灌（上线初始化）
   - 选时间窗 → 选 Mapping 版本 → 22:00 启动 → 次晨核对 → 验收
5. 紧急回滚 Mapping
   - `/admin/mapping/<id>/rollback` → 选版本 → 确认 → 生效（5 秒内）

## 附录 C 版本

- v1.0.0（2026-05-21）首版

