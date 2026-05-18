# 05 - 数据库设计

> 院内 AI 系统 - PostgreSQL schema 全集
>
> 版本：v0.1 · 日期：2026-05-18
> 数据库：PostgreSQL 16 (信创等价: 人大金仓 V9)
> 扩展：pgvector (向量检索)

## 设计原则

1. **每模块独立 schema 前缀**（如 `iam_user`, `cdr_patient`），便于一眼识别归属
2. **逻辑外键，不强约束物理外键**：跨模块只在 service 层校验存在性，避免删数据级联灾难
3. **软删除优先**：所有业务表带 `deleted_at`，不真删
4. **审计列标配**：`created_at / updated_at / created_by / updated_by` 全部表必备
5. **JSONB 用于"半结构化"字段**：FHIR 资源扩展、Agent 配置、Mapping YAML 等
6. **向量字段独立列**：用 `vector(1024)` 类型 + IVFFlat / HNSW 索引
7. **大表必带时间分区**：raw_event / audit_log / agent_execution 等高频写入表按月分区
8. **金仓兼容**：避免 PG 16 独有语法（如 `MERGE`、复杂 `LATERAL` 嵌套）

## 命名约定

| 类型 | 规则 | 示例 |
|------|------|------|
| 表名 | `{module}_{entity}` 蛇形小写 | `cdr_patient`, `agent_execution` |
| 主键 | 一律 `id`，`BIGINT` 雪花 ID | `id BIGINT PRIMARY KEY` |
| 外键 | `{ref_table}_id` | `patient_id`, `agent_id` |
| 时间 | `_at` 后缀 (TIMESTAMPTZ) | `created_at`, `admitted_at` |
| 枚举 | 用 VARCHAR + check 约束（不用 PG enum 类型，便于改） | `status VARCHAR(32)` |
| JSONB | `_json` 后缀 | `mapping_json`, `config_json` |
| 向量 | `_vec` 后缀 | `content_vec` |
| 索引 | `idx_{table}_{cols}` | `idx_cdr_patient_dept` |
| 唯一索引 | `uk_{table}_{cols}` | `uk_iam_user_username` |

## 通用列

所有业务表（除事件/审计/raw）一律包含：

```sql
id          BIGINT      PRIMARY KEY     -- 雪花 ID
tenant_id   BIGINT      NOT NULL        -- 院内多组织/未来 SaaS 用，私有化恒为 1
created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
created_by  BIGINT                       -- iam_user.id
updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
updated_by  BIGINT
deleted_at  TIMESTAMPTZ                  -- 软删除
version     INTEGER     NOT NULL DEFAULT 0  -- 乐观锁
```

## ER 概览（核心实体）

```
┌──────────────────────────────────────────────────────────────────┐
│                          iam 域                                   │
│   iam_user ──── iam_user_role ──── iam_role ──── iam_role_perm   │
│      │                                                            │
│      └──── iam_user_dept ──── iam_dept                            │
└──────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────┐
│                       connector 域                                │
│   connector_source ──── connector_mapping                        │
│        │                       │                                  │
│        └─── raw_event          └─── (用于 cdr 写入)              │
│   connector_dictionary ──── connector_dictionary_entry            │
└──────────────────────────────────────────────────────────────────┘
                                ↓
┌──────────────────────────────────────────────────────────────────┐
│                          cdr 域                                   │
│              ┌───────────────────────────────────┐                │
│              │           cdr_patient              │                │
│              └─────┬────────┬──────────┬─────────┘                │
│                    │        │          │                          │
│              cdr_encounter  cdr_allergy_intolerance               │
│                    │                                               │
│        ┌───────────┼───────────┬─────────────┬──────────┐         │
│        │           │           │             │          │         │
│   cdr_condition  cdr_medication_request  cdr_observation         │
│                  cdr_medication_administration                    │
│                  cdr_diagnostic_report                            │
└──────────────────────────────────────────────────────────────────┘
                                ↓
┌──────────────────────────────────────────────────────────────────┐
│              cohort  ←→  agent  ←→  workbench                     │
│                                                                   │
│   cohort ── cohort_member                                         │
│             cohort_subscription                                   │
│                                                                   │
│   agent ── agent_version  ──── agent_group ── agent_group_node    │
│            agent_execution ── agent_execution_step                │
│            skill ── skill_invocation                              │
│                                                                   │
│   workbench: prescription_review / monitoring_task /              │
│              adr_report / discharge_education                     │
└──────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────┐
│ 横切：domain_event(分区) / audit_log(分区) / notification │
└─────────────────────────────────────────────────────────┘
```

## 1. IAM 域（V2）

### `iam_user` — 用户

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGINT | PK |
| username | VARCHAR(64) | 唯一，工号或手机号 |
| password_hash | VARCHAR(255) | BCrypt |
| display_name | VARCHAR(64) | 显示名 |
| phone | VARCHAR(32) | |
| email | VARCHAR(128) | |
| avatar_url | VARCHAR(512) | |
| status | VARCHAR(16) | active / disabled / locked |
| last_login_at | TIMESTAMPTZ | |
| 通用列 | — | — |

索引：`uk_iam_user_username`, `idx_iam_user_phone`

### `iam_role` — 角色

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGINT | PK |
| code | VARCHAR(64) | 角色编码：`pharmacist` / `chief_pharmacist` / `admin` / `implementor` 等 |
| name | VARCHAR(64) | 显示名 |
| description | TEXT | |
| is_system | BOOLEAN | 系统内置角色不可删 |

### `iam_permission` — 权限点

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGINT | PK |
| code | VARCHAR(128) | 如 `prescription:review` / `agent:create` |
| name | VARCHAR(128) | |
| module | VARCHAR(32) | 所属模块 |
| description | TEXT | |

### `iam_user_role` / `iam_role_permission` / `iam_user_dept` — 关系表

只有 user_id / role_id / permission_id / dept_id + 通用列。

### `iam_dept` — 科室

```sql
id, parent_id, code, name, sort_order, level, path (物化路径如 /1/3/12/)
```

### Flyway 文件
`V2__iam.sql` — 详见 `business-app/src/main/resources/db/migration/V2__iam.sql`

---

## 2. Connector 域（V3）

### `connector_source` — 数据源配置

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGINT | PK |
| code | VARCHAR(64) | 唯一编码 `xy_his_main` |
| name | VARCHAR(128) | 显示名 "协和-HIS-主库" |
| source_type | VARCHAR(32) | `db_pull` / `hl7_mllp` / `fhir_subscription` / `webhook` / `file_watch` |
| config_json | JSONB | 各类型不同配置：JDBC URL / 端口 / 凭证等（敏感字段加密） |
| status | VARCHAR(16) | active / paused / error |
| last_sync_at | TIMESTAMPTZ | |
| last_error | TEXT | |

### `connector_mapping` — Mapping 配置

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGINT | PK |
| source_id | BIGINT | 关联数据源 |
| target_resource | VARCHAR(32) | 目标 FHIR 资源 `patient` / `encounter` / `medication_request` 等 |
| version | INTEGER | mapping 版本号（自增）|
| mapping_yaml | TEXT | YAML 源码（人编辑）|
| mapping_json | JSONB | 编译后的 JSON（运行时用）|
| status | VARCHAR(16) | draft / active / archived |
| field_coverage_pct | DECIMAL(5,2) | 字段命中率（测试时计算）|

### `connector_dictionary` — 字典表

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGINT | PK |
| code | VARCHAR(64) | `drug` / `icd10` / `dept` / `loinc` 等 |
| name | VARCHAR(128) | |
| description | TEXT | |

### `connector_dictionary_entry` — 字典条目

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGINT | PK |
| dict_id | BIGINT | 所属字典 |
| source_code | VARCHAR(128) | 院内编码 |
| source_label | VARCHAR(256) | 院内名称 |
| standard_code | VARCHAR(128) | 标准编码（ICD-10 / 国药码 / LOINC）|
| standard_label | VARCHAR(256) | |
| confidence | DECIMAL(3,2) | LLM 匹配置信度 |
| match_status | VARCHAR(16) | auto / human_confirmed / unmatched |

### `raw_event` — 原始事件留存（按月分区）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGINT | |
| source_id | BIGINT | |
| event_type | VARCHAR(64) | `patient_admitted` / `medication_ordered` 等 |
| raw_payload | JSONB | 原始数据 |
| raw_hash | VARCHAR(64) | 内容 SHA256，去重用 |
| received_at | TIMESTAMPTZ | |
| processed_at | TIMESTAMPTZ | |
| process_status | VARCHAR(16) | pending / success / failed |
| process_error | TEXT | |

**分区策略**：`PARTITION BY RANGE (received_at)` 按月一表。

---

## 3. CDR 域（V4）—— 核心标准化模型

借鉴 FHIR R4 但**简化裁剪**，只保留药学场景需要的字段。

### `cdr_patient` — 患者主索引

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGINT | PK |
| mrn | VARCHAR(64) | 病案号 (Medical Record Number) |
| source_id | VARCHAR(128) | 源系统患者 ID（如 HIS 的 PAT_ID）|
| name | VARCHAR(64) | |
| name_pinyin | VARCHAR(128) | 拼音首字母（搜索用）|
| id_card_hash | VARCHAR(64) | 身份证号 SHA256（不存原文）|
| id_card_last4 | CHAR(4) | 身份证后 4 位（脱敏展示）|
| gender | VARCHAR(16) | male / female / unknown |
| birth_date | DATE | |
| phone | VARCHAR(32) | 加密存储 |
| address | TEXT | 加密存储 |
| height_cm | DECIMAL(5,2) | |
| weight_kg | DECIMAL(5,2) | |
| ethnicity | VARCHAR(32) | |
| marital_status | VARCHAR(16) | |
| occupation | VARCHAR(64) | |
| extension_json | JSONB | 扩展字段 |
| 通用列 | — | — |

索引：`uk_cdr_patient_mrn`, `idx_cdr_patient_source`, `idx_cdr_patient_name_pinyin`

### `cdr_encounter` — 就诊（住院/门诊）

| 字段 | 说明 |
|------|------|
| id | PK |
| patient_id | → cdr_patient |
| source_id | 源系统就诊 ID |
| class | inpatient / outpatient / emergency |
| status | planned / in_progress / discharged / cancelled |
| admit_dept_id | → iam_dept |
| current_dept_id | 当前科室（可能转科）|
| bed_no | 床号 |
| admitted_at | 入院时间 |
| discharged_at | 出院时间 |
| length_of_stay_days | 住院天数（计算）|
| admit_diagnosis | 入院诊断（自由文本，简化）|
| chief_complaint | 主诉 |
| extension_json | JSONB |

索引：`idx_cdr_encounter_patient`, `idx_cdr_encounter_status_dept`, `idx_cdr_encounter_admitted_at`

### `cdr_condition` — 诊断

| 字段 | 说明 |
|------|------|
| patient_id, encounter_id | |
| icd10_code | 标准 ICD-10 |
| icd10_label | |
| source_code | 院内 |
| category | primary / secondary / discharge / admit |
| status | active / resolved / inactive |
| onset_date | 起病时间 |
| recorded_at | 记录时间 |

### `cdr_medication_request` — 医嘱

| 字段 | 说明 |
|------|------|
| patient_id, encounter_id | |
| source_id | HIS 医嘱 ID |
| drug_code | 院内药品码 |
| drug_name | 药品名 |
| atc_code | ATC 编码 |
| nrcm_code | 国家药品本位码 |
| dosage | 单次剂量 |
| dosage_unit | mg / g / ml |
| frequency | qd / bid / tid / q12h ... |
| route | po / iv / im / sc / topical |
| start_at, end_at | |
| status | active / on_hold / completed / cancelled / draft |
| prescriber_id | → iam_user (医师) |
| review_required | BOOLEAN — 是否需药师审方 |
| review_status | pending / approved / rejected / amendment_requested |
| extension_json | 处方笺号 / 用药目的 等 |

索引：`idx_cdr_medication_request_patient_status`, `idx_cdr_medication_request_review`

### `cdr_medication_administration` — 给药执行记录

医嘱开了，执行了没？什么时间、谁给的。

### `cdr_observation` — 检验/生命体征

| 字段 | 说明 |
|------|------|
| patient_id, encounter_id | |
| code | LOINC 或自定义 |
| label | 项目名 |
| category | lab / vital_sign / imaging |
| value_quantity | 数值 |
| value_unit | |
| value_string | 字符串值（非数值）|
| reference_range_low / high | 参考范围 |
| abnormal_flag | normal / high / low / critical_high / critical_low |
| observed_at | 采样时间 |

索引：`idx_cdr_observation_patient_code_observed`（**最关键索引**：按患者+项目+时间查 eGFR 趋势等用）

### `cdr_allergy_intolerance` — 过敏/不耐受

```
patient_id, substance_code, substance_label, type (allergy/intolerance),
severity, reaction (text), recorded_at
```

### `cdr_diagnostic_report` — 报告（影像 / 病理 / 检验综合）

```
patient_id, encounter_id, code, report_text, conclusion,
issued_at, attached_doc_url
```

---

## 4. Cohort 域（V5）

### `cohort` — 群组定义

| 字段 | 说明 |
|------|------|
| id | PK |
| name | |
| description | |
| type | dynamic / static |
| filter_json | JSONB — 筛选 DSL（详见 06-api-design.md）|
| refresh_cron | 动态群组刷新 cron |
| last_refreshed_at | |
| member_count | 缓存计数 |
| owner_id | → iam_user |
| visibility | private / department / public |

### `cohort_member` — 群组成员（快照）

```
cohort_id, patient_id, snapshot_at, removed_at
```

复合索引 (cohort_id, patient_id) 唯一。

### `cohort_subscription` — 订阅

```
cohort_id, user_id, notify_on_change BOOLEAN
```

---

## 5. Agent 域（V6）

### `agent` — 智能体（最新版本指针）

| 字段 | 说明 |
|------|------|
| id | PK |
| code | 唯一 |
| name | |
| category | review / monitoring / education / adr / custom |
| current_version_id | → agent_version |
| status | draft / active / paused / archived |
| trigger_types | TEXT[] - event/cohort/cron/manual |
| trigger_event | VARCHAR(64) - 事件触发的事件名 |
| applicable_depts | BIGINT[] - 适用科室（空=全院）|
| high_risk | BOOLEAN - 输出需药师二次确认 |

### `agent_version` — 智能体版本（核心）

| 字段 | 说明 |
|------|------|
| id | PK |
| agent_id | |
| version | 数字版本 (v1, v2...) |
| prompt_template_id | → prompt_template |
| input_schema_json | JSONB - 需要的患者数据切片 |
| output_schema_json | JSONB - JSON Schema 约束输出 |
| tools_json | JSONB - 工具/Skill 列表 |
| model | VARCHAR(64) - 模型名 |
| temperature | DECIMAL(3,2) |
| max_tokens | INTEGER |
| canary_pct | INTEGER - 灰度百分比 |
| canary_depts | BIGINT[] - 灰度科室 |
| published_at | |
| change_note | TEXT |

### `agent_group` — 智能体组（DAG）

| 字段 | 说明 |
|------|------|
| id, code, name | |
| dag_json | JSONB - 节点和边的拓扑结构 |
| status | |

### `agent_group_node` — DAG 节点（冗余表，便于查询）

```
group_id, node_key, node_type (agent/condition/skill/branch),
agent_id (如是 agent 节点), config_json, position_x, position_y
```

### `agent_execution` — 执行记录（按月分区）

| 字段 | 说明 |
|------|------|
| id | |
| agent_id / agent_version_id | |
| agent_group_id | 来自哪个 group（可空）|
| trigger_type | event / cohort / manual / cron |
| patient_id | 关联患者 |
| input_json | JSONB |
| output_json | JSONB |
| status | running / suspended / completed / failed |
| started_at, ended_at | |
| duration_ms | |
| error_message | TEXT |
| token_usage_in, token_usage_out | INTEGER |
| workflow_instance_id | 工作流引擎实例 ID |

### `agent_execution_step` — DAG 节点执行步骤

```
execution_id, step_key, step_type, status, input_json, output_json,
started_at, ended_at, error_message
```

### `skill` — 外部 Skill 注册表（来自外部 Skill 系统的元数据缓存）

| 字段 | 说明 |
|------|------|
| id, code, name | |
| description | |
| invocation_mode | sync / async |
| input_schema_json / output_schema_json | |
| endpoint_url | 外部 Skill 系统的 endpoint |
| auth_method | 凭证管理（引用 vault 不存明文）|
| status | active / inactive |
| last_synced_at | 从外部 Skill 系统同步时间 |

### `skill_invocation` — Skill 调用记录（处理异步状态）

| 字段 | 说明 |
|------|------|
| id, invocation_id (UUID, 外部系统知道这个) | |
| skill_id | |
| agent_execution_id | 哪个 agent 执行触发的 |
| step_key | 哪个 DAG 节点 |
| status | pending / running / completed / failed / timeout |
| input_json / output_json | |
| invoked_at, callback_at | |
| timeout_at | |
| callback_signature | HMAC 签名 |

---

## 6. Workbench 域（V7）

### `prescription_review` — 审方单

| 字段 | 说明 |
|------|------|
| id | |
| medication_request_id | → cdr_medication_request |
| patient_id | |
| agent_execution_id | 关联 AI 审查结果 |
| ai_risk_level | high / medium / low / normal |
| ai_findings_json | JSONB - 风险点列表 + 依据 |
| ai_suggestion | TEXT |
| review_status | pending / approved / amendment / rejected |
| reviewer_id | → iam_user (药师) |
| reviewed_at | |
| reviewer_note | TEXT |
| notify_prescriber | BOOLEAN |
| sla_due_at | SLA 截止时间（如 2h 内必审）|

### `monitoring_task` — 监护任务

```
id, patient_id, cohort_id, agent_id, agent_execution_id,
risk_level, status (pending/handled/dismissed),
findings_json, assigned_to, handled_at, handler_note
```

### `adr_report` — 不良反应

```
id, patient_id, medication_request_id, suspected_drug, reaction_desc,
severity, causality, reporter_id, status, reported_at,
follow_up_required, national_submitted (是否已上报国家系统)
```

### `discharge_education` — 出院教育材料

```
id, patient_id, encounter_id, agent_execution_id,
content_json (结构化教育内容), language_level (basic/intermediate/advanced),
delivered_channels TEXT[] (sms/print/wechat), delivered_at,
patient_acknowledged BOOLEAN
```

---

## 7. Knowledge 域（V8）

### `knowledge_base` — 知识库

```
id, code, name, description, visibility (private/department/public),
owner_id, document_count, total_chunks, embedding_model
```

### `knowledge_document` — 文档

```
id, kb_id, title, source_type (file/url/manual), file_url,
mime_type, file_size, ingest_status (pending/processing/done/failed),
chunk_count, ingested_at
```

### `knowledge_chunk` — 切片 + 向量

| 字段 | 说明 |
|------|------|
| id | |
| document_id | |
| chunk_index | |
| content | TEXT |
| content_vec | vector(1024) ★ 向量字段 |
| metadata_json | JSONB |

索引：`USING hnsw (content_vec vector_cosine_ops)` (pgvector HNSW 索引)

---

## 8. Prompt 域（V9）

### `prompt_template` — 模板

```
id, code, name, category, current_version_id, description
```

### `prompt_template_version` — 模板版本

```
id, template_id, version, content (TEXT - 含变量占位符),
variables_json (变量定义), changelog, created_at, published_at, status
```

---

## 9. Audit 域（V10）— 审计日志（按月分区）

### `audit_log`

| 字段 | 说明 |
|------|------|
| id | |
| user_id | 操作人（系统行为为 NULL）|
| user_ip | |
| user_agent | |
| action | 行为编码：`prescription:review:approve` |
| resource_type | patient / agent / mapping / ... |
| resource_id | |
| patient_id | 冗余，便于按患者过滤 |
| detail_json | JSONB - 完整快照 |
| trace_id | 链路追踪 |
| occurred_at | TIMESTAMPTZ |

索引：`idx_audit_user_time`, `idx_audit_patient_time`, `idx_audit_action_time`
分区：按月 RANGE 分区，保留 5 年（合规要求）

---

## 10. Event 域（V11）

### `domain_event` — 域事件总线（替代 Kafka）

| 字段 | 说明 |
|------|------|
| id | |
| aggregate_type | patient / medication_request / agent_execution ... |
| aggregate_id | |
| event_type | `medication_order_created` 等 |
| payload_json | JSONB |
| occurred_at | |
| published_at | NULL 时表示未发布 |
| status | pending / published / failed |

**Outbox 模式**：业务写表 + 写 event 在同一事务，后台 worker 扫 pending → 推 Redis Stream → 消费者订阅。

分区：按月。

---

## 11. Notification 域（V12）

```
notification: id, recipient_id, type (system/business/alert),
channel (in_app/sms/email/wechat), title, body, link_url,
status (pending/sent/read), sent_at, read_at
```

---

## 索引策略

### 必须的索引

```sql
-- 查询频次最高的：按患者查全息数据
CREATE INDEX idx_cdr_encounter_patient ON cdr_encounter(patient_id, admitted_at DESC);
CREATE INDEX idx_cdr_medication_request_patient ON cdr_medication_request(patient_id, start_at DESC);
CREATE INDEX idx_cdr_observation_patient_code ON cdr_observation(patient_id, code, observed_at DESC);
CREATE INDEX idx_cdr_condition_patient ON cdr_condition(patient_id, status);

-- 审方队列：按状态+科室
CREATE INDEX idx_prescription_review_status ON prescription_review(review_status, sla_due_at)
    WHERE review_status = 'pending';   -- partial index

-- 群组匹配
CREATE INDEX idx_cdr_patient_dept ON cdr_encounter(current_dept_id) WHERE status = 'in_progress';

-- 审计查询
CREATE INDEX idx_audit_user_time ON audit_log(user_id, occurred_at DESC);
CREATE INDEX idx_audit_patient_time ON audit_log(patient_id, occurred_at DESC);

-- 向量检索
CREATE INDEX idx_knowledge_chunk_vec ON knowledge_chunk
    USING hnsw (content_vec vector_cosine_ops);
```

### JSONB 字段的 GIN 索引（按需）

```sql
-- 当需要按 JSONB 字段查询时才建
CREATE INDEX idx_agent_execution_input_patient
    ON agent_execution USING gin ((input_json -> 'patient_id'));
```

## 分区策略

按月分区的表：
- `raw_event`
- `audit_log`
- `agent_execution`
- `domain_event`

每月底自动创建下个月分区（pg_cron 调度 or 应用启动检查）。

## 数据保留与归档

| 表 | 保留期 | 归档目标 |
|----|--------|---------|
| raw_event | 30 天热 + 1 年冷 | MinIO 压缩归档 |
| audit_log | 5 年 | 不归档（合规）|
| agent_execution | 90 天热 + 1 年冷 | MinIO 归档 |
| domain_event | 7 天 | 删除（已消费）|
| cdr_* | 永久 | 永久 |

## 信创适配注意点

| 注意点 | PG 16 | 金仓 V9 | 应对 |
|-------|-------|---------|------|
| pgvector | 原生 | KingbaseAI 插件 | 用 service 层抽象，能切 |
| 分区表 | 完美 | 支持 | OK |
| JSONB | 完美 | 支持但函数略少 | 避免 `jsonb_path_query` |
| 物化路径 (LTREE) | 扩展 | 不支持 | 用字符串 `path` 字段代替 |
| `MERGE` 语句 | 16+ 支持 | 不支持 | 用 `INSERT ... ON CONFLICT` |
| 雪花 ID | 应用层生成 | OK | OK |

## 表清单总览（共 ~35 表）

| Module | 表数 |
|--------|------|
| iam | 7 |
| connector | 5 |
| cdr | 8 |
| cohort | 3 |
| agent | 8 |
| workbench | 4 |
| knowledge | 3 |
| prompt | 2 |
| audit | 1 (分区) |
| event | 1 (分区) |
| notification | 1 |
| **合计** | **43** |

## Flyway 迁移文件清单

详见 `business-app/src/main/resources/db/migration/`：

```
V1__init.sql               扩展 + 基础
V2__iam.sql                用户/角色/权限/科室
V3__connector.sql          Connector / Mapping / 字典 / Raw 事件
V4__cdr.sql                Patient / Encounter / Condition / Medication / Observation / Allergy / DiagnosticReport
V5__cohort.sql             群组
V6__agent.sql              Agent / AgentGroup / AgentExecution / Skill
V7__workbench.sql          PrescriptionReview / MonitoringTask / AdrReport / DischargeEducation
V8__knowledge.sql          KnowledgeBase / Document / Chunk
V9__prompt.sql             PromptTemplate
V10__audit.sql             AuditLog (含分区)
V11__event.sql             DomainEvent (含分区)
V12__notification.sql      Notification
V13__seed_dictionaries.sql 种子数据：内置字典（gender / status / 部分 ICD）
V14__seed_iam.sql          种子数据：默认角色 + admin 用户
```

## 下一步

→ [06-api-design.md](./06-api-design.md) REST API 设计
→ [07-rbac.md](./07-rbac.md) 权限模型
