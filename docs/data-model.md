# 数据模型 · 前后端字段级合同 / API 规范（v0.1）

> 院内 AI 系统（agent-inpatient）
>
> 版本：v0.1 · 日期：2026-05-20
>
> **本文件是前后端实施的"标准合同"**：前端 `frontend/src/types/index.ts` + `frontend/src/mock/*.ts` 是设计基准，后端**必须 100% 字段覆盖**。本文将每一个 TS 字段 → PostgreSQL 列 → Java DTO 字段三段映射写死，并固化 API endpoint。
>
> 适用范围：`business-app`（Spring Boot 单体）+ `frontend`（React）。AI 计算层（`ai-engine`）不在本文范围。

> [v3 修订] **本系统的核心商业模式是"AI + 药师 + 医生三方签字触发 15 元/床日临床药学服务费"**（医保规定：30 天内累计 ≤90 元，超 30 天累计 ≤150 元）。所有数据模型设计必须保证三方签字证据链完整、HIS 回写可追溯、医保抽查可取证。任何破坏"三方签字 → 收费触发 → HIS 回写"链条的设计变更需经过 ADR 评估。HIS 对接是产品命根子；v3 将系统从"独立 AI 系统"重新定调为"**HIS 深度集成系统**"，新增第 0 / 0.5 章，以及第 4 章 ADR D23-D30、第 5 章 B8、第 6 章 6.14-6.17、第 8 章自查清单条目 18-25。

---

## 目录

- [第 0 章 · 数据流分层与责任边界](#第-0-章--数据流分层与责任边界) **[v3]**
- [第 0.5 章 · 院内系统集成（HIS 对接）](#第-05-章--院内系统集成his-对接) **[v3]**
- [第 1 章 · 总则](#第-1-章--总则)
- [第 2 章 · 业务域字段映射](#第-2-章--业务域字段映射)
  - [2.1 IAM（用户/角色/权限/部门）](#21-iam用户角色权限部门)
  - [2.2 CDR（患者临床数据）](#22-cdr患者临床数据)
  - [2.3 工作台业务任务](#23-工作台业务任务)
  - [2.4 群组（Cohort）](#24-群组cohort)
  - [2.5 智能体平台](#25-智能体平台)
  - [2.6 Prompt / Skill](#26-prompt--skill)
  - [2.7 知识库](#27-知识库)
  - [2.8 数据接入（Connector / Mapping / Dictionary / Import / DQ）](#28-数据接入connector--mapping--dictionary--import--dq)
  - [2.9 报告 / 消息 / 审计](#29-报告--消息--审计)
  - [2.10 系统配置 / 驾驶舱 / 监控](#210-系统配置--驾驶舱--监控)
- [第 3 章 · 实体关系图（ER）](#第-3-章--实体关系图er)
- [第 4 章 · 待决策项（ADR 候选）](#第-4-章--待决策项adr-候选)
- [第 5 章 · 实施分期（B1–B7）](#第-5-章--实施分期b1b7)
- [第 6 章 · 全局通用约束](#第-6-章--全局通用约束)
- [第 7 章 · v2 修订补丁汇总](#第-7-章--v2-修订补丁汇总)

---

> [v3 修订] 以下两章（第 0 章、第 0.5 章）为 v3 新增，置于第 1 章之前，作为整个数据模型的"商业模式 + 系统边界"前置约束。所有第 1 章之后的设计若与第 0 / 0.5 章冲突，以第 0 / 0.5 章为准（除字段级映射表与 6.13 命名修复表外）。

## 第 0 章 · 数据流分层与责任边界

### 0.1 商业模式背景与刚性约束

> [v3 修订] 必读。所有后续设计都服务于以下三条刚性约束：

1. **收费规则刚性**：医保新增临床药学服务费 **15 元/床日**；30 天内累计 **≤ 90 元**；超 30 天累计 **≤ 150 元**。一床一日一笔，超额不发生。
2. **三方签字刚性**：**AI + 药师 + 医生三方必须都签字**，且证据链完整，经得起医保抽查（医保抽查保留期 5 年）。任何一方缺位，**收费不触发**。
3. **病程留痕刚性**：审方过程必须以"病程记录"形式回写 HIS（医院信息系统）；ADR（药物不良反应）必须上报 NMPA；出院教育必须并入 HIS 出院小结。**任何回写失败必须有失败兜底 + 告警 + 人工补救路径**。

### 0.2 5 步业务主流程（产品命根子）

```
[Step 1] 医生在 HIS 开药
   │
   ▼
[Step 2] 我们 AI 审方（< 3 秒）→ 标红 / 标黄 / 通过
   │            └→ 写 prescription_review + agent_execution + prescription_signoff.ai_*
   ▼
[Step 3] 药师在工作台"采纳/修改/驳回" + 签字（目标 < 3 分钟）
   │            └→ 写 prescription_signoff.pharmacist_* + prescription_review.review_status
   │            └→ outbox push 决策到 HIS（医生工作站弹窗）
   ▼
[Step 4] 医生在 HIS 收建议 → 接受改医嘱 或 写不接受理由（目标 < 1 分钟）
   │            └→ HIS webhook 回我们 → 写 prescription_signoff.physician_*
   ▼
[Step 5] 三方签字齐全 → 自动 15 元加收医嘱 + 病程回写 HIS
                └→ 写 billing_charge（含 monthly_accumulated 校验） + progress_note_writeback
                └→ outbox push 收费医嘱 + 病程到 HIS
                └→ 归档 evidence_bundle 5 年（医保抽查）
```

每一步对应的数据点见第 0.5.3 节"5 步流程的数据模型"。

### 0.3 三层数据流架构

> [v3 修订] 系统总数据流分为"源系统层 / 镜像层 / 业务层 / 回写层"四个层级（其中"源系统层 / 回写层"对外，"镜像层 / 业务层"对内）：

```
┌──────────────────────────────────────────────────────────────────┐
│ [源系统层 · External]                                              │
│ HIS / LIS / CIS / PACS / 财务 / 合规 / 安防 / AD-LDAP / SSO      │
│ / 医保审核 / NMPA / 卫健委 / 省药监                                │
└─────────────────────────┬────────────────────────────────────────┘
                          │ connector_source (direction='pull')
                          ▼
┌──────────────────────────────────────────────────────────────────┐
│ [镜像层 CDR · Read-Only Mirror]                                   │
│ cdr_patient / cdr_encounter / cdr_observation                     │
│ / cdr_medication_request / cdr_condition / cdr_progress_note      │
│ / cdr_microbiology / cdr_diagnostic_report / cdr_surgery / ...    │
│ 元数据列：source_system / source_id / synced_at / sync_version     │
│ 写入路径：仅 connector pipeline；业务层只读                          │
└─────────────────────────┬────────────────────────────────────────┘
                          │ (只读引用 / FK)
                          ▼
┌──────────────────────────────────────────────────────────────────┐
│ [业务层 · Owned by Us]                                            │
│ 智能体配置 / 智能体执行 / 审方决策 / 三方签字 / 报告 / 群组 / 消息   │
│ / 知识库 / 工作台任务 / 计费 / 病程草稿 / ADR 草稿                  │
│ 写入路径：本系统自身业务流；可读 CDR，不可写 CDR                     │
└─────────────────────────┬────────────────────────────────────────┘
                          │ connector_source (direction='push')
                          │ + connector_push_log (outbox)
                          ▼
┌──────────────────────────────────────────────────────────────────┐
│ [回写层 · External Sinks]                                         │
│ HIS（医嘱状态 / 病程 / 收费医嘱 / 出院小结）                         │
│ ADR 国家系统（NMPA）/ 省药监 / 财务系统 / 卫健委上报                 │
└──────────────────────────────────────────────────────────────────┘
```

### 0.4 每张表的归属分类

> [v3 修订] 所有表分为三类，加 `[镜像]` / `[业务]` / `[回写]` 标签（在附录 0.A-0.C 列出）：

- **镜像表（Mirror）**：来源于源系统的只读副本；写入只通过 connector pipeline；用户层与业务层**只读**；每张镜像表强制包含元数据列：
  ```
  source_system   VARCHAR(64)   NOT NULL,   -- 如 'his_dongruan_hospital_a' / 'lis_sysmex'
  source_id       VARCHAR(128)  NOT NULL,   -- 源系统主键（保留原始字符串）
  synced_at       TIMESTAMPTZ   NOT NULL,   -- 最近一次同步时间
  sync_version    VARCHAR(32),              -- 源系统版本号（用于断点续传 / 增量）
  sync_batch_id   BIGINT,                   -- 关联 connector_event_log 的批次 ID
  UNIQUE (source_system, source_id)         -- 防重复同步
  ```
- **业务表（Owned）**：我们自己产生数据，完整生命周期由本系统管理；无 `source_system` 列。
- **回写表（Writeback）**：业务表的子类，专门记录"我们 → 外部系统"的推送动作；强制 outbox 模式 + 失败重试 + 死信。

### 0.A 附录 · 镜像表清单（[镜像]）

| 表名 | 源系统类型 | 元数据列 | 写入路径 |
|---|---|---|---|
| cdr_patient | HIS | source_system / source_id / synced_at / sync_version / sync_batch_id | connector pipeline |
| cdr_encounter | HIS | 同上 | connector pipeline |
| cdr_condition | HIS / EMR | 同上 | connector pipeline |
| cdr_medication_request | HIS | 同上 | connector pipeline |
| cdr_observation | LIS / 体征系统 | 同上 | connector pipeline |
| cdr_diagnostic_report | LIS / PACS | 同上 | connector pipeline |
| cdr_microbiology | LIS（微生物子系统）| 同上 | connector pipeline |
| cdr_progress_note | EMR | 同上 | connector pipeline |
| cdr_surgery | HIS / 手麻系统 | 同上 | connector pipeline |
| cdr_intake_output | HIS / 护理系统 | 同上 | connector pipeline |
| cdr_allergy_intolerance | HIS / EMR | 同上 | connector pipeline |
| cdr_patient_ext | HIS（病案首页扩展）| 同上 | connector pipeline |
| cdr_bed_day_stat | HIS / 病案 | 同上 | connector pipeline |
| cdr_ward_status_daily | HIS | 同上 | connector pipeline |
| cdr_finance_drug_revenue | 财务系统 | 同上 | connector pipeline |
| cdr_finance_drug_ratio | 财务系统 | 同上 | connector pipeline |
| cdr_inventory_turnover | 药库系统 | 同上 | connector pipeline |
| cdr_compliance_event | 合规系统 | 同上 | connector pipeline |
| sys_security_event_mirror | 安防 / 院内 IDS | 同上 | connector pipeline |
| iam_user（source='his_sync' / 'ad_ldap' 子集）| HIS / AD-LDAP | source / source_system / source_id / synced_at / sync_version | connector pipeline（部分行）|
| iam_dept（source='his_sync' 子集）| HIS | 同上 | connector pipeline（部分行）|

### 0.B 附录 · 业务表清单（[业务]）

| 表名 | 业务域 |
|---|---|
| iam_role / iam_permission / iam_user_role / iam_role_permission | IAM |
| iam_user（source='manual' 子集）| IAM |
| iam_dept（source='manual' 子集）| IAM |
| iam_user_ext / iam_user_certificate / iam_user_token / iam_user_binding / iam_user_session / iam_user_login_history / iam_user_preference / iam_role_change_log / iam_dept_ext / iam_dept_stat | IAM |
| wb_todo_task / wb_execution_batch | 工作台 |
| prescription_review | 工作台（审方） |
| prescription_signoff **[v3 新表]** | 工作台（三方签字）|
| billing_charge **[v3 新表]** | 工作台 / 计费 |
| adr_report | 工作台 |
| discharge_education | 工作台 |
| monitoring_task | 工作台 |
| cohort / cohort_rule / cohort_rule_condition / cohort_snapshot | 群组 |
| agent / agent_version / agent_trigger_rule / agent_daily_stat / agent_skill_ref / agent_group / agent_group_edge | 智能体 |
| agent_execution / agent_execution_step | 智能体执行 |
| skill / skill_daily_stat / skill_execution_log | 技能 |
| prompt_template / prompt_template_version / prompt_test_case | Prompt |
| knowledge_base / knowledge_document / knowledge_search_log | 知识库 |
| rpt_report / rpt_audit_event | 报告 |
| msg_message / msg_message_resource / notification | 消息 |
| audit_log / domain_event | 审计 / 事件 |
| sys_config / sys_llm_endpoint / sys_sso_provider / sys_sms_template / sys_backup_history / sys_alert / sys_cluster_node / sys_license / sys_dict / sys_dict_entry / sys_unit_dictionary | 系统配置 |
| connector_source / connector_mapping / connector_mapping_field / connector_mapping_version / connector_import_task / connector_import_event / connector_event_log | 数据接入 |
| mv_cockpit_director / mv_cockpit_hospital / mv_cockpit_operations | 驾驶舱物化视图 |

### 0.C 附录 · 回写表清单（[回写]）

> [v3 修订] 所有回写表都遵循 outbox 模式：业务事务内同步写 `connector_push_log`，由独立 worker 异步消费。

| 表名 | 目标系统 | 触发源 |
|---|---|---|
| connector_push_log **[v3 新表]** | 通用 outbox | 所有业务表的"对外推送" |
| billing_charge **[v3 新表]** | HIS（收费医嘱接口）| prescription_signoff.status = 'signoff_complete' |
| progress_note_writeback **[v3 新表]** | HIS（病程记录接口）| prescription_signoff / pharmacy_round / consultation / discharge_education / adr_report |
| discharge_doc_writeback **[v3 新表]** | HIS（出院小结接口）| discharge_education.status = 'delivered' |
| adr_external_submission **[v3 新表]** | NMPA / 省药监 / 院内合规 | adr_report.status = 'approved' |

### 0.5 责任边界总表

| 数据动作 | 责任方 | 禁止行为 |
|---|---|---|
| 患者基本信息更新 | HIS（源） | 本系统**禁止**直接 UPDATE cdr_patient |
| 医嘱开立 | HIS（源） | 本系统**禁止**写 cdr_medication_request 的"开立动作"，只能写"审方决策" |
| 审方决策 | 本系统（业务）| HIS 禁止改写 prescription_review / prescription_signoff |
| 收费医嘱 | 本系统先生成 → 推 HIS 执行 | 本系统不持有"收费已生效"的最终凭证，需 HIS 回 ACK |
| 病程记录 | 本系统起草 → 推 HIS 归档 | 一旦推送成功，本系统的版本仅作"内部副本" |
| 用户 / 科室主数据 | HIS / AD-LDAP 同步 + 本地补充 | `editable_locally=false` 的字段禁止本地改 |

---

## 第 0.5 章 · 院内系统集成（HIS 对接）

> [v3 修订] HIS 对接是产品命根子。本章定义"通用矩阵 + 适配层"，不绑死具体厂商；具体厂商 adapter（东软 / 卫宁 / 嘉和 / 海泰 / 自研）实现 `IHisConnector` 接口（见 ADR D23）。

### 0.5.1 HIS 对接矩阵（通用，不绑死厂商）

| 业务场景 | 方向 | 协议候选 | 触发方式 | 实时性要求 | 备注 |
|---|---|---|---|---|---|
| 患者基本信息 | HIS → 我们 | HL7 v2 ADT / FHIR R4 Patient / 厂商 REST | 实时（事件订阅）+ 兜底批量 | < 5 分钟 | ADT^A01/A03/A08 |
| 入院 / 转科 / 出院事件 | HIS → 我们 | HL7 v2 ADT / 厂商 webhook | 实时事件订阅 | < 1 分钟 | A01/A02/A03 |
| 医嘱事件 | HIS → 我们 | HL7 v2 ORM / FHIR R4 MedicationRequest / 厂商 REST | 实时事件订阅 | **< 30 秒**（审方需要）| 必须实时，不允许批量 |
| 检验结果 | LIS → 我们 | HL7 v2 ORU / FHIR R4 DiagnosticReport | 实时 | < 5 分钟 | ORU^R01 |
| 检查 / 影像报告 | PACS → 我们 | HL7 v2 ORU / DICOM SR / 厂商 REST | 实时 / 拉取 | < 30 分钟 | 仅文本报告，不存影像 |
| 病程记录 | EMR → 我们 | FHIR R4 DocumentReference / 厂商 REST | 拉取（每小时）| 1 小时 | 用于辅助审方上下文 |
| 微生物 / 药敏 | LIS → 我们 | HL7 v2 ORU 子类型 / 厂商 REST | 实时 | < 30 分钟 | 用于抗菌药物审方 |
| **药师审方决策** | 我们 → HIS | 厂商 REST / WebService（药师审方接口）| 事件推送 | **< 5 秒** | 决策需快速到医生工作站 |
| **医生回复（接受/不接受）**| HIS → 我们 | HL7 v2 ORM 状态更新 / 厂商 callback | webhook | **< 30 秒** | 闭环关键 |
| **15 元加收医嘱** | 我们 → HIS | 厂商 REST（开医嘱接口）| 事件推送 | < 10 秒 | 计费触发 |
| **病程回写** | 我们 → HIS | 厂商 REST / FHIR R4 DocumentReference | 事件推送 | < 60 秒 | 收费依据 |
| ADR 上报（院内）| 我们 → HIS | 厂商 REST（不良事件接口）| 事件推送 | < 5 分钟 | 仅院内副本 |
| ADR 上报（NMPA）| 我们 → NMPA | NMPA WebService / 政府门户 API | 手动审核后批量推送 | T+1 | 脱敏数据 |
| ADR 上报（省药监）| 我们 → 省药监 | 省药监 WebService / API | 手动审核后批量推送 | T+1 | 各省接口异构 |
| 出院小结回写 | 我们 → HIS | 厂商 REST / FHIR R4 Composition | 事件推送 | < 60 秒 | 含出院教育内容 |
| 财务镜像 | 财务系统 → 我们 | 厂商 REST / DB 直连 | 定时拉取（每天）| 1 天 | 用于驾驶舱 |
| 用户同步 | HIS / AD → 我们 | LDAP query / 厂商 REST | 定时拉取（每天）+ 增量 webhook | 1 天 | 双源支持 |
| 科室字典 | HIS → 我们 | 厂商 REST | 定时拉取（每周）| 1 周 | 双源支持 |
| 床日 / 病区状态 | HIS → 我们 | 厂商 REST / DB 直连 | 定时拉取（每日 00:30）| 1 天 | 驾驶舱聚合 |
| SSO 单点登录 | 我们 → SSO | CAS / OAuth2 / OIDC / SAML | 用户登录时 | 实时 | 签字票据来源 |
| LDAP 鉴权 | 我们 → AD-LDAP | LDAP v3 | 用户登录时 | 实时 | 备用鉴权 |

### 0.5.2 connector_source 扩展（v3）

> [v3 修订] `connector_source` 在 v2 已有基础上扩展 `vendor_type` 与 `direction`：

```sql
ALTER TABLE connector_source
  ADD COLUMN vendor_type VARCHAR(16) NOT NULL DEFAULT 'his'
    CHECK (vendor_type IN (
      'his','lis','cis','pacs','finance',
      'nmpa','nhc','insurance',
      'ad_ldap','sso_cas','sso_oauth',
      'compliance','security'
    )),
  ADD COLUMN direction VARCHAR(16) NOT NULL DEFAULT 'pull'
    CHECK (direction IN ('pull','push','bidirectional')),
  ADD COLUMN adapter_class VARCHAR(128),    -- Java adapter 类全名（IHisConnector 等的实现）
  ADD COLUMN vendor_brand  VARCHAR(64),     -- 厂商品牌（'dongruan' / 'winning' / 'jiahe' / 'haitai' / 'in_house' / null）
  ADD COLUMN vendor_version VARCHAR(32);    -- 厂商版本号（用于 adapter 分支）
```

> 注意：v3 不绑死厂商，`vendor_brand` 仅作为 adapter 选择的提示；adapter 类全名通过 `adapter_class` 直接指定，运行期反射加载（信创编译期分流仍可覆盖）。

### 0.5.3 5 步流程的数据模型

#### 0.5.3.1 核心新表 · `prescription_signoff`（三方签字，PK 与 prescription_review 1:1）

```sql
CREATE TABLE prescription_signoff (
  id                       BIGSERIAL PRIMARY KEY,
  prescription_review_id   BIGINT NOT NULL REFERENCES prescription_review(id),

  -- ========== AI 阶段 ==========
  ai_flagged_at            TIMESTAMPTZ,
  ai_agent_id              BIGINT REFERENCES agent(id),
  ai_agent_version         VARCHAR(32),
  ai_finding_json          JSONB,                       -- AI 审方原始结论（标红 / 标黄 / 通过 + 风险点）
  ai_prompt_version        VARCHAR(32),                 -- 引用 prompt_template_version
  ai_sign_hash             VARCHAR(64),                 -- SHA-256(agent_id + version + prompt_version + finding_canonical + iso_ts)

  -- ========== 药师阶段 ==========
  pharmacist_decided_at        TIMESTAMPTZ,
  pharmacist_id                BIGINT REFERENCES iam_user(id),
  pharmacist_decision          VARCHAR(16) CHECK (pharmacist_decision IN ('accept','amend','reject')),
  pharmacist_comment           TEXT,
  pharmacist_sso_ticket_encrypted  BYTEA,               -- SSO 票据原文 AES-256-GCM 加密；30 天后清除（仅留 hash）
  pharmacist_sso_provider_code     VARCHAR(32),         -- 'cas' / 'oauth2' / 'oidc' / 'ad_ldap'
  pharmacist_sign_hash             VARCHAR(64),         -- SHA-256(sso_ticket + decision + comment + iso_ts)
  pharmacist_ticket_purged_at      TIMESTAMPTZ,         -- 票据明文清除时间（>30d 后由 cron 触发）

  -- ========== 医生阶段 ==========
  physician_replied_at         TIMESTAMPTZ,
  physician_id                 BIGINT REFERENCES iam_user(id),
  physician_response           VARCHAR(16) CHECK (physician_response IN ('accept','disagree')),
  physician_reason             TEXT,                    -- 不接受时必填，业务层强制
  physician_sso_ticket_encrypted   BYTEA,
  physician_sso_provider_code      VARCHAR(32),
  physician_sign_hash              VARCHAR(64),
  physician_ticket_purged_at       TIMESTAMPTZ,

  -- ========== 状态机 ==========
  status                       VARCHAR(32) NOT NULL DEFAULT 'ai_flagged'
    CHECK (status IN (
      'ai_flagged',
      'pharmacist_decided',
      'physician_replied',
      'signoff_complete',
      'billing_charged',
      'writeback_done',
      'closed_no_charge'        -- 任一方未签字 / 超时 / 主动放弃
    )),
  status_updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closed_reason                VARCHAR(64),             -- 当 status='closed_no_charge' 必填

  -- ========== 关联收费 / 回写 ==========
  billing_charge_id            BIGINT,                  -- FK billing_charge
  writeback_progress_note_id   BIGINT,                  -- FK progress_note_writeback

  -- ========== 通用列 ==========
  tenant_id                    BIGINT NOT NULL DEFAULT 1,
  created_at                   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by                   BIGINT,
  updated_at                   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by                   BIGINT,
  deleted_at                   TIMESTAMPTZ,
  version                      INTEGER NOT NULL DEFAULT 0,

  UNIQUE (prescription_review_id)
);

CREATE INDEX idx_signoff_status                 ON prescription_signoff(status, status_updated_at);
CREATE INDEX idx_signoff_pharmacist             ON prescription_signoff(pharmacist_id, pharmacist_decided_at);
CREATE INDEX idx_signoff_physician              ON prescription_signoff(physician_id, physician_replied_at);
CREATE INDEX idx_signoff_review                 ON prescription_signoff(prescription_review_id);
```

**状态机迁移规则**：
```
ai_flagged ──药师决策──▶ pharmacist_decided
                              │
                              ├─decision='reject'─▶ closed_no_charge
                              │   （驳回不发起医生回复，不触发收费）
                              │
                              ├─decision='accept' / 'amend'─▶ pharmacist_decided
                                                                │
                                                                ▼
pharmacist_decided ──医生回复──▶ physician_replied
                                       │
                                       ├─response='accept'─▶ signoff_complete
                                       │   └─触发 billing + writeback
                                       │
                                       └─response='disagree'─▶ closed_no_charge
                                                                 （医生不接受，不触发收费）

signoff_complete ──billing 写入并 ACK──▶ billing_charged
billing_charged ──writeback ACK──▶ writeback_done
```

**业务约束**：
- `closed_no_charge` 是终态，触发后**禁止**写 billing_charge；
- 仅当 `status='writeback_done'` 时，evidence_bundle 才允许归档（5 年）；
- 同一 `prescription_review_id` 只能有一行 `prescription_signoff`（1:1）。

#### 0.5.3.2 核心新表 · `billing_charge`（15 元加收）

```sql
CREATE TABLE billing_charge (
  id                   BIGSERIAL PRIMARY KEY,
  encounter_id         BIGINT NOT NULL REFERENCES cdr_encounter(id),
  patient_id           BIGINT NOT NULL REFERENCES cdr_patient(id),
  charge_date          DATE   NOT NULL,                  -- 哪一天的床日费
  charge_type          VARCHAR(32) NOT NULL DEFAULT 'pharmacy_service_15'
    CHECK (charge_type IN ('pharmacy_service_15')),       -- 首版只 15 元；扩展待 ADR
  amount_cents         BIGINT NOT NULL DEFAULT 1500,      -- 15 元 = 1500 分

  -- 三方签字证据 (来自 prescription_signoff)
  signoff_id           BIGINT NOT NULL REFERENCES prescription_signoff(id),

  -- 计费规则限制（医保：30 天 ≤ 90 元 / 长住院 30 天累计后 ≤ 150 元）
  monthly_accumulated_amount_cents  BIGINT NOT NULL,      -- 含当笔在内的"近 30 天"累计
  total_accumulated_amount_cents    BIGINT NOT NULL,      -- 含当笔在内的"本次住院"累计
  rule_check_status    VARCHAR(16) NOT NULL
    CHECK (rule_check_status IN ('within_cap','exceeded','waived')),
  rule_check_detail    JSONB,                             -- 规则判定明细（用了哪条规则）

  -- HIS 回写
  his_charge_no        VARCHAR(64),                       -- HIS 返回的收费单号
  his_writeback_at     TIMESTAMPTZ,
  his_writeback_status VARCHAR(16) NOT NULL DEFAULT 'pending'
    CHECK (his_writeback_status IN ('pending','sent','acked','failed','dead')),
  his_writeback_error  TEXT,
  retry_count          INTEGER NOT NULL DEFAULT 0,
  push_log_id          BIGINT,                            -- FK connector_push_log

  -- 医保抽查证据
  evidence_bundle_uri  VARCHAR(512),                      -- 取证包文件位置（MinIO / OSS）
  evidence_archived_at TIMESTAMPTZ,
  evidence_retention_until DATE,                          -- 至少 5 年（医保规定）

  -- 通用列
  tenant_id            BIGINT NOT NULL DEFAULT 1,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by           BIGINT,
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by           BIGINT,
  deleted_at           TIMESTAMPTZ,
  version              INTEGER NOT NULL DEFAULT 0,

  UNIQUE (encounter_id, charge_date, charge_type)         -- 一床一日一笔（DB 级幂等）
);

CREATE INDEX idx_billing_patient_date    ON billing_charge(patient_id, charge_date);
CREATE INDEX idx_billing_encounter_date  ON billing_charge(encounter_id, charge_date);
CREATE INDEX idx_billing_writeback       ON billing_charge(his_writeback_status, his_writeback_at);
CREATE INDEX idx_billing_signoff         ON billing_charge(signoff_id);
```

**累计规则判定（业务层 + DB 触发器双校验）**：
```
1. 近 30 天累计 = SUM(amount_cents) WHERE patient_id=? AND charge_date BETWEEN charge_date-29 AND charge_date
2. 本次住院累计 = SUM(amount_cents) WHERE encounter_id=? AND deleted_at IS NULL
3. IF 近 30 天累计 + 当笔 ≤ 9000 (分) → within_cap
   ELIF 本次住院 ≥ 30 天 AND 本次住院累计 + 当笔 ≤ 15000 → within_cap
   ELSE → exceeded（不插入 billing_charge，写 sys_alert）
```

#### 0.5.3.3 核心新表 · `progress_note_writeback`（病程回写）

```sql
CREATE TABLE progress_note_writeback (
  id                   BIGSERIAL PRIMARY KEY,
  encounter_id         BIGINT NOT NULL REFERENCES cdr_encounter(id),
  patient_id           BIGINT NOT NULL REFERENCES cdr_patient(id),
  source_type          VARCHAR(32) NOT NULL
    CHECK (source_type IN (
      'prescription_review','pharmacy_round','consultation',
      'discharge_education','adr_report','medication_reconciliation',
      'tdm_consult','antibiotic_review','manual_pharmacist_note'
    )),
  source_id            BIGINT NOT NULL,                   -- 对应业务 ID（prescription_review.id 等）

  note_title           VARCHAR(128) NOT NULL,
  note_content         TEXT NOT NULL,
  note_template_code   VARCHAR(64),                       -- 引用 sys_config 模板库（首版 5-10 个内置）
  note_render_vars     JSONB,                             -- 模板渲染变量快照

  -- 签字（药师签字，单方签即可回写；医生侧由 HIS 自身管理）
  signed_by_pharmacist BIGINT REFERENCES iam_user(id),
  signed_at            TIMESTAMPTZ,
  sign_hash            VARCHAR(64),
  sso_provider_code    VARCHAR(32),

  -- HIS 回写
  his_doc_id           VARCHAR(64),                       -- HIS 返回的病程记录 ID
  his_doc_url          VARCHAR(512),                      -- HIS 文档可访问 URL（可选）
  his_writeback_at     TIMESTAMPTZ,
  his_writeback_status VARCHAR(16) NOT NULL DEFAULT 'pending'
    CHECK (his_writeback_status IN ('pending','sent','acked','failed','dead')),
  his_writeback_error  TEXT,
  retry_count          INTEGER NOT NULL DEFAULT 0,
  push_log_id          BIGINT,                            -- FK connector_push_log

  tenant_id            BIGINT NOT NULL DEFAULT 1,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by           BIGINT,
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by           BIGINT,
  deleted_at           TIMESTAMPTZ,
  version              INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX idx_pnw_encounter_source  ON progress_note_writeback(encounter_id, source_type);
CREATE INDEX idx_pnw_writeback_status  ON progress_note_writeback(his_writeback_status, his_writeback_at);
CREATE INDEX idx_pnw_source            ON progress_note_writeback(source_type, source_id);
```

#### 0.5.3.4 核心新表 · `discharge_doc_writeback`（出院小结回写）

```sql
CREATE TABLE discharge_doc_writeback (
  id                   BIGSERIAL PRIMARY KEY,
  encounter_id         BIGINT NOT NULL REFERENCES cdr_encounter(id),
  patient_id           BIGINT NOT NULL REFERENCES cdr_patient(id),
  discharge_education_id BIGINT NOT NULL REFERENCES discharge_education(id),

  doc_title            VARCHAR(128) NOT NULL,
  doc_section          VARCHAR(64) NOT NULL DEFAULT 'pharmacy_education'
    CHECK (doc_section IN ('pharmacy_education','medication_review','tdm_summary','antibiotic_summary')),
  doc_content          TEXT NOT NULL,
  doc_template_code    VARCHAR(64),
  doc_render_vars      JSONB,

  signed_by_pharmacist BIGINT REFERENCES iam_user(id),
  signed_at            TIMESTAMPTZ,
  sign_hash            VARCHAR(64),

  his_doc_id           VARCHAR(64),
  his_writeback_at     TIMESTAMPTZ,
  his_writeback_status VARCHAR(16) NOT NULL DEFAULT 'pending'
    CHECK (his_writeback_status IN ('pending','sent','acked','failed','dead')),
  his_writeback_error  TEXT,
  retry_count          INTEGER NOT NULL DEFAULT 0,
  push_log_id          BIGINT,

  tenant_id            BIGINT NOT NULL DEFAULT 1,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by           BIGINT,
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by           BIGINT,
  deleted_at           TIMESTAMPTZ,
  version              INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX idx_ddw_encounter         ON discharge_doc_writeback(encounter_id);
CREATE INDEX idx_ddw_writeback_status  ON discharge_doc_writeback(his_writeback_status, his_writeback_at);
```

#### 0.5.3.5 核心新表 · `connector_push_log`（outbox + 死信，统一外部推送日志）

```sql
CREATE TABLE connector_push_log (
  id                   BIGSERIAL PRIMARY KEY,
  connector_id         BIGINT NOT NULL REFERENCES connector_source(id),
  resource_type        VARCHAR(64) NOT NULL
    CHECK (resource_type IN (
      'medication_order_review',          -- 药师审方决策推送给 HIS
      'physician_callback_query',         -- 主动查询医生回复（兜底）
      'billing_charge',                   -- 15 元加收医嘱
      'progress_note',                    -- 病程回写
      'discharge_doc',                    -- 出院小结回写
      'adr_report_internal',              -- ADR 院内副本
      'adr_report_nmpa',                  -- ADR 国家上报
      'adr_report_prov',                  -- ADR 省药监上报
      'discharge_summary',                -- 出院小结
      'user_sync_ack',                    -- 用户同步反向确认
      'generic'
    )),
  resource_id          BIGINT NOT NULL,                   -- 对应业务行 ID

  endpoint_path        VARCHAR(512) NOT NULL,             -- 目标系统 endpoint（含 path）
  http_method          VARCHAR(8)   NOT NULL DEFAULT 'POST',
  request_headers      JSONB,                             -- 已脱敏（去除 Authorization 等）
  request_payload      JSONB NOT NULL,
  request_payload_hash VARCHAR(64),                       -- 去重 / 幂等
  request_sent_at      TIMESTAMPTZ,

  response_status      INTEGER,
  response_body        TEXT,
  response_received_at TIMESTAMPTZ,

  status               VARCHAR(16) NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued','sending','sent','acked','retrying','failed','dead')),
  retry_count          INTEGER NOT NULL DEFAULT 0,
  next_retry_at        TIMESTAMPTZ,
  last_error           TEXT,
  manually_resolved_at TIMESTAMPTZ,                       -- 人工标记"已处理"
  manually_resolved_by BIGINT,
  manually_resolved_note TEXT,

  tenant_id            BIGINT NOT NULL DEFAULT 1,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_push_log_status_next  ON connector_push_log(status, next_retry_at) WHERE status IN ('queued','retrying');
CREATE INDEX idx_push_log_resource     ON connector_push_log(resource_type, resource_id);
CREATE INDEX idx_push_log_connector    ON connector_push_log(connector_id, status);
CREATE INDEX idx_push_log_dead         ON connector_push_log(status, created_at) WHERE status = 'dead';
```

**重试退避策略**：1min → 5min → 30min → 2h → 12h；5 次失败进入 `dead`，触发 `sys_alert` + 邮件 + 工单。

#### 0.5.3.6 核心新表 · `adr_external_submission`（ADR 国家 / 省级上报）

```sql
CREATE TABLE adr_external_submission (
  id                   BIGSERIAL PRIMARY KEY,
  adr_report_id        BIGINT NOT NULL REFERENCES adr_report(id),
  target_system        VARCHAR(32) NOT NULL
    CHECK (target_system IN ('nmpa_national','prov_drug_admin','hospital_internal')),
  target_endpoint      VARCHAR(512),                      -- 目标 API URL
  target_credential_ref VARCHAR(64),                      -- 引用 sys_config 加密项

  submission_payload   JSONB NOT NULL,                    -- 脱敏后的 ADR 数据
  submission_payload_hash VARCHAR(64),
  submission_at        TIMESTAMPTZ,
  submitted_by         BIGINT REFERENCES iam_user(id),
  submit_sign_hash     VARCHAR(64),                       -- 提交人签字哈希

  external_ref_no      VARCHAR(64),                       -- NMPA / 省药监返回的受理号
  ack_status           VARCHAR(16) NOT NULL DEFAULT 'pending'
    CHECK (ack_status IN ('pending','submitted','reviewing','accepted','rejected','withdrawn')),
  ack_at               TIMESTAMPTZ,
  ack_message          TEXT,
  ack_payload          JSONB,                             -- 完整 ACK 原文

  push_log_id          BIGINT,                            -- FK connector_push_log

  tenant_id            BIGINT NOT NULL DEFAULT 1,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by           BIGINT,
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by           BIGINT,
  deleted_at           TIMESTAMPTZ,
  version              INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX idx_adr_sub_report  ON adr_external_submission(adr_report_id);
CREATE INDEX idx_adr_sub_target  ON adr_external_submission(target_system, ack_status);
```

**脱敏规则（NMPA 上报）**：去除 `patient.name / phone / id_card / address`；保留 `gender / age_group ('0-17'/'18-44'/'45-64'/'65+') / weight_kg / drug_info / reaction_info / outcome`。脱敏由 `AdrPayloadSanitizer` 服务执行，写入 `submission_payload`。

### 0.5.4 用户 / 科室双源管理

> [v3 修订] HIS / AD-LDAP 同步 + 本地维护并行，按"行" / "字段"双粒度区分所有权。

#### 0.5.4.1 `iam_user` 扩展字段（v3）

```sql
ALTER TABLE iam_user
  ADD COLUMN source VARCHAR(16) NOT NULL DEFAULT 'manual'
    CHECK (source IN ('his_sync','manual','ad_ldap')),
  ADD COLUMN source_system VARCHAR(64),                   -- 如 'his_dongruan_hospital_a' / 'ad_xy' / NULL
  ADD COLUMN source_id     VARCHAR(128),                  -- 在源系统里的 ID
  ADD COLUMN synced_at     TIMESTAMPTZ,
  ADD COLUMN sync_version  VARCHAR(32),
  ADD COLUMN sync_batch_id BIGINT,
  ADD COLUMN editable_locally BOOLEAN NOT NULL DEFAULT TRUE,
  ADD CONSTRAINT uk_iam_user_source UNIQUE (source_system, source_id);

-- 不可本地编辑的字段（HIS 同步覆盖）：name / gender / employee_no / dept_id / title
-- 可本地编辑的字段（无论 source）：mfa_enabled / preferences_json / mobile_extension / bindings
```

#### 0.5.4.2 `iam_dept` 扩展字段（v3）

```sql
ALTER TABLE iam_dept
  ADD COLUMN source VARCHAR(16) NOT NULL DEFAULT 'manual'
    CHECK (source IN ('his_sync','manual')),
  ADD COLUMN source_system VARCHAR(64),
  ADD COLUMN source_id     VARCHAR(128),
  ADD COLUMN synced_at     TIMESTAMPTZ,
  ADD COLUMN sync_version  VARCHAR(32),
  ADD COLUMN sync_batch_id BIGINT,
  ADD CONSTRAINT uk_iam_dept_source UNIQUE (source_system, source_id);
```

#### 0.5.4.3 同步策略

- **HIS / AD 同步**：定时全量（每天 02:00）+ 增量 webhook；`source` 行的"HIS 字段"由同步任务覆盖，"本地字段"保留。
- **冲突处理**：`source='his_sync'` 行如本地编辑了不可编辑字段 → 写 audit + 拒绝。
- **删除策略**：HIS 删除某用户时**不**物理删 `iam_user`，置 `deleted_at` 并清除会话；HR 复用同 employee_no 时 reactivate。
- **手动创建**：`source='manual'`，`source_system=NULL`，`editable_locally=TRUE`，全字段可编辑。

### 0.5.5 医保抽查证据包

> [v3 修订] 每个 `signoff_complete` 的处方都自动归档一份"证据包"，保留 5 年（医保规定）。

#### 0.5.5.1 endpoint

```
GET /prescriptions/{id}/_evidence-bundle?format=json|zip
```

- `format=json`：返回 JSON envelope，含所有引用文件的下载 URL（带签名 token）；
- `format=zip`：返回打包后的 zip 文件流。

#### 0.5.5.2 证据包内容（JSON envelope）

```json
{
  "asOf": "2026-05-20T15:30:00+08:00",
  "encounterId": 12345,
  "patientId": 6789,
  "chargeDate": "2026-05-20",
  "evidenceVersion": "v3.0",

  "ai": {
    "agentId": 42, "agentVersion": "1.2.3",
    "promptVersion": "antimicrobial-v5",
    "flaggedAt": "2026-05-20T08:01:23+08:00",
    "findingJson": { "/* AI 审方原始结论 */": null },
    "signHash": "sha256:..."
  },

  "pharmacist": {
    "userId": 11, "name": "张药师",
    "decidedAt": "2026-05-20T08:04:11+08:00",
    "decision": "amend",
    "comment": "建议改为头孢曲松 2g qd",
    "ssoProviderCode": "cas",
    "signHash": "sha256:...",
    "ticketPurgedAt": "2026-06-19T00:00:00+08:00"
  },

  "physician": {
    "userId": 22, "name": "李医生",
    "repliedAt": "2026-05-20T08:05:42+08:00",
    "response": "accept",
    "reason": null,
    "ssoProviderCode": "cas",
    "signHash": "sha256:..."
  },

  "progressNote": {
    "id": 5001,
    "noteTitle": "临床药师审方建议",
    "hisDocId": "HIS-PN-2026052012345",
    "writebackAt": "2026-05-20T08:06:10+08:00"
  },

  "billing": {
    "id": 9001,
    "chargeDate": "2026-05-20",
    "amountCents": 1500,
    "hisChargeNo": "HIS-CHG-2026052099001",
    "writebackAt": "2026-05-20T08:06:30+08:00",
    "ruleCheckStatus": "within_cap"
  },

  "auditTrail": [
    { "ts": "2026-05-20T08:01:23+08:00", "action": "ai_flagged",        "actor": "agent:42" },
    { "ts": "2026-05-20T08:04:11+08:00", "action": "pharmacist_decided", "actor": "user:11" },
    { "ts": "2026-05-20T08:05:42+08:00", "action": "physician_replied",  "actor": "user:22" },
    { "ts": "2026-05-20T08:06:10+08:00", "action": "writeback_pn",       "actor": "system" },
    { "ts": "2026-05-20T08:06:30+08:00", "action": "writeback_billing",  "actor": "system" }
  ],

  "evidenceBundleUri": "minio://evidence/2026/05/20/12345-9001.zip",
  "retentionUntil": "2031-05-20"
}
```

#### 0.5.5.3 取证一致性校验

```
GET /prescriptions/{id}/_evidence-bundle/_verify
```
- 重新计算各 `sign_hash`（用 DB 中 payload + 当时 ts）→ 与存储的 hash 比对；
- 调用 SSO server 查询票据当时是否有效（仅在 30 天内可查；超过 30 天读 `pharmacist_ticket_purged_at` / `physician_ticket_purged_at` 与 hash 一致性即可）；
- 返回 `{ verified: true/false, mismatches: [...] }`。

### 0.5.6 SSO 票据 + 时间戳哈希签字方案

> [v3 修订] 不采购 CA / 数字证书，采用"院内 SSO 票据 + SHA-256 时间戳哈希"作为合规签字凭证。

#### 0.5.6.1 签字流程

```
[Step A] 用户登录 → SSO（CAS / OAuth2 / OIDC / AD-LDAP）颁发 token
[Step B] 用户在前端发起决策动作（如药师"采纳"）
[Step C] 前端调用 API：POST /prescriptions/{id}/review-decisions
         Header:  X-Sso-Provider: cas
         Header:  X-Sso-Ticket: <SSO token>
         Body:    { decision: "amend", comment: "..." }

[Step D] 后端 SignoffService:
  1. 调用 SSO server 验证 token 有效（CAS validate / OAuth2 introspect / OIDC userinfo）
  2. 取 token claims 中的 user_id，与登录态 user_id 比对
  3. canonical_payload = canonicalize_json(body) + ":" + iso_timestamp
  4. sign_hash = SHA-256(token + canonical_payload + iso_timestamp)
  5. 加密 token 原文（AES-256-GCM，密钥来自 sys_config 加密项），存 `*_sso_ticket_encrypted`
  6. 写 prescription_signoff 对应字段（含 sign_hash）
  7. 异步：调度 connector_push_log 推送决策到 HIS
```

#### 0.5.6.2 票据生命周期

- 加密的 SSO 票据原文保留 **30 天**（覆盖大多数医保实时抽查窗口）；
- 30 天后由 cron 任务：`UPDATE *_sso_ticket_encrypted = NULL, *_ticket_purged_at = NOW()`；
- `sign_hash` **永久**保留；
- 取证时若需"票据当时是否有效"，30 天内可重新调用 SSO server 验证；30 天后仅靠 hash 一致性 + audit_log 时间链。

#### 0.5.6.3 多 SSO 提供方支持

- `sys_sso_provider` 表（v2 已有）扩展 `provider_code` 字段，与签字 header `X-Sso-Provider` 对齐；
- 至少支持：`cas / oauth2 / oidc / ad_ldap / saml`；
- 每个 provider 实现 `ISsoConnector.validateTicket(ticket): UserClaims`；
- 院内同时启用多个 SSO 时，按 `provider_code` 路由到不同 adapter。

### 0.5.7 HIS 回写状态机 + 失败兜底

> [v3 修订] 所有"我们 → HIS / NMPA / 省药监"的写动作必须走 outbox + 重试 + 死信。

#### 0.5.7.1 Outbox 写入流程

```sql
BEGIN;
  INSERT INTO billing_charge (...) VALUES (...);            -- 业务行
  INSERT INTO connector_push_log (
    connector_id, resource_type, resource_id,
    endpoint_path, http_method, request_payload, status
  ) VALUES (
    :his_connector_id, 'billing_charge', :billing_id,
    :endpoint, 'POST', :payload, 'queued'
  );
  -- 关联回业务行
  UPDATE billing_charge SET push_log_id = currval('connector_push_log_id_seq')
    WHERE id = :billing_id;
COMMIT;
```

#### 0.5.7.2 Worker 消费

- 独立线程池 `PushLogWorker`，每 5s 扫一次 `status IN ('queued','retrying') AND next_retry_at <= NOW()`；
- 单次最多领 100 条；
- 调用对应 adapter（`IHisConnector` / `INmpaConnector` / `IProvDrugAdminConnector`）；
- 成功 → `status='sent'`，等待异步 ACK（webhook 或主动查询）→ `status='acked'`；
- 失败 → `status='retrying'`，按退避策略 `next_retry_at = NOW() + INTERVAL`；
- 5 次失败 → `status='dead'` + 写 `sys_alert` + 触发邮件 / 短信 / 钉钉告警。

#### 0.5.7.3 死信处理 endpoint

```
GET    /admin/push-log/dead                                列表
POST   /admin/push-log/{id}/retry                          手动重试（重置 retry_count=0, status='queued'）
POST   /admin/push-log/{id}/mark-resolved                  人工标记已处理（不再推送，仅记录）
GET    /admin/push-log/{id}                                详情
```

#### 0.5.7.4 ACK 通道

- **同步 ACK**：HTTP 200 + body 中含 `external_ref_no` → 直接 `status='acked'`；
- **异步 ACK（webhook）**：HIS 回调 `POST /webhooks/his-ack?push_log_id=...&status=acked|failed` → 验证 HMAC 签名 → 更新；
- **轮询 ACK**：对不支持 webhook 的 HIS，独立 worker 每 30s 调用厂商的"查询接口"主动拉取状态。

### 0.5.8 双向 HIS 互动：审方决策回写 + 医生回复同步

> [v3 修订] 审方阶段的 HIS 双向交互专项。

#### 0.5.8.1 我们 → HIS：药师决策推送

- 触发：`prescription_signoff.pharmacist_decided_at` 写入即推送（事务后异步）；
- payload schema：
  ```json
  {
    "prescriptionReviewId": 12345,
    "encounterRef": { "sourceSystem": "his_xxx", "sourceId": "OE-2026052099001" },
    "medicationRequestRef": { "sourceSystem": "his_xxx", "sourceId": "OR-2026052099001" },
    "decision": "amend",
    "comment": "建议改为头孢曲松 2g qd",
    "amendedRecipe": [ { "drugCode": "...", "dose": "2g", "freq": "qd", "route": "iv" } ],
    "pharmacist": { "userId": 11, "name": "张药师", "employeeNo": "P00011" },
    "signHash": "sha256:...",
    "decidedAt": "2026-05-20T08:04:11+08:00",
    "callbackUrl": "https://our-system/webhooks/his-physician-callback?signoffId=...&token=..."
  }
  ```
- 占位 endpoint（具体厂商时替换）：`POST {hisBaseUrl}/api/pharmacy/review-decisions`；
- 成功响应：`{ "hisReviewId": "...", "status": "queued_for_physician" }`。

#### 0.5.8.2 HIS → 我们：医生回复回调

- HIS 在医生工作站收到药师建议后弹窗，医生处理完毕（接受 / 不接受 + 理由）后调用 callback：
- 占位 endpoint：`POST /webhooks/his-physician-callback`
- payload schema：
  ```json
  {
    "signoffId": 9001,
    "callbackToken": "<HMAC>",
    "physician": { "userId": 22, "name": "李医生", "employeeNo": "D00022", "ssoTicket": "..." },
    "response": "accept",          // accept | disagree
    "reason": null,
    "amendedOrderRef": { "sourceSystem": "his_xxx", "sourceId": "OR-NEW-..." },  // 接受时返回新医嘱号
    "repliedAt": "2026-05-20T08:05:42+08:00"
  }
  ```
- 处理：验证 callbackToken（HMAC 与 push payload 中签发的一致）→ 验证 ssoTicket → 写 `prescription_signoff.physician_*` → 推进状态机。

#### 0.5.8.3 兜底：医生未回复主动查询

- `prescription_signoff.status='pharmacist_decided'` 超过 SLA（默认 2 小时，可在 sys_config 配）→ 入 `connector_push_log` 类型 `physician_callback_query` → 主动调用 HIS 查询接口。

---

## 第 1 章 · 总则

### 1.1 命名约定

| 层 | 规则 | 示例 |
|---|---|---|
| DB 表名 | `{module}_{entity}` 蛇形小写，模块前缀必备 | `iam_user`、`cdr_patient`、`agent_execution` |
| DB 列名 | `snake_case`，不缩写 | `display_name`、`admitted_at` |
| DB 时间字段 | `_at` 后缀，`TIMESTAMPTZ`，UTC 存储；DATE 用 `_date` | `created_at`、`birth_date` |
| DB 枚举 | `VARCHAR(16/32)` + CHECK 约束（**不用 PG enum 类型**） | `status VARCHAR(16) CHECK (status IN ('active','disabled'))` |
| DB 半结构化 | `_json` 后缀，类型 `JSONB` | `mapping_json`、`extension_json` |
| DB 数组 | `_codes` / 复数名，类型 `TEXT[]` 或 `BIGINT[]` | `stages TEXT[]`、`applicable_depts BIGINT[]` |
| DB 向量 | `_vec` 后缀，`vector(1024)` | `content_vec` |
| DB 索引 | `idx_{table}_{cols}` / 唯一 `uk_{table}_{cols}` | `idx_cdr_patient_dept` |
| REST DTO 字段 | `camelCase`，**与前端 TS 字段名严格一致**（避免前端做转换） | `displayName`、`admittedAt` |
| Java 类 | `Entity` 后缀 → MyBatis-Plus 实体；`DTO` 后缀 → REST IO；`VO` 后缀 → 前端展示 | `IamUserEntity`、`IamUserDTO`、`IamUserListVO` |
| Java 包 | `cn.chocwell.inpatient.{module}.{controller|service|mapper|entity|dto}` | `cn.chocwell.inpatient.cdr.controller.PatientController` |
| 时间 wire format | **ISO 8601 + 时区**（前端 / API 一律 `YYYY-MM-DDTHH:mm:ss+08:00`） | `2026-05-20T15:30:00+08:00` |
| 价格 / 金额 | **整数，单位"分"**；如必须保留小数点（药品规格、剂量）才用 `DECIMAL(p,s)` | `saved_cost_fen BIGINT` |
| 枚举字面量 | `lowercase_underscore` 字符串 | `'pending'`、`'amendment_requested'` |
| 布尔字段 | 前缀 `is_` / `has_` / `enabled` | `is_subscribed`、`mfa_enabled` |
| 软删除 | `deleted_at TIMESTAMPTZ`（NULL = 未删） | — |

### 1.2 类型映射规范（TS ↔ PostgreSQL ↔ Java）

| TS 类型 | PG 类型 | Java 类型 | 说明 |
|---|---|---|---|
| `string` | `VARCHAR(N)` / `TEXT` | `String` | 短字段用 VARCHAR + 长度上限（用户名 64、姓名 64、邮箱 128、URL 1024）；正文用 TEXT |
| `string`（ISO 时间） | `TIMESTAMPTZ` | `OffsetDateTime` / `Instant` | 序列化为 ISO 8601 |
| `string`（仅日期） | `DATE` | `LocalDate` | 出生日期等 |
| `number`（整数 < 2^31） | `INTEGER` | `Integer` | 计数、版本号 |
| `number`（整数 ≥ 2^31 / id） | `BIGINT` | `Long` | 雪花 ID、行数 |
| `number`（小数固定） | `DECIMAL(p,s)` | `BigDecimal` | 剂量 `(10,3)`、体重 `(5,2)`、置信度 `(3,2)` |
| `number`（小数浮动） | `DOUBLE PRECISION` | `Double` | 概率、率（少数场景） |
| `boolean` | `BOOLEAN` | `Boolean` | — |
| `string[]` | `TEXT[]` 或 `JSONB` | `List<String>` | 标签、阶段、依赖 codes 用 `TEXT[]`；复杂数组 JSONB |
| `number[]` | `BIGINT[]` / `INTEGER[]` | `List<Long>` / `List<Integer>` | 主键集合用 BIGINT[] |
| `'a' \| 'b'` 联合 | `VARCHAR(N)` + CHECK | `enum` / `String` | 优先字符串 + 后端校验 |
| nested `{...}`（小） | `JSONB` 单列 | 内嵌 DTO / `Map<String,Object>` | 1-N 字段、不需要单独检索 |
| nested `{...}[]`（列表） | 子表（一对多） | `List<XxxDTO>` | 需要按时间 / 类型筛选时建子表 |
| 复杂动态结构 | `JSONB`（`_json` 列） | `JsonNode` / `Map<String,Object>` | LLM 输出、Mapping 配置等 |

### 1.3 通用列约定

所有业务表（除事件 / 审计 / raw_event 分区表）一律包含：

```sql
id          BIGINT      PRIMARY KEY,           -- 雪花 ID（业务表用，分区表用 BIGINT NOT NULL）
tenant_id   BIGINT      NOT NULL DEFAULT 1,    -- 私有化恒为 1，预留多组织
created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
created_by  BIGINT,                            -- iam_user.id
updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
updated_by  BIGINT,
deleted_at  TIMESTAMPTZ,                       -- 软删
version     INTEGER     NOT NULL DEFAULT 0     -- 乐观锁
```

> 字典 / 权限 / 字段映射等"配置型"表可省略 `version`；高频写入的 `*_log` / `*_event` 表用分区，不使用通用列。

### 1.4 分页 / 排序 / 筛选

**查询参数**（GET）：

| 参数 | 类型 | 默认 | 说明 |
|---|---|---|---|
| `page` | int | 1 | 从 1 开始 |
| `size` | int | 20 | 最大 200 |
| `sort` | string | — | `field,asc` / `field,desc`，多字段逗号分隔 |
| `q` | string | — | 通用模糊搜索（每个列表自定义匹配列） |
| 其他业务过滤 | — | — | 按 endpoint 自定义（如 `status`、`deptId`） |

**复杂查询**用 `POST /xxx/_search`，请求体见各域。

**分页响应包装**（统一）：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "items": [ /* T[] */ ],
    "total": 1234,
    "page": 1,
    "size": 20,
    "totalPages": 62
  },
  "traceId": "abc123..."
}
```

### 1.5 统一响应格式

**成功**：

```json
{ "code": 0, "message": "ok", "data": { ... }, "traceId": "..." }
```

**业务错误**（HTTP 200 + 非零 code）：

```json
{ "code": 70101, "message": "审方单状态不允许此操作", "data": null, "traceId": "..." }
```

**错误码分段**：

| 段 | 含义 |
|---|---|
| `0` | OK |
| `10000–19999` | 通用（参数、鉴权、权限、限流） |
| `20000–29999` | IAM |
| `30000–39999` | Connector / Mapping |
| `40000–49999` | CDR |
| `50000–59999` | Cohort |
| `60000–69999` | Agent / Skill / Prompt |
| `70000–79999` | Workbench（审方 / 监护 / ADR / 教育 / 报告） |
| `80000–89999` | Knowledge |
| `90000–99999` | System / 第三方 |

### 1.6 鉴权与 Header 约定

| Header | 必填 | 说明 |
|---|---|---|
| `Authorization: Bearer <jwt>` | 是 | JWT，过期时间 12h；登录返回 |
| `X-Trace-Id` | 否 | 调用方可传，未传则后端生成 |
| `X-Idempotency-Key` | POST 写操作建议 | UUID，幂等键，TTL 24h（Redis） |
| `Accept-Language` | 否 | `zh-CN`（默认）/`en-US` |

### 1.7 通用排序与时间

- 所有时间字段统一序列化 / 反序列化为 ISO 8601 with offset。
- 列表默认按 `created_at desc`，可被 `sort` 覆盖。
- DB 存 UTC，DTO 输出 `+08:00`（私有化为协和北京时区）。

### 1.8 URL 前缀

- `/api/v1/{module}/...` ；v1 为初始版本，breaking change 才升 v2。

### 1.9 全局单位 / 时区 / 金额 / 百分比规范

> [v2 修订] 第二遍审计发现各章节存在单位 / 时区 / 金额 / 百分比 / 时长 / Token 的多处混用。本节为**全文档强制约束**，所有字段映射表必须遵守，违反需在 ADR 中显式 opt-out。

#### 1.9.1 时区

- **DB 列**：`TIMESTAMPTZ`（绝不用 `TIMESTAMP WITHOUT TIME ZONE`），写入时一律 `NOW() AT TIME ZONE 'UTC'` 或 driver 自动 UTC
- **API 出参**：ISO 8601 with offset，私有化默认 `+08:00`（协和北京时区），格式 `2026-05-20T15:30:00+08:00`
- **API 入参**：接受任何带 offset 的 ISO 8601；不带 offset 视为 `+08:00`；不接受 `YYYY-MM-DD HH:mm:ss` 无 T 形式
- **前端展示**：dayjs/date-fns 取 `Intl.DateTimeFormat`，按用户 locale 渲染
- 例外：纯日期（生日 / 入职日）用 `DATE` + `YYYY-MM-DD`，不带时区

#### 1.9.2 金额

- **DB 列**：一律 `cost_cents BIGINT`、`saved_cost_fen BIGINT`（单位"分"）
- **DTO 字段**：camelCase + 单位明确，如 `costCents: number`（仍传分），由前端展示层除 100
- **前端展示**：元（除 100）或万元（除 1_000_000）；展示精度 2 位小数
- **禁止**：DB 存"元"`DECIMAL(10,2)`、存"万元"或浮点元；DTO 直接传"万元"
- 例外：药品规格 / 剂量这类业务自然带小数的字段，用 `DECIMAL(p,s)`（非金额）

#### 1.9.3 百分比 / 比率

- **DB 列**：`NUMERIC(5,4)`，存 `0.0000`–`1.0000` 之间小数（如 0.8923 = 89.23%）
- **DTO 字段**：`acceptanceRate: number`，传 0–1 之间小数
- **前端展示**：`(value * 100).toFixed(2) + '%'`
- **禁止**：DB 存 0–100 整数 / 浮点；DTO 直接传"89.23"

#### 1.9.4 体征单位 / SI 字典

- 新增字典表 `sys_unit_dictionary`：

```sql
CREATE TABLE sys_unit_dictionary (
  code             VARCHAR(32) PRIMARY KEY,    -- 'mmHg', 'mmol/L', 'mg/dL', '℃', 'bpm', '%'
  name             VARCHAR(64) NOT NULL,
  category         VARCHAR(32) NOT NULL,        -- 'pressure' / 'concentration' / 'temperature' / ...
  si_code          VARCHAR(32),                 -- 国际单位制对应代码
  conversion_to_si NUMERIC(20,10) NOT NULL DEFAULT 1.0,  -- 转 SI 的乘子
  is_si            BOOLEAN     NOT NULL DEFAULT FALSE,
  remark           TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

- `cdr_observation.value_unit` 必须引用 `sys_unit_dictionary.code`（外键 / 校验）
- 同一指标的多单位录入由后端服务层统一转 SI 后落库 `value_quantity_si`

#### 1.9.5 DDD（限定日剂量） / 床日数

- 公式：`DDD/100床日 = (用药 DDD 数) / (床日数 / 100)`
- 数据源：
  - 用药 DDD 数：`cdr_medication_request` join `cdr_drug.ddd_value`
  - 床日数：新增 `cdr_bed_day_stat` 表（从 HIS 床日表镜像）
- 详见 B2 / 2.10.5

```sql
CREATE TABLE cdr_bed_day_stat (
  id          BIGINT      PRIMARY KEY,
  stat_date   DATE        NOT NULL,
  dept_id     BIGINT,                  -- NULL = 全院
  ward_code   VARCHAR(32),
  bed_days    INTEGER     NOT NULL,    -- 当日床日数
  source      VARCHAR(32) NOT NULL DEFAULT 'his',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (stat_date, dept_id, ward_code)
);
CREATE INDEX idx_cdr_bed_day_stat_date ON cdr_bed_day_stat(stat_date);
```

#### 1.9.6 时长

- **DB 列**：一律 `duration_ms BIGINT`（毫秒），列名后缀 `_ms`
- **DTO 字段**：`durationMs: number`
- **前端展示**：按数值大小自动 `ms / sec / min / h`，由展示层统一组件
- **禁止**：字段混用 `_sec` / `_min` / `_hours`；DB 存 `INTERVAL`（金仓兼容性差）

#### 1.9.7 Token

- **DB 列**：`tokens_in BIGINT`、`tokens_out BIGINT`（不用 `token_usage_*` / `prompt_tokens` / `completion_tokens` 命名）
- **DTO 字段**：`tokensIn`、`tokensOut`
- **派生**：`tokensTotal = tokens_in + tokens_out`，DTO 计算返回
- **成本**：`cost_cents BIGINT`，由 Token 数 × 单价计算（单价来源 `sys_llm_endpoint.unit_price_cents_per_1k_tokens_in/out`），不耦合在 token 字段

#### 1.9.8 alert / status 命名标准

- **告警级别**：全文档统一 `'info' | 'warning' | 'critical'`（已弃用：'warn'、'error'、'ok'）
- **健康状态**：全文档统一 `'healthy' | 'degraded' | 'down'`（已弃用：'green'/'yellow'/'red'、'up'/'partial'、'normal'）
- 涉及表：`sys_alert`、`connector_event_log.level`、`sys_cluster_node.status`、`sys_llm_endpoint.status` 等

---

## 第 2 章 · 业务域字段映射

> 字段映射表说明：
> - **状态**：🟢 已对齐 / 🟡 表已有但字段缺 / 🔴 表/字段全缺
> - **备注列**中 `[缺]` 表示后端需新增；`[派生]` 表示由其他表/计算得出，DTO 拼装时填充；`[mock-only]` 表示前端 mock 写死、后端首版可用默认值占位

### 2.1 IAM（用户/角色/权限/部门）

涉及前端 type：`User`、`UserItem`、`UserProfile`、`UserActivity`、`UserSession`、`UserLoginRecord`、`ProfileToken`、`LoginSession`、`Preferences`、`Role` (`RoleItem`)、`RoleChange`、`Permission`、`Department`、`DepartmentItem`、`DeptBusinessStat`。

涉及前端页面：登录、个人资料、偏好设置、组织管理（用户 / 角色 / 部门 / 权限矩阵）。

#### 2.1.1 User 主体（`iam_user` + `iam_user_ext`）

前端：`UserItem`（types/index.ts:862）+ `User`（line 7，登录态简版）。后端：现有 `iam_user`（V2）需补字段，新增 `iam_user_ext`。

| 前端字段 | TS 类型 | 后端列 | DB 类型 | 状态 | 备注 |
|---|---|---|---|---|---|
| id | number | `iam_user.id` | BIGINT | 🟢 | PK 雪花 |
| staffNo | string | `iam_user_ext.staff_no` | VARCHAR(32) | 🔴 | **[缺]** unique；工号 RX-001 |
| username | string | `iam_user.username` | VARCHAR(64) | 🟢 | unique（含 `deleted_at IS NULL` 条件） |
| displayName | string | `iam_user.display_name` | VARCHAR(64) | 🟢 | |
| title | string? | `iam_user_ext.title` | VARCHAR(64) | 🔴 | **[缺]** 主管药师 / 副主任药师 |
| gender | `'male'\|'female'` | `iam_user_ext.gender` | VARCHAR(8) | 🔴 | **[缺]** |
| phone | string? | `iam_user.phone` | VARCHAR(32) | 🟢 | |
| email | string? | `iam_user.email` | VARCHAR(128) | 🟢 | |
| avatarUrl | string? | `iam_user.avatar_url` | VARCHAR(512) | 🟢 | （`User` 用） |
| avatarColor | string? | `iam_user_ext.avatar_color` | VARCHAR(16) | 🔴 | **[缺]** UI 调色板 token |
| status | `UserStatus` | `iam_user.status` | VARCHAR(16) | 🟡 | 现 CHECK 只允许 `active/disabled/locked`，**加 `pending`** |
| primaryDeptId | number | `iam_user_dept`（is_primary=true） | BIGINT | 🟢 | 多部门绑定，主部门 1 条 |
| primaryDeptName | string | — | — | 🟢 | [派生] join `iam_dept.name` |
| extraDeptIds | number[]? | `iam_user_dept`（is_primary=false） | BIGINT[] | 🟢 | |
| extraDeptNames | string[]? | — | — | 🟢 | [派生] |
| roleIds | string[] | `iam_user_role.role_id` → `iam_role.code` | — | 🟡 | 前端用 string code，DB 用 BIGINT id，DTO 需输出 code |
| roleNames | string[] | — | — | 🟢 | [派生] |
| permissions | string[]? | — | — | 🟢 | [派生] union(role→perm.code) |
| joinedAt | string | `iam_user_ext.joined_at` | TIMESTAMPTZ | 🔴 | **[缺]** 入职时间 |
| lastLoginAt | string? | `iam_user.last_login_at` | TIMESTAMPTZ | 🟢 | |
| lastLoginIp | string? | `iam_user_ext.last_login_ip` | VARCHAR(64) | 🔴 | **[缺]** |
| mustChangePassword | boolean? | `iam_user_ext.must_change_password` | BOOLEAN | 🔴 | **[缺]** |
| mfaEnabled | boolean? | `iam_user_ext.mfa_enabled` | BOOLEAN | 🔴 | **[缺]** |
| activities | `UserActivity[]?` | — | — | 🟢 | [派生] 查 `audit_log WHERE user_id=?` |
| sessions | `UserSession[]?` | `iam_user_session`（新表） | — | 🔴 | **[新表]** 见 2.1.5 |
| loginHistory | `UserLoginRecord[]?` | `iam_user_login_history`（新表） | — | 🔴 | **[新表]** 见 2.1.6 |
| remark | string? | `iam_user_ext.remark` | TEXT | 🔴 | **[缺]** |
| source | `'his_sync'\|'manual'\|'ad_ldap'` | `iam_user.source` | VARCHAR(16) | 🟣 | **[v3 新增]** 双源管理；default `'manual'` |
| sourceSystem | string? | `iam_user.source_system` | VARCHAR(64) | 🟣 | **[v3 新增]** 来源系统标识 |
| sourceId | string? | `iam_user.source_id` | VARCHAR(128) | 🟣 | **[v3 新增]** 在源系统里的 ID |
| syncedAt | string? | `iam_user.synced_at` | TIMESTAMPTZ | 🟣 | **[v3 新增]** |
| syncVersion | string? | `iam_user.sync_version` | VARCHAR(32) | 🟣 | **[v3 新增]** |
| editableLocally | boolean | `iam_user.editable_locally` | BOOLEAN | 🟣 | **[v3 新增]** 是否允许本地编辑（HIS 同步行的不可编辑字段会被强制覆盖）|

> [v3 修订] `iam_user` 增加双源元数据列（详见第 0.5.4 节）；TS type 待同步：`UserItem` 加 `source / sourceSystem / sourceId / syncedAt / syncVersion / editableLocally` 字段。

**新增表 `iam_user_ext`**（一对一扩展，主键 user_id）：

```sql
CREATE TABLE iam_user_ext (
  user_id              BIGINT      PRIMARY KEY REFERENCES iam_user(id),
  staff_no             VARCHAR(32),
  title                VARCHAR(64),
  gender               VARCHAR(8),
  avatar_color         VARCHAR(16),
  joined_at            TIMESTAMPTZ,
  last_login_ip        VARCHAR(64),
  password_changed_at  TIMESTAMPTZ,
  must_change_password BOOLEAN     NOT NULL DEFAULT FALSE,
  mfa_enabled          BOOLEAN     NOT NULL DEFAULT FALSE,
  mfa_method           VARCHAR(16),
  backup_email         VARCHAR(128),
  security_question    TEXT,
  office_location      VARCHAR(128),
  birth_year           INTEGER,
  remark               TEXT,
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX uk_iam_user_ext_staff_no ON iam_user_ext(staff_no) WHERE staff_no IS NOT NULL;
ALTER TABLE iam_user DROP CONSTRAINT ck_iam_user_status;
ALTER TABLE iam_user ADD CONSTRAINT ck_iam_user_status
  CHECK (status IN ('active','disabled','locked','pending'));
```

#### 2.1.2 UserProfile（个人资料页 · `iam_user` + `iam_user_ext` + 子表）

前端：`UserProfile`（types/index.ts:1222）。后端：复用 2.1.1 + 子表，DTO 聚合。

| 前端字段 | 后端来源 | 状态 |
|---|---|---|
| id / staffNo / username / displayName / gender / email / phone / officeLocation / avatarColor / birthYear / primaryDeptName / extraDeptNames / title / joinedAt | 2.1.1 | 🟡（部分 ext 字段需新增） |
| certificates `[{name, no, issuedAt}]` | `iam_user_certificate`（新表） | 🔴 |
| passwordChangedAt | `iam_user_ext.password_changed_at` | 🔴 |
| mfaEnabled | `iam_user_ext.mfa_enabled` | 🔴 |
| backupEmail | `iam_user_ext.backup_email` | 🔴 |
| securityQuestion | `iam_user_ext.security_question` | 🔴 |
| tokens `ProfileToken[]` | `iam_user_token`（新表） | 🔴 |
| sessions `LoginSession[]` | `iam_user_session`（同 2.1.1） | 🔴 |
| bindings `[{provider, bound, account, boundAt}]` | `iam_user_binding`（新表） | 🔴 |

**新表**：

```sql
CREATE TABLE iam_user_certificate (
  id          BIGINT      PRIMARY KEY,
  user_id     BIGINT      NOT NULL REFERENCES iam_user(id),
  name        VARCHAR(128) NOT NULL,
  cert_no     VARCHAR(64)  NOT NULL,
  issued_at   DATE         NOT NULL,
  expires_at  DATE,
  attached_url VARCHAR(1024),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE iam_user_token (
  id           BIGINT      PRIMARY KEY,
  user_id      BIGINT      NOT NULL REFERENCES iam_user(id),
  name         VARCHAR(128) NOT NULL,
  token_prefix VARCHAR(16) NOT NULL,     -- 前 8 位用于识别
  token_hash   VARCHAR(128) NOT NULL,    -- 完整 token 哈希
  scope        TEXT[]      NOT NULL DEFAULT '{}',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_used_at TIMESTAMPTZ,
  expires_at   TIMESTAMPTZ,
  revoked_at   TIMESTAMPTZ
);
CREATE INDEX idx_iam_user_token_user ON iam_user_token(user_id) WHERE revoked_at IS NULL;

CREATE TABLE iam_user_binding (
  id         BIGINT      PRIMARY KEY,
  user_id    BIGINT      NOT NULL REFERENCES iam_user(id),
  provider   VARCHAR(32) NOT NULL,        -- dingtalk / wecom / sso
  account    VARCHAR(128),
  bound_at   TIMESTAMPTZ,
  unbound_at TIMESTAMPTZ,
  CONSTRAINT ck_iam_user_binding_provider CHECK (provider IN ('dingtalk','wecom','sso'))
);
CREATE UNIQUE INDEX uk_iam_user_binding ON iam_user_binding(user_id, provider) WHERE unbound_at IS NULL;
```

#### 2.1.3 UserActivity（个人资料 / 用户详情 · 派生自 `audit_log`）

前端：`UserActivity`（types/index.ts:833）。后端：不建独立表，**view-only**，查询 `audit_log WHERE user_id=?`。

| 前端字段 | audit_log 列 | 状态 |
|---|---|---|
| ts | `occurred_at` | 🟢 |
| action | `action` | 🟢 |
| resource | `resource_type` + `resource_id` 拼接 | 🟢 |
| result | `result` | 🟢 |
| ip | `user_ip` | 🟢 |
| detail | `detail_json -> 'summary'` | 🟢 |

#### 2.1.4 Permission（权限字典 · `iam_permission`）

前端：`Permission`（types/index.ts:892）。后端：现有 `iam_permission`（V2/V13）需补字段。

| 前端字段 | 后端列 | DB 类型 | 状态 |
|---|---|---|---|
| code | `code` | VARCHAR(128) | 🟢 |
| name | `name` | VARCHAR(128) | 🟢 |
| description | `description` | TEXT | 🟢 |
| category | `category` | VARCHAR(16) | 🔴 **[缺]** CHECK in (`data,agent,config,admin,audit`) |
| group | `group_name` | VARCHAR(64) | 🔴 **[缺]** UI 分组 |
| risk | `risk` | VARCHAR(8) | 🔴 **[缺]** CHECK in (`low,medium,high`) |

迁移：

```sql
ALTER TABLE iam_permission ADD COLUMN category    VARCHAR(16);
ALTER TABLE iam_permission ADD COLUMN group_name  VARCHAR(64);
ALTER TABLE iam_permission ADD COLUMN risk        VARCHAR(8);
ALTER TABLE iam_permission ADD CONSTRAINT ck_iam_perm_category
  CHECK (category IS NULL OR category IN ('data','agent','config','admin','audit'));
ALTER TABLE iam_permission ADD CONSTRAINT ck_iam_perm_risk
  CHECK (risk IS NULL OR risk IN ('low','medium','high'));
-- module 列可保留以兼容旧 seed，DTO 输出时不返回
```

#### 2.1.5 Role（`iam_role` + `iam_role_change_log`）

前端：`RoleItem`（types/index.ts:908）+ `RoleChange`。

| 前端字段 | 后端列 | DB 类型 | 状态 |
|---|---|---|---|
| id | `iam_role.code`（DTO 输出 code 作 id） | — | 🟡 主键 BIGINT，但前端 id 用 code 字符串 |
| code | `iam_role.code` | VARCHAR(64) | 🟢 |
| name | `iam_role.name` | VARCHAR(64) | 🟢 |
| description | `iam_role.description` | TEXT | 🟢 |
| isSystem | `iam_role.is_system` | BOOLEAN | 🟢 |
| status | `iam_role.status` | VARCHAR(16) | 🔴 **[缺]** CHECK in (`active,disabled`) |
| permissions | `iam_role_permission.permission_id` → permission.code 数组 | — | 🟢 [派生] |
| userCount | count(`iam_user_role` WHERE role_id=?) | — | 🟢 [派生] |
| createdBy | `iam_role.created_by` → user.display_name | — | 🟢 [派生] |
| createdAt | `iam_role.created_at` | TIMESTAMPTZ | 🟢 |
| lastModifiedAt | `iam_role.updated_at` | TIMESTAMPTZ | 🟢 |
| changeLog `RoleChange[]` | `iam_role_change_log`（新表） | — | 🔴 |

迁移：

```sql
ALTER TABLE iam_role ADD COLUMN status VARCHAR(16) NOT NULL DEFAULT 'active';
ALTER TABLE iam_role ADD CONSTRAINT ck_iam_role_status CHECK (status IN ('active','disabled'));

CREATE TABLE iam_role_change_log (
  id          BIGINT      PRIMARY KEY,
  role_id     BIGINT      NOT NULL REFERENCES iam_role(id),
  action      VARCHAR(32) NOT NULL,    -- create / perm_change / rename / status_change
  detail      TEXT,
  changed_by  BIGINT,
  changed_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_iam_role_change_log_role ON iam_role_change_log(role_id, changed_at DESC);
```

#### 2.1.6 UserSession + UserLoginRecord（新表）

前端：`UserSession`（types/index.ts:842）+ `LoginSession`（1213）+ `UserLoginRecord`（854）。

```sql
CREATE TABLE iam_user_session (
  id             VARCHAR(64)  PRIMARY KEY,   -- session id，前端展示字符串
  user_id        BIGINT       NOT NULL REFERENCES iam_user(id),
  ip             VARCHAR(64),
  location       VARCHAR(128),
  user_agent     VARCHAR(512),
  device         VARCHAR(64),
  logged_in_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  last_active_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  expires_at     TIMESTAMPTZ  NOT NULL,
  revoked_at     TIMESTAMPTZ
);
CREATE INDEX idx_iam_user_session_user ON iam_user_session(user_id) WHERE revoked_at IS NULL;

CREATE TABLE iam_user_login_history (
  id          BIGINT       PRIMARY KEY,
  user_id     BIGINT       NOT NULL REFERENCES iam_user(id),
  occurred_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  ip          VARCHAR(64),
  device      VARCHAR(64),
  user_agent  VARCHAR(512),
  result      VARCHAR(16)  NOT NULL,   -- success / failure
  reason      VARCHAR(128),
  CONSTRAINT ck_iam_user_login_result CHECK (result IN ('success','failure'))
);
CREATE INDEX idx_iam_user_login_history_user ON iam_user_login_history(user_id, occurred_at DESC);
```

#### 2.1.7 Department（`iam_dept` + `iam_dept_ext` + `iam_dept_stat`）

前端：`DepartmentItem`（types/index.ts:933）+ `DeptBusinessStat`。

| 前端字段 | 后端列 | DB 类型 | 状态 |
|---|---|---|---|
| id | `iam_dept.id` | BIGINT | 🟢 |
| code | `iam_dept.code` | VARCHAR(64) | 🟢 |
| name | `iam_dept.name` | VARCHAR(128) | 🟢 |
| parentId | `iam_dept.parent_id` | BIGINT | 🟢 |
| path | `iam_dept.path` | VARCHAR(512) | 🟢 |
| kind | `iam_dept_ext.kind` | VARCHAR(16) | 🔴 **[缺]** CHECK in (`hospital,admin,clinical,medical_tech,ward,unit`) |
| level | `iam_dept.level` | INTEGER | 🟢 |
| hisCode | `iam_dept_ext.his_code` | VARCHAR(64) | 🔴 |
| managerName | `iam_dept_ext.manager_user_id` → user.display_name | — | 🔴 [派生] |
| pharmacistInChargeName | `iam_dept_ext.pharmacist_in_charge_user_id` → user.display_name | — | 🔴 [派生] |
| phone | `iam_dept_ext.phone` | VARCHAR(32) | 🔴 |
| location | `iam_dept_ext.location` | VARCHAR(128) | 🔴 |
| bedCount | `iam_dept_ext.bed_count` | INTEGER | 🔴 |
| staffCount | count(`iam_user_dept` WHERE dept_id=?) | — | 🟢 [派生] |
| pharmacistCount | filter by 角色 | — | 🟢 [派生] |
| physicianCount | filter by 角色 | — | 🟢 [派生] |
| status | `iam_dept_ext.status` | VARCHAR(16) | 🔴 CHECK in (`active,closed`) |
| agentIds | `iam_dept_ext.agent_ids` | BIGINT[] | 🔴 [配置该科室关联智能体] |
| agentNames | — | — | 🟢 [派生] |
| weeklyStats `DeptBusinessStat[]` | `iam_dept_stat`（新表） | — | 🔴 |
| createdAt / lastModifiedAt | `iam_dept.created_at / updated_at` | — | 🟢 |
| source | `iam_dept.source` | VARCHAR(16) | 🟣 **[v3 新增]** `'his_sync' / 'manual'` |
| sourceSystem | `iam_dept.source_system` | VARCHAR(64) | 🟣 **[v3 新增]** |
| sourceId | `iam_dept.source_id` | VARCHAR(128) | 🟣 **[v3 新增]** |
| syncedAt | `iam_dept.synced_at` | TIMESTAMPTZ | 🟣 **[v3 新增]** |
| syncVersion | `iam_dept.sync_version` | VARCHAR(32) | 🟣 **[v3 新增]** |

> [v3 修订] `iam_dept` 增加双源元数据列（详见第 0.5.4.2 节）。

```sql
CREATE TABLE iam_dept_ext (
  dept_id                       BIGINT      PRIMARY KEY REFERENCES iam_dept(id),
  kind                          VARCHAR(16) NOT NULL DEFAULT 'unit',
  his_code                      VARCHAR(64),
  manager_user_id               BIGINT,
  pharmacist_in_charge_user_id  BIGINT,
  phone                         VARCHAR(32),
  location                      VARCHAR(128),
  bed_count                     INTEGER,
  agent_ids                     BIGINT[]    NOT NULL DEFAULT '{}',
  status                        VARCHAR(16) NOT NULL DEFAULT 'active',
  updated_at                    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT ck_iam_dept_kind CHECK (kind IN ('hospital','admin','clinical','medical_tech','ward','unit')),
  CONSTRAINT ck_iam_dept_status CHECK (status IN ('active','closed'))
);

CREATE TABLE iam_dept_stat (
  dept_id        BIGINT      NOT NULL REFERENCES iam_dept(id),
  stat_date      DATE        NOT NULL,
  prescriptions  INTEGER     NOT NULL DEFAULT 0,
  orders         INTEGER     NOT NULL DEFAULT 0,
  rounds         INTEGER     NOT NULL DEFAULT 0,
  consults       INTEGER     NOT NULL DEFAULT 0,
  PRIMARY KEY (dept_id, stat_date)
);
```

#### 2.1.8 Preferences（用户偏好 · `iam_user_preference`）

前端：`Preferences`（types/index.ts:1250）。后端：单表 jsonb 列存，按 user_id 一对一。

```sql
CREATE TABLE iam_user_preference (
  user_id        BIGINT      PRIMARY KEY REFERENCES iam_user(id),
  appearance_json JSONB      NOT NULL DEFAULT '{}'::jsonb,
  work_scene_json JSONB      NOT NULL DEFAULT '{}'::jsonb,
  default_view_json JSONB    NOT NULL DEFAULT '{}'::jsonb,
  shortcuts_json JSONB       NOT NULL DEFAULT '[]'::jsonb,
  notifications_json JSONB   NOT NULL DEFAULT '{}'::jsonb,
  data_json      JSONB       NOT NULL DEFAULT '{}'::jsonb,
  privacy_json   JSONB       NOT NULL DEFAULT '{}'::jsonb,
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

DTO 直接以 `Preferences` 形状返回，后端做 jsonb merge upsert。

#### 2.1.9 IAM API endpoints

**前缀** `/api/v1/iam`：

| Method | Path | 说明 | 权限 |
|---|---|---|---|
| POST | `/auth/login` | 用户名密码登录，返回 JWT + 当前用户 `User` | 公开 |
| POST | `/auth/logout` | 当前 session 失效 | 已登录 |
| POST | `/auth/refresh` | refresh token | 已登录 |
| GET | `/auth/me` | 当前用户 `User`（轻量） | 已登录 |
| GET | `/users` | 列表 `UserItem[]`，参数：`status, role, dept, q, page, size` | iam:user_manage |
| GET | `/users/{id}` | 详情含 activities/sessions/loginHistory | iam:user_manage |
| POST | `/users` | 创建 | iam:user_manage |
| PUT | `/users/{id}` | 编辑 | iam:user_manage |
| DELETE | `/users/{id}` | 软删 | iam:user_manage |
| POST | `/users/{id}/_reset-password` | 重置密码 | iam:reset_password |
| POST | `/users/{id}/_disable` | 停用 | iam:user_manage |
| POST | `/users/{id}/_enable` | 启用 | iam:user_manage |
| POST | `/users/{id}/_unlock` | 解锁 | iam:user_manage |
| DELETE | `/users/{id}/sessions/{sid}` | 强制下线 | iam:user_manage |
| GET | `/users/{id}/activities` | 活动 = audit | iam:user_manage / 本人 |
| GET | `/users/{id}/login-history` | 登录历史 | 本人 / iam:user_manage |
| GET | `/profile` | 当前用户完整 `UserProfile` | 本人 |
| PUT | `/profile` | 编辑（昵称 / 联系方式 / 头像色） | 本人 |
| POST | `/profile/_change-password` | 改密 | 本人 |
| POST | `/profile/_enable-mfa` / `_disable-mfa` | MFA | 本人 |
| GET | `/profile/tokens` | token 列表 | 本人 |
| POST | `/profile/tokens` | 新建 token（一次性返回明文） | 本人 |
| DELETE | `/profile/tokens/{id}` | 撤销 | 本人 |
| GET | `/profile/sessions` | session 列表 | 本人 |
| DELETE | `/profile/sessions/{id}` | 撤销 session | 本人 |
| POST | `/profile/bindings/{provider}` | 绑定钉钉 / 企业微信 | 本人 |
| DELETE | `/profile/bindings/{provider}` | 解绑 | 本人 |
| GET | `/preferences` | 当前用户 `Preferences` | 本人 |
| PUT | `/preferences` | 整体保存 | 本人 |
| GET | `/permissions` | 权限字典 `Permission[]` | 已登录 |
| GET | `/roles` | `RoleItem[]` | iam:role_manage |
| GET | `/roles/{id}` | 含 changeLog | iam:role_manage |
| POST | `/roles` | 创建 | iam:role_manage |
| PUT | `/roles/{id}` | 编辑（permissions 整体替换） | iam:role_manage |
| DELETE | `/roles/{id}` | 软删 | iam:role_manage |
| POST | `/roles/{id}/_duplicate` | 复制 | iam:role_manage |
| GET | `/depts` | 平铺列表 `DepartmentItem[]`（含 path） | iam:dept_manage |
| GET | `/depts/tree` | 树形 | 已登录 |
| GET | `/depts/{id}` | 详情含 weeklyStats | iam:dept_manage |
| POST | `/depts` | 创建 | iam:dept_manage |
| PUT | `/depts/{id}` | 编辑 | iam:dept_manage |
| DELETE | `/depts/{id}` | 软删（有人不允许） | iam:dept_manage |
| POST | `/depts/{id}/_close` / `_open` | 关闭 / 启用 | iam:dept_manage |

---

### 2.2 CDR（患者临床数据）

> [v3 修订] **CDR 全表为镜像表（[镜像]）**：写入只能通过 connector pipeline，业务层只读。每张 CDR 表强制包含元数据列（V54 迁移统一加）：
> ```sql
> ALTER TABLE cdr_xxx
>   ADD COLUMN source_system  VARCHAR(64),       -- 如 'his_dongruan_hospital_a'
>   ADD COLUMN source_id      VARCHAR(128),     -- 源系统主键
>   ADD COLUMN synced_at      TIMESTAMPTZ,
>   ADD COLUMN sync_version   VARCHAR(32),
>   ADD COLUMN sync_batch_id  BIGINT,
>   ADD CONSTRAINT uk_cdr_xxx_source UNIQUE (source_system, source_id);
> ```
> 覆盖表：`cdr_patient` / `cdr_encounter` / `cdr_condition` / `cdr_medication_request` / `cdr_observation` / `cdr_diagnostic_report` / `cdr_microbiology` / `cdr_progress_note` / `cdr_surgery` / `cdr_intake_output` / `cdr_allergy_intolerance` / `cdr_patient_ext` / `cdr_bed_day_stat` / `cdr_ward_status_daily` / `cdr_finance_drug_revenue` / `cdr_finance_drug_ratio` / `cdr_inventory_turnover` / `cdr_compliance_event`。
> 应用层强制：MyBatis 拦截器禁止业务模块对 CDR 表的 INSERT/UPDATE/DELETE；只有 `connector` 模块可写。

涉及前端 type：`Patient`、`PatientDiagnosis`、`PatientMedication`、`LabPanel`、`LabItem`、`MicrobiologyResult`、`Imaging`、`ProgressNote`、`Surgery`、`Medication`、`Observation`、`PatientAgentRun`。

涉及前端页面：患者列表、患者 360 详情（病案首页 / 病史 / 用药 / 化验 / 微生物 / 影像 / 病程 / 出入量 / AI 评估）、患者智能体执行记录。

#### 2.2.1 Patient（`cdr_patient` + `cdr_encounter` + `cdr_patient_ext`）

前端：`Patient`（types/index.ts:23），字段超多，前端混合"人口学 + 入院信息 + 当前住院 vital"。后端方案：

- **稳定主索引**：`cdr_patient`（已有）
- **当前住院/入院信息**：`cdr_encounter`（已有，列表查询 join 当前 in_progress 那条）
- **病案首页扩展字段**（紧急联系人、医保类型、入院途径、社会史、月经史等）：放 `cdr_patient_ext`（新表）或 `extension_json`

| 前端字段 | 后端来源 | DB 类型 | 状态 | 备注 |
|---|---|---|---|---|
| id | `cdr_patient.id` | BIGINT | 🟢 | |
| mrn | `cdr_patient.mrn` | VARCHAR(64) | 🟢 | unique by tenant |
| hzNo | `cdr_encounter.extension_json -> 'hzNo'` | — | 🟡 | 住院号，住一次院一个，落 encounter 扩展 |
| name | `cdr_patient.name` | VARCHAR(64) | 🟢 | |
| gender | `cdr_patient.gender` | VARCHAR(16) | 🟢 | CHECK 已加 |
| age | — | — | 🟢 | [派生] `now() - birth_date`，age + ageUnit |
| ageUnit | — | — | 🟢 | [派生] |
| birthDate | `cdr_patient.birth_date` | DATE | 🟢 | |
| phone | `cdr_patient.phone_encrypted` | — | 🟡 | DTO 解密 + 脱敏 |
| emergencyContact | `cdr_patient_ext.emergency_contact_json` | JSONB | 🔴 | **[缺]** `{name,relation,phone}` |
| insuranceType | `cdr_patient_ext.insurance_type` | VARCHAR(32) | 🔴 | |
| admissionRoute | `cdr_encounter.extension_json -> 'admissionRoute'` | — | 🟡 | |
| bedNo | `cdr_encounter.bed_no` | VARCHAR(32) | 🟢 | |
| deptName | `cdr_encounter.current_dept_id` → dept.name | — | 🟢 | [派生] |
| attendingPhysician | `cdr_encounter.extension_json -> 'attendingPhysician'` | — | 🟡 | |
| resident | `cdr_encounter.extension_json -> 'resident'` | — | 🟡 | |
| admittedAt | `cdr_encounter.admitted_at` | TIMESTAMPTZ | 🟢 | |
| expectedDischargeAt | `cdr_encounter.extension_json -> 'expectedDischargeAt'` | — | 🟡 | |
| lengthOfStayDays | `cdr_encounter.length_of_stay_days` | INTEGER | 🟢 | |
| vitals (heightCm/weightKg/bmi/t/p/r/bpSys/bpDia/spo2) | 高度/体重存 `cdr_patient.height_cm/weight_kg`；t/p/r/bp/spo2 查 `cdr_observation` 最新一条 | — | 🟡 | [派生] 见 2.2.3 |
| chiefComplaint | `cdr_encounter.chief_complaint` | TEXT | 🟢 | |
| presentIllness | `cdr_encounter.extension_json -> 'presentIllness'` | — | 🟡 | |
| pastHistory `string[]` | `cdr_patient_ext.past_history` | TEXT[] | 🔴 | |
| surgicalHistory `string[]` | `cdr_patient_ext.surgical_history` | TEXT[] | 🔴 | 历史外科史（区别于本次住院手术） |
| bloodTransfusion | `cdr_patient_ext.blood_transfusion` | TEXT | 🔴 | |
| familyHistory | `cdr_patient_ext.family_history` | TEXT | 🔴 | |
| socialHistory `{smoking,drinking,occupation,birthPlace}` | `cdr_patient_ext.social_history_json` | JSONB | 🔴 | |
| marriageHistory | `cdr_patient_ext.marriage_history` | TEXT | 🔴 | |
| allergyDetails `[{substance,reaction,severity}]` | `cdr_allergy_intolerance` 多行（substance_label/reaction/severity） | — | 🟢 | 见 2.2.4 |
| admissionDiagnoses `PatientDiagnosis[]` | `cdr_condition WHERE category='admission'` | — | 🟢 | category 字段需扩展枚举 |
| dischargeDiagnoses | `cdr_condition WHERE category='discharge'` | — | 🟢 | |
| currentDiagnoses | `cdr_condition WHERE category='secondary' OR 'primary' AND status='active'` | — | 🟢 | |
| medications `PatientMedication[]` | `cdr_medication_request`（详）+ 2.2.5 | — | 🟢 | |
| labResults `LabPanel[]` | `cdr_observation WHERE category='lab'` 聚合 panel | — | 🟢 | 见 2.2.6 |
| microbiology `MicrobiologyResult[]` | `cdr_microbiology`（新表） | — | 🔴 | 见 2.2.7 |
| imagings `Imaging[]` | `cdr_diagnostic_report WHERE category='imaging'` | — | 🟢 | 见 2.2.8 |
| progressNotes `ProgressNote[]` | `cdr_progress_note`（新表） | — | 🔴 | 见 2.2.9 |
| surgeries `Surgery[]` | `cdr_surgery`（新表） | — | 🔴 | 见 2.2.10 |
| intakeOutput `[{date,intake,output,urine,crrt}]` | `cdr_intake_output`（新表） | — | 🔴 | 见 2.2.11 |
| riskLevel | `cdr_patient_ext.risk_level` | VARCHAR(8) | 🔴 | [派生候选] 由 AI 评估写回 |
| aiAlerts | count(`agent_execution` WHERE patient_id AND status='completed' AND output 风险 > 0) | — | 🟢 | [派生] |
| tags `string[]` | `cdr_patient_ext.tags` | TEXT[] | 🔴 | |
| primaryDiagnosis | `cdr_condition WHERE category='primary' AND active` 取第一条 label | — | 🟢 | [派生] |
| heightCm / weightKg / bmi | `cdr_patient.height_cm/weight_kg`，bmi 计算 | — | 🟢 | |
| egfr | `cdr_observation WHERE code='egfr'` 最新值 | — | 🟢 | [派生] |
| allergies | `cdr_allergy_intolerance.substance_label[]` | — | 🟢 | [派生] |
| pastConditions | `cdr_condition WHERE category in ('past')` | — | 🟢 | |
| currentMedications `Medication[]` | 同 medications 的旧字段映射 | — | 🟢 | DTO 同时输出新旧两字段 |
| observations `Observation[]` | `cdr_observation` 聚合 | — | 🟢 | |

**新增表 `cdr_patient_ext`**：

```sql
CREATE TABLE cdr_patient_ext (
  patient_id            BIGINT      PRIMARY KEY REFERENCES cdr_patient(id),
  emergency_contact_json JSONB,                       -- {name,relation,phone}
  insurance_type        VARCHAR(32),
  past_history          TEXT[]      NOT NULL DEFAULT '{}',
  surgical_history      TEXT[]      NOT NULL DEFAULT '{}',
  blood_transfusion     TEXT,
  family_history        TEXT,
  social_history_json   JSONB       NOT NULL DEFAULT '{}'::jsonb,
  marriage_history      TEXT,
  tags                  TEXT[]      NOT NULL DEFAULT '{}',
  risk_level            VARCHAR(8),
  ai_alerts_cached      INTEGER     NOT NULL DEFAULT 0,
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT ck_cdr_patient_ext_risk CHECK (risk_level IS NULL OR risk_level IN ('high','medium','low','normal'))
);
```

#### 2.2.2 PatientDiagnosis（`cdr_condition`）

前端：`PatientDiagnosis`（types/index.ts:116）。

| 前端字段 | 后端列 | DB 类型 | 状态 |
|---|---|---|---|
| code | `icd10_code` | VARCHAR(32) | 🟢 |
| name | `icd10_label` 或 `source_label` | VARCHAR(256) | 🟢 |
| primary | `category='primary'` | — | 🟢 [派生] |
| addedAt | `recorded_at` | TIMESTAMPTZ | 🟢 |

**category 枚举扩展**：`primary / secondary / admission / discharge / past / chronic`（迁移加 CHECK）。

#### 2.2.3 VitalSigns（`cdr_observation` 聚合 · category='vital_sign'）

前端：内嵌在 `Patient.vitals`。后端：查询当前 encounter 的最新一条 vital_sign，按 code 聚合：`heightCm` `weightKg` `t` `p` `r` `bp_sys` `bp_dia` `spo2`。BMI 计算 = weight / (height/100)^2。

无独立 endpoint，由 `GET /patients/{id}` 一并返回。

#### 2.2.4 Allergy（`cdr_allergy_intolerance`）

已就绪（V4）。DTO 字段：

| 前端字段 | DB 列 | 状态 |
|---|---|---|
| substance | `substance_label` | 🟢 |
| reaction | `reaction` | 🟢 |
| severity | `severity` | 🟢 |

#### 2.2.5 PatientMedication（`cdr_medication_request`）

前端：`PatientMedication`（123）+ `Medication`（190 旧）。后端：已有表（V4）+ 补 ext 列。

| 前端字段 | 后端列 | 状态 |
|---|---|---|
| id | `id` | 🟢 |
| drug | `drug_name` | 🟢 |
| spec | `extension_json -> 'spec'` 或 `cdr_medication_request_ext.spec` | 🟡 |
| dose | `dosage` + `dosage_unit` 拼接（DTO 输出文本） | 🟢 |
| freq | `frequency` | 🟢 |
| route | `route` | 🟢 |
| startedAt | `start_at` | 🟢 |
| stoppedAt | `end_at` | 🟢 |
| type `long_term/temp` | 新列 `med_type VARCHAR(16)` | 🔴 [缺] |
| prescriber | `prescriber_name` | 🟢 |
| purpose | `extension_json -> 'purpose'` | 🟡 |
| isAntibiotic | `extension_json -> 'isAntibiotic'`（或派生自 ATC） | 🟡 |
| isAnticoagulant | 同上 | 🟡 |
| isHighRisk | 同上 | 🟡 |
| aiFlag | `extension_json -> 'aiFlag'` | 🟡 |
| aiNote | `extension_json -> 'aiNote'` | 🟡 |
| status (旧 Medication.status) | `status` | 🟢 |

迁移：

```sql
ALTER TABLE cdr_medication_request ADD COLUMN med_type VARCHAR(16);
ALTER TABLE cdr_medication_request ADD CONSTRAINT ck_cdr_med_req_med_type
  CHECK (med_type IS NULL OR med_type IN ('long_term','temp'));
```

#### 2.2.6 Lab（`cdr_observation` · category='lab'）

前端：`LabPanel` + `LabItem`。后端：单行 = 一项检验。`panel` 字段需要补充。

| 前端字段（LabPanel） | 后端来源 | 状态 |
|---|---|---|
| panel | `cdr_observation.extension_json -> 'panel'`（新增） | 🟡 |
| measuredAt | `observed_at` | 🟢 |
| sampleType | `cdr_observation.extension_json -> 'sampleType'` | 🟡 |
| items[] | 同 panel + 同 measuredAt 聚合 | 🟢 [派生] |

| LabItem | DB 列 | 状态 |
|---|---|---|
| name | `label` | 🟢 |
| shortName | `code` | 🟢 |
| value | `value_quantity` 或 `value_string` | 🟢 |
| unit | `value_unit` | 🟢 |
| refLow / refHigh | `reference_range_low/high` | 🟢 |
| flag | `abnormal_flag` 映射（critical_low/high → critical；low/high → low/high；normal → normal） | 🟢 |

#### 2.2.7 Microbiology（`cdr_microbiology` 新表）

```sql
CREATE TABLE cdr_microbiology (
  id              BIGINT      PRIMARY KEY,
  patient_id      BIGINT      NOT NULL REFERENCES cdr_patient(id),
  encounter_id    BIGINT,
  sample          VARCHAR(64) NOT NULL,
  collected_at    TIMESTAMPTZ NOT NULL,
  method          VARCHAR(32),
  result          TEXT,
  sensitivity_json JSONB      NOT NULL DEFAULT '[]'::jsonb,  -- [{drug,result S/I/R}]
  source_id       VARCHAR(128),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at      TIMESTAMPTZ
);
CREATE INDEX idx_cdr_micro_patient ON cdr_microbiology(patient_id, collected_at DESC);
```

#### 2.2.8 Imaging（`cdr_diagnostic_report` · category='imaging'）

| 前端字段 | DB 列 | 状态 |
|---|---|---|
| type | `code`（CT/MRI/X-ray/超声/ECG） | 🟢 |
| site | `extension_json -> 'site'` | 🟡 |
| examinedAt | `issued_at` | 🟢 |
| finding | `report_text` | 🟢 |
| conclusion | `conclusion` | 🟢 |

#### 2.2.9 ProgressNote（`cdr_progress_note` 新表）

```sql
CREATE TABLE cdr_progress_note (
  id            BIGINT      PRIMARY KEY,
  patient_id    BIGINT      NOT NULL REFERENCES cdr_patient(id),
  encounter_id  BIGINT,
  noted_at      TIMESTAMPTZ NOT NULL,
  note_type     VARCHAR(32),     -- 首次病程/日常病程/会诊记录/上级查房/抢救记录
  content       TEXT        NOT NULL,
  author_name   VARCHAR(64),
  source_id     VARCHAR(128),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at    TIMESTAMPTZ
);
CREATE INDEX idx_cdr_progress_patient ON cdr_progress_note(patient_id, noted_at DESC);
```

#### 2.2.10 Surgery（`cdr_surgery` 新表）

```sql
CREATE TABLE cdr_surgery (
  id            BIGINT      PRIMARY KEY,
  patient_id    BIGINT      NOT NULL REFERENCES cdr_patient(id),
  encounter_id  BIGINT,
  name          VARCHAR(256) NOT NULL,
  performed_at  TIMESTAMPTZ  NOT NULL,
  surgeon       VARCHAR(64),
  anesthesia    VARCHAR(64),
  findings      TEXT,
  source_id     VARCHAR(128),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at    TIMESTAMPTZ
);
CREATE INDEX idx_cdr_surgery_patient ON cdr_surgery(patient_id, performed_at DESC);
```

#### 2.2.11 IntakeOutput（`cdr_intake_output` 新表）

```sql
CREATE TABLE cdr_intake_output (
  id            BIGINT      PRIMARY KEY,
  patient_id    BIGINT      NOT NULL REFERENCES cdr_patient(id),
  encounter_id  BIGINT,
  stat_date     DATE        NOT NULL,
  intake_ml     INTEGER     NOT NULL DEFAULT 0,
  output_ml     INTEGER     NOT NULL DEFAULT 0,
  urine_ml      INTEGER,
  crrt_ml       INTEGER,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX uk_cdr_intake_output ON cdr_intake_output(patient_id, stat_date);
```

#### 2.2.12 PatientAgentRun（视图，由 `agent_execution` 聚合）

前端：`PatientAgentRun`（types/index.ts:757）。后端：不建表，**视图** `v_patient_agent_run`，从 `agent_execution`（join `agent`）拼装：

| 前端字段 | 来源 |
|---|---|
| id | `agent_execution.id` |
| patientId | `patient_id` |
| agentId / agentName / agentCategory | join `agent` |
| stage | `agent.stages[0]` |
| riskLevel | `output_json -> 'riskLevel'` |
| status | `success/failed/timeout/running` → `success/attention/pending/failed` 映射 |
| recordedAt | `started_at` |
| reviewedAt | `prescription_review.reviewed_at` if linked |
| reviewerName | join reviewer user |
| title | `output_json -> 'title'` |
| summary | `output_json -> 'summary'` |

#### 2.2.13 CDR API endpoints

**前缀** `/api/v1/cdr`：

| Method | Path | 说明 |
|---|---|---|
| GET | `/patients` | 列表 `Patient[]`（轻量字段），参数：`q, deptId, riskLevel, tag, agentId, attendingPhysician, page, size, sort` |
| POST | `/patients/_search` | 复杂查询（cohort rule 复用） |
| GET | `/patients/{id}` | 完整 `Patient`（含所有子结构，**聚合返回**） |
| GET | `/patients/{id}/encounters` | 历次住院 |
| GET | `/patients/{id}/diagnoses` | `PatientDiagnosis[]`，参数 `category` |
| GET | `/patients/{id}/medications` | `PatientMedication[]`（活动 / 全部） |
| GET | `/patients/{id}/labs` | `LabPanel[]`，参数 `from, to, panel` |
| GET | `/patients/{id}/microbiology` | `MicrobiologyResult[]` |
| GET | `/patients/{id}/imagings` | `Imaging[]` |
| GET | `/patients/{id}/progress-notes` | `ProgressNote[]` |
| GET | `/patients/{id}/surgeries` | `Surgery[]` |
| GET | `/patients/{id}/intake-output` | `[{date,intake,output,urine,crrt}]` |
| GET | `/patients/{id}/allergies` | `AllergyDetail[]` |
| GET | `/patients/{id}/observations` | `Observation[]`，参数 `code, from, to` |
| GET | `/patients/{id}/vitals/latest` | 最新 vital signs |
| GET | `/patients/{id}/agent-runs` | `PatientAgentRun[]`（智能体执行记录） |
| POST | `/patients/{id}/tags` | 添加 tag |
| DELETE | `/patients/{id}/tags/{tag}` | 移除 tag |
| POST | `/patients/{id}/_export` | 导出（权限 patient:export） |

---

### 2.3 工作台业务任务

涉及前端 type：`TodoTask`、`TaskOrigin`、`PrescriptionReview`、`AiFinding`、`MonitoringTask`（推断）、`AdrReport`（推断）、`DischargeEducation`（推断）、`ExecutionBatch`、`DashboardSummary`。

涉及前端页面：工作台首页、审方列表 / 详情、监护任务、ADR 上报、出院教育、批次列表。

#### 2.3.1 TodoTask（统一 inbox `wb_todo_task` 新表）

前端：`TodoTask`（types/index.ts:733）+ `TaskOrigin`。本表**抽象**多类型任务，type 区分。

```sql
CREATE TABLE wb_todo_task (
  id                BIGINT       PRIMARY KEY,
  tenant_id         BIGINT       NOT NULL DEFAULT 1,
  task_type         VARCHAR(32)  NOT NULL,
  title             VARCHAR(256) NOT NULL,
  description       TEXT,
  risk_level        VARCHAR(8),
  patient_id        BIGINT,
  patient_name      VARCHAR(64),    -- 冗余便于列表
  patient_mrn      VARCHAR(64),
  bed_no            VARCHAR(32),
  dept_id           BIGINT,
  dept_name         VARCHAR(128),
  primary_diagnosis VARCHAR(256),
  attending_physician VARCHAR(64),
  created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  sla_due_at        TIMESTAMPTZ,
  status            VARCHAR(16)  NOT NULL DEFAULT 'pending',
  assigned_to       BIGINT,
  link_url          VARCHAR(512),
  origins_json      JSONB        NOT NULL DEFAULT '[]'::jsonb,  -- TaskOrigin[]
  ref_resource_type VARCHAR(32),                                -- prescription_review / monitoring_task / ...
  ref_resource_id   BIGINT,
  updated_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  CONSTRAINT ck_wb_todo_type CHECK (task_type IN (
    'prescription_review','monitoring','consultation','mdt','reconciliation','individualized',
    'adr_followup','critical_value','discharge_education','chronic_followup','outpatient_consult',
    'pharmacy_clinic','report_review')),
  CONSTRAINT ck_wb_todo_status CHECK (status IN ('pending','in_progress','completed','dismissed')),
  CONSTRAINT ck_wb_todo_risk CHECK (risk_level IS NULL OR risk_level IN ('high','medium','low','normal'))
);
CREATE INDEX idx_wb_todo_assigned ON wb_todo_task(assigned_to, status, sla_due_at);
CREATE INDEX idx_wb_todo_dept ON wb_todo_task(dept_id, status);
CREATE INDEX idx_wb_todo_patient ON wb_todo_task(patient_id);
```

| 前端字段 | 列 | 状态 |
|---|---|---|
| id | id | 🟢 |
| type | task_type | 🟢 |
| title / description | title / description | 🟢 |
| riskLevel | risk_level | 🟢 |
| patientName / bedNo / patientMrn / deptName / primaryDiagnosis / attendingPhysician | 同名冗余列 | 🟢 |
| createdAt / slaDueAt / status / assignedTo | 同名 | 🟢 |
| link | link_url | 🟢 |
| origins `TaskOrigin[]` | origins_json | 🟢 |

#### 2.3.2 PrescriptionReview（`prescription_review` 已有）

前端：`PrescriptionReview` + `AiFinding`（types/index.ts:208/227）。后端：V7 已建表。

| 前端字段 | 后端列 | 状态 |
|---|---|---|
| id | `id` | 🟢 |
| patientId / patientName / bedNo / deptName | `patient_id` + join | 🟢 |
| drugName | join `cdr_medication_request.drug_name` | 🟢 |
| dosageText | DTO 拼装 `dosage + unit + frequency + route` | 🟢 |
| prescriberName | join `cdr_medication_request.prescriber_name` | 🟢 |
| submittedAt | `created_at` 或 `cdr_medication_request.created_at` | 🟢 |
| aiRiskLevel | `ai_risk_level` | 🟢 |
| aiFindings `AiFinding[]` | `ai_findings_json` | 🟢 |
| aiSuggestion | `ai_suggestion` | 🟢 |
| reviewStatus | `review_status` | 🟢 |
| reviewerName | join reviewer user.display_name | 🟢 |
| reviewedAt | `reviewed_at` | 🟢 |
| reviewerNote | `reviewer_note` | 🟢 |
| signoffStatus | `prescription_signoff.status`（1:1） | 🟣 **[v3 新增]** [派生] |
| signoffPharmacistAt | `prescription_signoff.pharmacist_decided_at` | 🟣 **[v3]** |
| signoffPhysicianAt | `prescription_signoff.physician_replied_at` | 🟣 **[v3]** |
| signoffComplete | `prescription_signoff.status IN ('signoff_complete','billing_charged','writeback_done')` | 🟣 **[v3]** [派生] |
| billingChargeId | `prescription_signoff.billing_charge_id` | 🟣 **[v3]** |
| writebackProgressNoteId | `prescription_signoff.writeback_progress_note_id` | 🟣 **[v3]** |

> [v3 修订] `prescription_review` 与 `prescription_signoff` 是 **1:1** 强绑定。原 `review_status / decided_by / decided_at` 字段语义重新定义如下：
> - `prescription_review.review_status` 保留，作为前端列表筛选的"轻量状态"；其取值由 `prescription_signoff.status` 派生 / 维护（仍然实际入库以便索引），具体映射：
>   ```
>   ai_flagged          → review_status='pending'
>   pharmacist_decided + decision='accept' → 'approved'
>   pharmacist_decided + decision='amend'  → 'amendment_requested'
>   pharmacist_decided + decision='reject' → 'rejected'
>   physician_replied + response='accept'  → 'physician_accepted'
>   physician_replied + response='disagree'→ 'physician_disagreed'
>   signoff_complete                       → 'signed_off'
>   billing_charged / writeback_done       → 'closed'
>   closed_no_charge                       → 'closed_no_charge'
>   ```
> - `decided_by / decided_at` 字段保留作"最新一次决策动作"的快照（药师层）；细粒度的 AI/药师/医生三方时间戳 + 签字 hash 全部存 `prescription_signoff`。
> - 新建处方决策必须走 `POST /prescriptions/{id}/review-decisions`，**禁止**直接 PATCH `prescription_review.review_status`。
> - 前端 TS type 待同步：`PrescriptionReview` 加 `signoffStatus / signoffPharmacistAt / signoffPhysicianAt / signoffComplete / billingChargeId / writebackProgressNoteId` 字段。

#### 2.3.3 MonitoringTask（`monitoring_task` 已有）

V7 已建。DTO 与表对齐：

| 前端字段 | 后端列 | 状态 |
|---|---|---|
| id | id | 🟢 |
| patientId | patient_id | 🟢 |
| cohortId | cohort_id | 🟢 |
| agentId | agent_id | 🟢 |
| riskLevel | risk_level | 🟢 |
| status | status | 🟢 |
| findings | findings_json | 🟢 |
| assignedTo | assigned_to | 🟢 |
| handledAt / handledBy / handlerNote | 同名 | 🟢 |

#### 2.3.4 ADR（`adr_report` 已有）

V7 已建。

| 前端字段 | 后端列 | 状态 |
|---|---|---|
| id | id | 🟢 |
| patientId | patient_id | 🟢 |
| medicationRequestId | medication_request_id | 🟢 |
| suspectedDrug | suspected_drug | 🟢 |
| reactionDesc | reaction_desc | 🟢 |
| severity | severity | 🟢 |
| causality | causality | 🟢 |
| reporterId | reporter_id | 🟢 |
| reportedAt | reported_at | 🟢 |
| status | status | 🟢 |
| followUpRequired | follow_up_required | 🟢 |
| followUpAt | follow_up_at | 🟢 |
| nationalSubmitted | national_submitted | 🟢 |
| extensionJson | extension_json | 🟢 |
| externalSubmissions `AdrExternalSubmission[]` | `adr_external_submission` WHERE adr_report_id=? | 🟣 **[v3 新增]** 见 0.5.3.6 |
| externalAckStatus | 取 `adr_external_submission` 最新一条 ack_status | 🟣 **[v3 新增]** [派生] |
| nmpaRefNo | `adr_external_submission` WHERE target_system='nmpa_national' 的 external_ref_no | 🟣 **[v3 新增]** [派生] |

> [v3 修订] `adr_report` 增加与 `adr_external_submission` 的一对多关系（详见 0.5.3.6 节）：
> - 仅当 `adr_report.status='approved'`（药师审核通过）时，才允许触发 NMPA / 省药监上报；
> - 上报 payload 经 `AdrPayloadSanitizer` 脱敏（去 name / phone / id_card / address）；
> - 上报走 `connector_push_log` outbox + 5 次重试 + 死信告警；
> - `nationalSubmitted` 字段保留语义为：是否已成功推送至 NMPA（取 `adr_external_submission` WHERE target_system='nmpa_national' AND ack_status='accepted' 存在性）。

#### 2.3.5 DischargeEducation（`discharge_education` 已有）

V7 已建。content_json 形态参考前端 mock。

> [v3 修订] 增加与 `discharge_doc_writeback` 一对一关联（详见 0.5.3.4 节）：
> - 仅当 `discharge_education.status='delivered'`（已对患者宣教完成）时，才允许触发出院小结回写；
> - 回写后 `discharge_doc_writeback.his_writeback_status='acked'` 即视为"出院小结归档完毕"；
> - 患者出院当日如未完成回写，触发 sys_alert 并提示药师人工处理。
>
> DTO 增加派生字段：
> - `writebackStatus`：取 `discharge_doc_writeback.his_writeback_status`
> - `hisDocId`：取 `discharge_doc_writeback.his_doc_id`
> - `writebackAt`：取 `discharge_doc_writeback.his_writeback_at`
>
> 前端 TS type 待同步：`DischargeEducation` 加 `writebackStatus / hisDocId / writebackAt` 字段。

#### 2.3.6 ExecutionBatch（`wb_execution_batch` 新表）

前端：`ExecutionBatch`（types/index.ts:709）。后端：新增"批次"概念表，用于群组触发智能体的批量任务跟踪。

```sql
CREATE TABLE wb_execution_batch (
  id              BIGINT       PRIMARY KEY,
  tenant_id       BIGINT       NOT NULL DEFAULT 1,
  batch_name      VARCHAR(256) NOT NULL,
  agent_id        BIGINT       NOT NULL,
  agent_group_id  BIGINT,
  cohort_id       BIGINT,
  status          VARCHAR(16)  NOT NULL DEFAULT 'pending',
  total_count     INTEGER      NOT NULL DEFAULT 0,
  done_count      INTEGER      NOT NULL DEFAULT 0,
  failed_count    INTEGER      NOT NULL DEFAULT 0,
  progress        INTEGER      NOT NULL DEFAULT 0,    -- 0-100
  creator_id      BIGINT       NOT NULL,
  dept_id         BIGINT,
  started_at      TIMESTAMPTZ,
  finished_at     TIMESTAMPTZ,
  last_activity_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  CONSTRAINT ck_wb_batch_status CHECK (status IN ('pending','running','paused','completed','failed'))
);
CREATE INDEX idx_wb_batch_creator ON wb_execution_batch(creator_id, last_activity_at DESC);
CREATE INDEX idx_wb_batch_status ON wb_execution_batch(status) WHERE status IN ('running','pending');
```

| 前端字段 | DB 列 | 状态 |
|---|---|---|
| id | id | 🟢 |
| batchName | batch_name | 🟢 |
| agentName / agentCategory | join `agent` | 🟢 [派生] |
| status | status | 🟢 |
| progress | progress | 🟢 |
| doneCount / totalCount | done_count / total_count | 🟢 |
| creatorName | join user | 🟢 |
| deptName | join dept | 🟢 |
| lastActivityAt | last_activity_at | 🟢 |
| cohortName | join cohort | 🟢 |

#### 2.3.7 DashboardSummary（聚合 endpoint）

前端：`DashboardSummary`（types/index.ts:700）。后端：**无独立表**，由 `GET /workbench/dashboard/summary` 聚合：

- `pendingReviewCount` = count(`prescription_review` WHERE status='pending' AND assigned_to=me)
- `pendingMonitoringCount` = count(`monitoring_task` WHERE status='pending' AND assigned_to=me)
- `pendingDoubleCheckCount` = count(`wb_todo_task` WHERE status='pending' AND task_type='report_review' AND assigned_to=me)
- `todayCompletedCount` = count(reviewed today by me)
- `weeklyChart[]` = 按 day 分组的 reviewed/flagged 计数

#### 2.3.8 Workbench API endpoints

**前缀** `/api/v1/workbench`：

| Method | Path | 说明 |
|---|---|---|
| GET | `/dashboard/summary` | `DashboardSummary` |
| GET | `/todos` | `TodoTask[]`，参数 `type, status, riskLevel, deptId, q, page, size` |
| POST | `/todos/{id}/_claim` | 我领取 |
| POST | `/todos/{id}/_complete` | 完成 |
| POST | `/todos/{id}/_dismiss` | 忽略（需备注） |
| POST | `/todos/{id}/_reassign` | 改派 `{ assignedTo }` |
| GET | `/prescriptions` | 审方列表，参数 `status, riskLevel, deptId, drug, q, page, size, sort` |
| GET | `/prescriptions/{id}` | 详情 `PrescriptionReview` |
| POST | `/prescriptions/{id}/_approve` | `{ note? }` |
| POST | `/prescriptions/{id}/_amend` | `{ note }` |
| POST | `/prescriptions/{id}/_reject` | `{ note }` |
| POST | `/prescriptions/_batch-approve` | `{ ids[] }` |
| GET | `/monitoring-tasks` | 列表 |
| GET | `/monitoring-tasks/{id}` | 详情 |
| POST | `/monitoring-tasks/{id}/_handle` | `{ note }` |
| POST | `/monitoring-tasks/{id}/_dismiss` | |
| POST | `/monitoring-tasks/{id}/_reassign` | |
| GET | `/adr-reports` | 列表 |
| GET | `/adr-reports/{id}` | 详情 |
| POST | `/adr-reports` | 创建 |
| PUT | `/adr-reports/{id}` | 编辑 |
| POST | `/adr-reports/{id}/_submit` | 提交国家 |
| POST | `/adr-reports/{id}/_close` | 关闭 |
| POST | `/adr-reports/{id}/_withdraw` | 撤回 |
| GET | `/discharge-education` | 列表 |
| GET | `/discharge-education/{id}` | 详情 |
| POST | `/discharge-education` | 创建（关联 patient） |
| POST | `/discharge-education/{id}/_deliver` | 发送（参数 channel[]） |
| POST | `/discharge-education/{id}/_acknowledge` | 患者确认 |
| GET | `/batches` | `ExecutionBatch[]` |
| GET | `/batches/{id}` | 详情 |
| POST | `/batches` | 创建（指定 agentId + cohortId） |
| POST | `/batches/{id}/_pause` / `_resume` / `_cancel` | 状态 |

---

### 2.4 群组（Cohort）

涉及前端 type：`Cohort`、`CohortRule`、`CohortCondition`、`CohortField`、`CohortOp`。

#### 2.4.1 Cohort（`cohort` 已有，需补字段）

V5 已建。

| 前端字段 | 后端列 | 状态 | 备注 |
|---|---|---|---|
| id | id | 🟢 | |
| name / description | 同名 | 🟢 | |
| type `dynamic/static` | type | 🟢 | |
| rule `CohortRule` | filter_json | 🟢 | 结构对齐 |
| memberCount | member_count | 🟢 | |
| riskDistribution | 新列 `risk_distribution_json` | 🔴 [缺] |
| refreshInterval `1h/4h/24h/manual` | `refresh_cron`（DTO 互转） | 🟡 转换映射 |
| lastRefreshedAt | last_refreshed_at | 🟢 |
| ownerName | join owner_id → user | 🟢 [派生] |
| visibility | visibility | 🟢 |
| subscriberCount / subscriberNames / isSubscribed | join `cohort_subscription` | 🟢 [派生] |
| createdAt | created_at | 🟢 |
| agentRunCount | count(`agent_execution` WHERE cohort_id=?) | 🟢 [派生] |
| alertCount | count(monitoring_task / prescription_review with cohort_id) | 🟢 [派生] |

迁移：

```sql
ALTER TABLE cohort ADD COLUMN risk_distribution_json JSONB NOT NULL DEFAULT '{}'::jsonb;
-- 物化：refresh job 写入 {high,medium,low,normal}
```

#### 2.4.2 CohortCondition / CohortRule

前端 `CohortRule = { combine, conditions[] }`，后端存 `filter_json` (JSONB)，结构原样落库。`CohortField` 枚举为前端语义层，后端解析时映射到具体 SQL where 子句。

#### 2.4.3 CohortRun（执行记录，复用 `agent_execution` + `wb_execution_batch`）

无独立表。

#### 2.4.4 Cohort API endpoints

**前缀** `/api/v1/cohorts`：

| Method | Path | 说明 |
|---|---|---|
| GET | `/` | 列表，参数 `type, visibility, owner, q, page, size` |
| GET | `/{id}` | 详情 |
| POST | `/` | 创建 |
| PUT | `/{id}` | 编辑 |
| DELETE | `/{id}` | 软删 |
| POST | `/{id}/_refresh` | 立即刷新成员（动态） |
| GET | `/{id}/members` | `Patient[]`（轻量） |
| POST | `/{id}/members` | 静态群组手动加 `{ patientIds[] }` |
| DELETE | `/{id}/members/{patientId}` | 移除 |
| POST | `/{id}/_subscribe` | 当前用户订阅 |
| DELETE | `/{id}/_subscribe` | 取消订阅 |
| POST | `/{id}/_run-agent` | `{ agentId, asBatch? }` → 触发执行 |
| GET | `/{id}/runs` | `ExecutionBatch[]` 该群组累计运行 |
| POST | `/_preview` | 试算（rule -> 命中数） |

---

### 2.5 智能体平台

涉及前端 type：`AgentItem`、`AgentVersion`、`AgentSkill`、`AgentTriggerRule`、`AgentDailyStat`、`AgentStage`、`AgentGroupItem`、`AgentGroupNode`、`AgentGroupEdge`、`AgentExecutionItem`、`AgentExecutionStep`、`AgentExecutionDetail`、`AgentExecutionStatus`、`AgentExecutionTrigger`、`PatientAgentRun`（见 2.2）。

#### 2.5.1 Agent（`agent` 已有）

V6 + V14 已建。

| 前端字段 | 后端列 | 状态 |
|---|---|---|
| id | id | 🟢 |
| code | code | 🟢 |
| name | name | 🟢 |
| category | business_category | 🟢 |
| stages `AgentStage[]` | stages | 🟢 |
| description | description | 🟢 |
| currentVersion | join `agent_version` via current_version_id 取 version | 🟢 [派生] |
| status | status | 🟢 |
| triggerTypes | trigger_types | 🟢 |
| triggerEvent | trigger_event | 🟢 |
| model | join `agent_version.model` | 🟢 [派生] |
| toolCount | count(`agent_version.tools_json` 元素数) | 🟢 [派生] |
| invocations7d | 聚合表 / 实时 count(`agent_execution`) WHERE started_at > now()-7d | 🟢 [派生] |
| acceptanceRate | aggregated stat | 🟢 [派生] |
| avgDurationMs | aggregated | 🟢 [派生] |
| canaryPct | `agent_version.canary_pct`（current_version） | 🟢 [派生] |
| priority `P0/P1/P2` | 新列 `priority VARCHAR(4)` | 🔴 [缺] |
| promptTemplate | `agent_version.prompt_inline` 或 join `prompt_template_version.content` | 🟢 |
| systemPrompt | `agent_version.input_schema_json -> 'systemPrompt'` 或新列 | 🟡 |
| inputSchema / outputSchema | `agent_version.input_schema_json/output_schema_json` | 🟢 |
| temperature / maxTokens | `agent_version.temperature/max_tokens` | 🟢 |
| versionHistory | `agent_version` 全部 | 🟢 |
| skills `AgentSkill[]` | `agent_version.tools_json` → 解析；或新表 `agent_skill_ref` | 🟢 |
| triggers `AgentTriggerRule[]` | 新表 `agent_trigger_rule` | 🔴 |
| dailyStats | 新表 `agent_daily_stat` | 🔴 |
| ownerName | join created_by | 🟢 [派生] |
| createdAt / lastModifiedAt | created_at / updated_at | 🟢 |

迁移：

```sql
ALTER TABLE agent ADD COLUMN priority VARCHAR(4);
ALTER TABLE agent ADD CONSTRAINT ck_agent_priority
  CHECK (priority IS NULL OR priority IN ('P0','P1','P2'));

CREATE TABLE agent_trigger_rule (
  id          BIGINT       PRIMARY KEY,
  agent_id    BIGINT       NOT NULL REFERENCES agent(id),
  rule_type   VARCHAR(16)  NOT NULL,    -- cron/event/manual/cohort
  description VARCHAR(256) NOT NULL,
  detail      TEXT,
  enabled     BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  CONSTRAINT ck_agent_trigger_type CHECK (rule_type IN ('cron','event','manual','cohort'))
);
CREATE INDEX idx_agent_trigger_agent ON agent_trigger_rule(agent_id) WHERE enabled = TRUE;

CREATE TABLE agent_daily_stat (
  agent_id        BIGINT       NOT NULL REFERENCES agent(id),
  stat_date       DATE         NOT NULL,
  invocations     INTEGER      NOT NULL DEFAULT 0,
  accepted        INTEGER      NOT NULL DEFAULT 0,
  rejected        INTEGER      NOT NULL DEFAULT 0,
  avg_duration_ms INTEGER      NOT NULL DEFAULT 0,
  token_cost      BIGINT       NOT NULL DEFAULT 0,
  PRIMARY KEY (agent_id, stat_date)
);
```

#### 2.5.2 AgentVersion（`agent_version` 已有）

| 前端字段 | 列 | 状态 |
|---|---|---|
| version | version | 🟢 |
| changelog | change_note | 🟢 |
| createdAt | created_at | 🟢 |
| createdBy | join | 🟢 [派生] |
| status | 新列 `status VARCHAR(16)` | 🔴 [缺] |
| canaryPct | canary_pct | 🟢 |

迁移：

```sql
ALTER TABLE agent_version ADD COLUMN status VARCHAR(16) NOT NULL DEFAULT 'draft';
ALTER TABLE agent_version ADD CONSTRAINT ck_agent_version_status
  CHECK (status IN ('draft','testing','canary','active','archived'));
```

#### 2.5.3 AgentSkill（`agent_skill_ref` 关系表 / 派生）

DTO 由 `agent_version.tools_json` 解析；如需独立维护则新建：

```sql
CREATE TABLE agent_skill_ref (
  id                BIGINT      PRIMARY KEY,
  agent_version_id  BIGINT      NOT NULL,
  skill_id          BIGINT      NOT NULL REFERENCES skill(id),
  order_no          INTEGER     NOT NULL DEFAULT 0,
  config_json       JSONB       NOT NULL DEFAULT '{}'::jsonb
);
CREATE UNIQUE INDEX uk_agent_skill_ref ON agent_skill_ref(agent_version_id, skill_id);
```

#### 2.5.4 AgentGroup（`agent_group` + `agent_group_node` + 新表 `agent_group_edge`）

前端 nodes/edges 二分；后端 V6 已建 node 但缺 edge。

```sql
CREATE TABLE agent_group_edge (
  id         BIGINT      PRIMARY KEY,
  group_id   BIGINT      NOT NULL REFERENCES agent_group(id),
  from_node  VARCHAR(64) NOT NULL,
  to_node    VARCHAR(64) NOT NULL,
  condition  VARCHAR(64),       -- success/fail/expression
  order_no   INTEGER     NOT NULL DEFAULT 0
);
CREATE INDEX idx_agent_group_edge_group ON agent_group_edge(group_id);

ALTER TABLE agent_group ADD COLUMN category VARCHAR(64);
ALTER TABLE agent_group ADD COLUMN trigger_type VARCHAR(16);
ALTER TABLE agent_group ADD COLUMN trigger_detail VARCHAR(256);
ALTER TABLE agent_group ADD COLUMN owner_id BIGINT;
ALTER TABLE agent_group ADD COLUMN last_run_at TIMESTAMPTZ;
ALTER TABLE agent_group ADD CONSTRAINT ck_agent_group_trigger
  CHECK (trigger_type IS NULL OR trigger_type IN ('manual','cron','event'));
ALTER TABLE agent_group ADD CONSTRAINT ck_agent_group_status
  CHECK (status IN ('draft','active','canary','paused'));
```

| 前端字段（AgentGroupItem） | 后端列 | 状态 |
|---|---|---|
| id / name / description / category / status | 同名 | 🟢/🟡 |
| nodes `AgentGroupNode[]` | `agent_group_node` | 🟢 |
| edges `AgentGroupEdge[]` | `agent_group_edge`（新） | 🔴 |
| invocations7d / acceptanceRate / avgDurationMs | 聚合 `agent_execution WHERE agent_group_id=?` | 🟢 [派生] |
| ownerName | join | 🟢 [派生] |
| createdAt / lastModifiedAt / lastRunAt | 同名 | 🟢 |
| triggerType / triggerDetail | 同名 | 🟢 |

#### 2.5.5 AgentExecution / Step（`agent_execution` + `agent_execution_step` 已有）

V6 已建（分区表）。

| 前端字段 | 后端列 | 状态 |
|---|---|---|
| id | id | 🟢 |
| agentId / agentName | agent_id + join | 🟢 |
| agentVersion | join `agent_version.version` via agent_version_id | 🟢 [派生] |
| trigger | trigger_type | 🟢 |
| triggerDetail | trigger_ref | 🟢 |
| triggeredBy | 新列 `triggered_by_user_id BIGINT` | 🔴 [缺] |
| patientName / patientMrn | join patient | 🟢 [派生] |
| startedAt | started_at | 🟢 |
| durationMs | duration_ms | 🟢 |
| status | status | 🟢 |
| tokensIn / tokensOut | tokens_in / tokens_out | 🟢 [v2 改名] |
| stepCount | count(`agent_execution_step`) | 🟢 [派生] |
| errorMessage / errorCode | error_message + 新列 `error_code` | 🟡 |

迁移：

```sql
ALTER TABLE agent_execution ADD COLUMN triggered_by_user_id BIGINT;
ALTER TABLE agent_execution ADD COLUMN error_code VARCHAR(32);
```

`AgentExecutionDetail` 增字段：`finishedAt = ended_at`、`inputJson = input_json`、`outputJson = output_json`、`steps = agent_execution_step`、`errorStack` 落 `error_message`（或新列 `error_stack TEXT`）、`contextLog = agent_execution.extension_json -> 'contextLog'`（或附 `agent_execution_context_log` 子表）。

AgentExecutionStep 字段映射：

| 前端字段 | 列 | 状态 |
|---|---|---|
| id | id | 🟢 |
| index | 新列 `step_index INTEGER` | 🔴 |
| type | step_type | 🟢 |
| name | step_key（或新 `name VARCHAR(128)`） | 🟡 |
| startedAt / durationMs / status | 同名 | 🟢 |
| tokensIn / tokensOut / model | 新列 `tokens_in/out`、`model` | 🔴 |
| input / output | input_json / output_json | 🟢 |
| errorMessage / notes | error_message + 新 `notes TEXT` | 🟡 |

迁移：

```sql
ALTER TABLE agent_execution_step ADD COLUMN step_index INTEGER NOT NULL DEFAULT 0;
ALTER TABLE agent_execution_step ADD COLUMN name VARCHAR(128);
ALTER TABLE agent_execution_step ADD COLUMN tokens_in INTEGER;
ALTER TABLE agent_execution_step ADD COLUMN tokens_out INTEGER;
ALTER TABLE agent_execution_step ADD COLUMN model VARCHAR(64);
ALTER TABLE agent_execution_step ADD COLUMN notes TEXT;
```

#### 2.5.6 Agent API endpoints

**前缀** `/api/v1/agents`：

| Method | Path | 说明 |
|---|---|---|
| GET | `/` | 列表 `AgentItem[]`，参数 `status, category, stage, q` |
| GET | `/{id}` | 详情（含 versions、skills、triggers、dailyStats） |
| POST | `/` | 创建 |
| PUT | `/{id}` | 编辑（元数据） |
| DELETE | `/{id}` | 软删 |
| POST | `/{id}/_pause` / `_resume` / `_archive` | 状态 |
| GET | `/{id}/versions` | 版本列表 |
| POST | `/{id}/versions` | 新版（保存 prompt/schema） |
| POST | `/{id}/versions/{ver}/_publish` | active 化 |
| POST | `/{id}/versions/{ver}/_canary` | `{ pct }` |
| POST | `/{id}/versions/{ver}/_rollback` | 回滚 |
| POST | `/{id}/_run` | `{ inputJson, patientId? }` → 手动调 |
| GET | `/{id}/triggers` | trigger 列表 |
| POST | `/{id}/triggers` | 新建 |
| PUT | `/{id}/triggers/{tid}` | 编辑 |
| DELETE | `/{id}/triggers/{tid}` | 删除 |
| GET | `/{id}/daily-stats` | `AgentDailyStat[]` |

**前缀** `/api/v1/agent-groups`：

| Method | Path | 说明 |
|---|---|---|
| GET | `/` | 列表 |
| GET | `/{id}` | 详情（nodes + edges） |
| POST | `/` / PUT `/{id}` | 创建 / 编辑 |
| DELETE | `/{id}` | 软删 |
| POST | `/{id}/_run` | 触发执行 |
| POST | `/{id}/_publish` / `_pause` | 状态 |

**前缀** `/api/v1/agent-executions`：

| Method | Path | 说明 |
|---|---|---|
| GET | `/` | 列表 `AgentExecutionItem[]`，参数 `agentId, status, trigger, patientId, from, to` |
| GET | `/{id}` | `AgentExecutionDetail`（含 steps） |
| GET | `/{id}/steps` | `AgentExecutionStep[]` |
| POST | `/{id}/_retry` | 重试 |
| POST | `/{id}/_cancel` | 取消（仅 running） |

---

### 2.6 Prompt / Skill

涉及前端 type：`PromptTemplateItem`、`PromptVersion`、`SkillItem`。

#### 2.6.1 PromptTemplate / Version

V9 已建 `prompt_template` + `prompt_template_version`。需补字段：

| 前端字段（PromptTemplateItem） | 后端列 | 状态 |
|---|---|---|
| id / code / name / category / description | 同名 | 🟢 |
| currentVersion | join via `current_version_id` | 🟢 |
| versions `PromptVersion[]` | `prompt_template_version` | 🟢 |
| usedByAgents `[{id,name}]` | join `agent_version WHERE prompt_template_id=?` | 🟢 [派生] |
| ownerName | join | 🟢 [派生] |
| lastModifiedAt | updated_at | 🟢 |
| testCases | 新表 `prompt_test_case` | 🔴 |

| PromptVersion 字段 | 列 | 状态 |
|---|---|---|
| version | version | 🟢 |
| content | content | 🟢 |
| systemPrompt | 新列 `system_prompt TEXT` | 🔴 |
| changelog | changelog | 🟢 |
| createdAt / createdBy | 同名 | 🟢 |
| status `draft/testing/canary/active/archived` | status（扩展 CHECK） | 🟡 |
| canaryPct | 新列 `canary_pct INTEGER` | 🔴 |
| variables `string[]` | variables_json | 🟢 |

迁移：

```sql
ALTER TABLE prompt_template_version ADD COLUMN system_prompt TEXT;
ALTER TABLE prompt_template_version ADD COLUMN canary_pct INTEGER NOT NULL DEFAULT 0;
ALTER TABLE prompt_template_version DROP CONSTRAINT ck_prompt_ver_status;
ALTER TABLE prompt_template_version ADD CONSTRAINT ck_prompt_ver_status
  CHECK (status IN ('draft','testing','canary','active','archived','published'));

CREATE TABLE prompt_test_case (
  id            BIGINT      PRIMARY KEY,
  template_id   BIGINT      NOT NULL REFERENCES prompt_template(id),
  name          VARCHAR(128) NOT NULL,
  input_json    JSONB       NOT NULL DEFAULT '{}'::jsonb,
  expected_keywords TEXT[],
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_prompt_test_case_template ON prompt_test_case(template_id);
```

#### 2.6.2 Skill（`skill` 已有，需补字段）

| 前端字段（SkillItem） | 后端列 | 状态 |
|---|---|---|
| id / code / name / description / status | 同名 | 🟢 |
| category | 新列 `category VARCHAR(32)` | 🔴 |
| type `function_call/rag/external_api/webhook` | 新列 `type VARCHAR(16)`（或扩展 invocation_mode） | 🔴 |
| source | 新列 `source_system VARCHAR(64)` | 🔴 |
| version | 新列 `version VARCHAR(16)` | 🔴 |
| invocations7d / avgDurationMs / errorRate | 聚合 `skill_invocation` | 🟢 [派生] |
| timeoutMs | timeout_seconds * 1000 | 🟢 |
| inputSchema / outputSchema | input_schema_json / output_schema_json | 🟢 |
| example | 新列 `example TEXT` | 🔴 |
| usedByAgents | join | 🟢 [派生] |
| isSubscribed | mock-only / [派生] 当前用户订阅表 | 🟡 |
| syncedAt | last_synced_at | 🟢 |
| docUrl | 新列 `doc_url VARCHAR(1024)` | 🔴 |

迁移：

```sql
ALTER TABLE skill ADD COLUMN category VARCHAR(32);
ALTER TABLE skill ADD COLUMN type VARCHAR(16);
ALTER TABLE skill ADD COLUMN source_system VARCHAR(64);
ALTER TABLE skill ADD COLUMN version VARCHAR(16);
ALTER TABLE skill ADD COLUMN example TEXT;
ALTER TABLE skill ADD COLUMN doc_url VARCHAR(1024);
ALTER TABLE skill ADD CONSTRAINT ck_skill_type
  CHECK (type IS NULL OR type IN ('function_call','rag','external_api','webhook'));
```

#### 2.6.3 API endpoints

**Prompt** `/api/v1/prompts`：

| Method | Path | 说明 |
|---|---|---|
| GET | `/` | 列表 |
| GET | `/{id}` | 详情（含 versions、testCases、usedByAgents） |
| POST | `/` | 创建 |
| PUT | `/{id}` | 编辑元数据 |
| DELETE | `/{id}` | 软删 |
| POST | `/{id}/versions` | 新版本 |
| POST | `/{id}/versions/{ver}/_publish` | 发布 active |
| POST | `/{id}/versions/{ver}/_canary` | `{ pct }` |
| POST | `/{id}/versions/{ver}/_rollback` | 回滚 |
| POST | `/{id}/_test` | `{ input, version? }` → AI engine 跑测试 |
| GET | `/{id}/test-cases` | 测试用例列表 |
| POST | `/{id}/test-cases` | 新建 |
| PUT | `/{id}/test-cases/{tcid}` | 编辑 |
| DELETE | `/{id}/test-cases/{tcid}` | 删除 |

**Skill** `/api/v1/skills`：

| Method | Path | 说明 |
|---|---|---|
| GET | `/` | 列表 |
| GET | `/{id}` | 详情 |
| POST | `/` | 注册（手动） |
| PUT | `/{id}` | 编辑 |
| DELETE | `/{id}` | 软删 |
| POST | `/_sync` | 从外部 Skill 系统拉取同步 |
| POST | `/{id}/_test` | `{ input }` → 单次调用测试 |
| POST | `/{id}/_subscribe` / DELETE `/_subscribe` | 订阅 |
| GET | `/{id}/invocations` | 调用历史 |

---

### 2.7 知识库

涉及前端 type：`KnowledgeBaseItem`、`KnowledgeDocument`。

V8 已建 `knowledge_base / knowledge_document / knowledge_chunk`。

#### 2.7.1 KnowledgeBase（`knowledge_base`）

| 前端字段 | 后端列 | 状态 |
|---|---|---|
| id / name / code / description | 同名 | 🟢 |
| category | 新列 `category VARCHAR(32)` | 🔴 |
| ownerName | join owner_id | 🟢 [派生] |
| visibility | visibility | 🟢 |
| docs | document_count | 🟢 |
| chunks | total_chunks | 🟢 |
| totalSize | 新列 `total_size_kb BIGINT` | 🔴 |
| embedModel | embedding_model | 🟢 |
| vectorDim | 新列 `vector_dim INTEGER` | 🔴 |
| chunkStrategy | 新列 `chunk_strategy VARCHAR(32)` | 🔴 |
| createdAt / lastUpdatedAt | created_at / updated_at | 🟢 |
| documents | 子查询 | 🟢 [派生] |
| usedByAgents | join `agent_version.tools_json` 含 kb_id | 🟢 [派生] |
| queryStats7d | 聚合 `knowledge_search_log` | 🟢 [派生] |

迁移：

```sql
ALTER TABLE knowledge_base ADD COLUMN category VARCHAR(32);
ALTER TABLE knowledge_base ADD COLUMN total_size_kb BIGINT NOT NULL DEFAULT 0;
ALTER TABLE knowledge_base ADD COLUMN vector_dim INTEGER NOT NULL DEFAULT 1024;
ALTER TABLE knowledge_base ADD COLUMN chunk_strategy VARCHAR(32);
```

#### 2.7.2 KnowledgeDocument（`knowledge_document`）

| 前端字段 | 后端列 | 状态 |
|---|---|---|
| id | id | 🟢 |
| filename | title | 🟡 列名差异，DTO 改名 |
| size (KB) | file_size / 1024 | 🟢 [派生] |
| type | 新列 `doc_type VARCHAR(8)` （pdf/docx/txt/md/html） | 🟡 推断自 mime_type 或显式存 |
| uploadedAt | created_at | 🟢 |
| uploadedBy | join created_by | 🟢 [派生] |
| chunks | chunk_count | 🟢 |
| status `processing/ready/failed` | ingest_status（done→ready） | 🟡 DTO 映射 |
| tags | 新列 `tags TEXT[]` | 🔴 |

迁移：

```sql
ALTER TABLE knowledge_document ADD COLUMN doc_type VARCHAR(8);
ALTER TABLE knowledge_document ADD COLUMN tags TEXT[] NOT NULL DEFAULT '{}';
```

#### 2.7.3 KnowledgeSearchLog（新表，统计用）

```sql
CREATE TABLE knowledge_search_log (
  id          BIGINT       NOT NULL,
  kb_id       BIGINT       NOT NULL,
  user_id     BIGINT,
  query_text  TEXT,
  top_score   DECIMAL(5,4),
  hits        INTEGER,
  searched_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  PRIMARY KEY (id, searched_at)
) PARTITION BY RANGE (searched_at);

CREATE TABLE knowledge_search_log_2026_05 PARTITION OF knowledge_search_log
  FOR VALUES FROM ('2026-05-01') TO ('2026-06-01');

CREATE INDEX idx_kb_search_log_kb ON knowledge_search_log(kb_id, searched_at DESC);
```

#### 2.7.4 API endpoints

`/api/v1/knowledge`：

| Method | Path | 说明 |
|---|---|---|
| GET | `/bases` | 列表 |
| GET | `/bases/{id}` | 详情 |
| POST | `/bases` | 创建 |
| PUT | `/bases/{id}` | 编辑 |
| DELETE | `/bases/{id}` | 软删 |
| GET | `/bases/{id}/documents` | 文档列表 |
| POST | `/bases/{id}/documents` | 上传（multipart） |
| DELETE | `/bases/{id}/documents/{docId}` | 删除 |
| POST | `/bases/{id}/documents/{docId}/_reindex` | 重新切片 / 向量化 |
| POST | `/bases/{id}/_search` | `{ q, topK }` → chunk[] + score |
| GET | `/bases/{id}/stats` | 7d 检索量 |

---

### 2.8 数据接入（Connector / Mapping / Dictionary / Import / DQ）

涉及前端 type：`ConnectorItem`、`ConnectorSyncRate`、`MappingRuleItem`、`MappingFieldRule`、`MappingVersionItem`、`MappingRuleType`、`ImportTaskItem`、`DictionaryEntry`。

#### 2.8.1 Connector（`connector_source` + `connector_source_ext`）

V3 已建主表，缺很多前端字段。

| 前端字段（ConnectorItem） | 后端列 | 状态 |
|---|---|---|
| id / code / name | 同名 | 🟢 |
| sourceType | source_type | 🟢 |
| endpoint | `config_json -> 'endpoint'` 或派生 | 🟡 |
| status | status | 🟢 |
| lastSyncAt | last_sync_at | 🟢 |
| todayEvents | 聚合 `raw_event` count today | 🟢 [派生] |
| successRate | 聚合 `raw_event` ok/total | 🟢 [派生] |
| errorMessage | last_error | 🟢 |
| vendor / vendorVersion | `config_json` 或新表 `connector_source_ext` | 🔴 |
| ownerName | join created_by | 🟢 [派生] |
| description | description | 🟢 |
| vendorType | `connector_source.vendor_type` | 🟣 **[v3 新增]** CHECK in 12 种 |
| direction | `connector_source.direction` | 🟣 **[v3 新增]** `'pull' / 'push' / 'bidirectional'` |
| adapterClass | `connector_source.adapter_class` | 🟣 **[v3 新增]** Java adapter 类全名 |
| vendorBrand | `connector_source.vendor_brand` | 🟣 **[v3 新增]** `'dongruan' / 'winning' / 'jiahe' / 'haitai' / 'in_house'` |

> [v3 修订] `connector_source` 在 v2 基础上扩展 `vendor_type` / `direction` / `adapter_class` / `vendor_brand` / `vendor_version`，完整定义见 0.5.2 节。`vendor_type` 取值 12 种：`his / lis / cis / pacs / finance / nmpa / nhc / insurance / ad_ldap / sso_cas / sso_oauth / compliance / security`。`direction='push'` 的 connector 必须配套 `connector_push_log`（见 0.5.3.5）。
| resourceTypes `string[]` | 新列 `resource_types TEXT[]` | 🔴 |
| syncMode `realtime/incremental/batch` | 新列 `sync_mode VARCHAR(16)` | 🔴 |
| syncIntervalSec | 新列 `sync_interval_sec INTEGER` | 🔴 |
| retryPolicy `{maxRetries, backoffMs}` | `config_json -> 'retryPolicy'` | 🟡 |
| dbConfig / hl7Config / fhirConfig / webhookConfig / fileConfig | `config_json` 按 source_type 分支 | 🟢 |
| dbPullSql | `config_json -> 'dbPullSql'` | 🟢 |
| syncTrend7d | 聚合 `raw_event` 按 day | 🟢 [派生] |
| recentEvents | 查 `connector_event_log`（新表，见 2.8.3） | 🔴 |
| errorLogs | `connector_event_log WHERE level in ('error','warn')` | 🔴 |
| linkedMappingIds | `connector_mapping WHERE source_id=?` | 🟢 [派生] |

迁移：

```sql
ALTER TABLE connector_source ADD COLUMN resource_types TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE connector_source ADD COLUMN sync_mode VARCHAR(16);
ALTER TABLE connector_source ADD COLUMN sync_interval_sec INTEGER;
ALTER TABLE connector_source ADD COLUMN vendor VARCHAR(64);
ALTER TABLE connector_source ADD COLUMN vendor_version VARCHAR(32);
ALTER TABLE connector_source ADD CONSTRAINT ck_connector_sync_mode
  CHECK (sync_mode IS NULL OR sync_mode IN ('realtime','incremental','batch'));
```

#### 2.8.2 ConnectorEventLog（新表）

```sql
CREATE TABLE connector_event_log (
  id          BIGINT       NOT NULL,
  source_id   BIGINT       NOT NULL,
  level       VARCHAR(8)   NOT NULL,    -- info / warn / error
  code        VARCHAR(32),
  resource    VARCHAR(64),
  message     TEXT,
  stack_trace TEXT,
  occurred_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  PRIMARY KEY (id, occurred_at),
  CONSTRAINT ck_connector_event_log_level CHECK (level IN ('info','warn','error','ok'))
) PARTITION BY RANGE (occurred_at);

CREATE TABLE connector_event_log_2026_05 PARTITION OF connector_event_log
  FOR VALUES FROM ('2026-05-01') TO ('2026-06-01');

CREATE INDEX idx_connector_event_source ON connector_event_log(source_id, occurred_at DESC);
```

#### 2.8.3 Mapping（`connector_mapping` 主 + `connector_mapping_field` 子 + `connector_mapping_version`）

V3 已建主表 `connector_mapping`，但缺**字段级映射子表**——前端 `fields[]` 至关重要。

| 前端字段（MappingRuleItem） | 后端来源 | 状态 |
|---|---|---|
| id | id | 🟢 |
| code | 新列 `code VARCHAR(64)` | 🔴 |
| connectorId | source_id | 🟢 |
| connectorName | join | 🟢 [派生] |
| resourceType | target_resource | 🟢 |
| resourceLabel | DTO 映射常量 | 🟢 [派生] |
| version | version | 🟢 |
| status | status | 🟢 |
| coverage | field_coverage_pct | 🟢 |
| fieldCount / llmFieldCount / dictFieldCount / exprFieldCount / directFieldCount | 聚合 `connector_mapping_field` GROUP BY rule_type | 🟢 [派生] |
| ownerName | join | 🟢 [派生] |
| lastModifiedAt / createdAt | updated_at / created_at | 🟢 |
| description | 新列 `description TEXT` | 🔴 |
| testPassRate | 新列 `test_pass_rate DECIMAL(5,2)` | 🔴 |
| todayRunCount | 聚合 `raw_event` today | 🟢 [派生] |
| fields `MappingFieldRule[]` | `connector_mapping_field` 子表 | 🔴 |
| versionHistory | `connector_mapping_version` | 🔴 |
| sampleInput / sampleOutput | 新列 `sample_input_json/sample_output_json JSONB` | 🔴 |

```sql
ALTER TABLE connector_mapping ADD COLUMN code VARCHAR(64);
ALTER TABLE connector_mapping ADD COLUMN description TEXT;
ALTER TABLE connector_mapping ADD COLUMN test_pass_rate DECIMAL(5,2);
ALTER TABLE connector_mapping ADD COLUMN sample_input_json JSONB;
ALTER TABLE connector_mapping ADD COLUMN sample_output_json JSONB;
CREATE UNIQUE INDEX uk_connector_mapping_code ON connector_mapping(code) WHERE deleted_at IS NULL AND code IS NOT NULL;

CREATE TABLE connector_mapping_field (
  id              BIGINT       PRIMARY KEY,
  mapping_id      BIGINT       NOT NULL REFERENCES connector_mapping(id),
  source_field    VARCHAR(256) NOT NULL,
  source_type     VARCHAR(32),
  sample_value    TEXT,
  target_field    VARCHAR(256) NOT NULL,
  target_type     VARCHAR(32),
  required        BOOLEAN      NOT NULL DEFAULT FALSE,
  rule_type       VARCHAR(16)  NOT NULL,
  transformation  TEXT,
  default_value   TEXT,
  coverage_pct    DECIMAL(5,2),
  note            TEXT,
  order_no        INTEGER      NOT NULL DEFAULT 0,
  CONSTRAINT ck_mapping_field_rule_type CHECK (
    rule_type IN ('direct','value_map','dictionary','expression','llm_extract','constant')
  )
);
CREATE INDEX idx_mapping_field_mapping ON connector_mapping_field(mapping_id, order_no);

CREATE TABLE connector_mapping_version (
  id          BIGINT       PRIMARY KEY,
  mapping_id  BIGINT       NOT NULL REFERENCES connector_mapping(id),
  version     INTEGER      NOT NULL,
  changelog   TEXT,
  status      VARCHAR(16)  NOT NULL DEFAULT 'draft',
  field_diff_json JSONB,       -- {added,modified,removed}
  snapshot_json JSONB     NOT NULL,
  created_by  BIGINT,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  CONSTRAINT ck_mapping_ver_status CHECK (status IN ('draft','active','archived'))
);
CREATE UNIQUE INDEX uk_mapping_version ON connector_mapping_version(mapping_id, version);
```

| MappingFieldRule 字段 | DB 列 | 状态 |
|---|---|---|
| id | id（输出 string） | 🟢 |
| sourceField | source_field | 🟢 |
| sourceType | source_type | 🟢 |
| sample | sample_value | 🟢 |
| targetField | target_field | 🟢 |
| targetType | target_type | 🟢 |
| required | required | 🟢 |
| type | rule_type | 🟢 |
| transformation | transformation | 🟢 |
| defaultValue | default_value | 🟢 |
| coverage | coverage_pct | 🟢 |
| note | note | 🟢 |

#### 2.8.4 ImportTask（`connector_import_task` + `connector_import_event` 新表）

```sql
CREATE TABLE connector_import_task (
  id              BIGINT       PRIMARY KEY,
  tenant_id       BIGINT       NOT NULL DEFAULT 1,
  name            VARCHAR(256) NOT NULL,
  source          VARCHAR(64)  NOT NULL,
  connector_id    BIGINT,
  resource_types  TEXT[]       NOT NULL DEFAULT '{}',
  range_from      DATE         NOT NULL,
  range_to        DATE         NOT NULL,
  status          VARCHAR(16)  NOT NULL DEFAULT 'pending',
  total_count     INTEGER      NOT NULL DEFAULT 0,
  done_count      INTEGER      NOT NULL DEFAULT 0,
  failed_count    INTEGER      NOT NULL DEFAULT 0,
  started_at      TIMESTAMPTZ,
  finished_at     TIMESTAMPTZ,
  eta_at          TIMESTAMPTZ,
  rate_rows_per_sec INTEGER,
  creator_id      BIGINT       NOT NULL,
  description     TEXT,
  rate_7d_json    JSONB,                       -- [{date,rate}]
  error_samples_json JSONB,                    -- [{row,field,reason,raw}]
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  CONSTRAINT ck_import_task_status CHECK (status IN ('pending','running','paused','completed','failed'))
);
CREATE INDEX idx_import_task_creator ON connector_import_task(creator_id, created_at DESC);
CREATE INDEX idx_import_task_status ON connector_import_task(status);

CREATE TABLE connector_import_event (
  id          BIGINT       PRIMARY KEY,
  task_id     BIGINT       NOT NULL REFERENCES connector_import_task(id),
  level       VARCHAR(8)   NOT NULL,    -- info/warn/error
  message     TEXT         NOT NULL,
  occurred_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_import_event_task ON connector_import_event(task_id, occurred_at DESC);
```

| 前端字段 | 列 | 状态 |
|---|---|---|
| id / name / source / connectorId | 同名 | 🟢 |
| resourceTypes | resource_types | 🟢 |
| rangeFrom / rangeTo | range_from / range_to | 🟢 |
| status / total / done / failed | status / total_count / done_count / failed_count | 🟢 |
| startedAt / finishedAt | 同名 | 🟢 |
| eta | eta_at | 🟢 |
| rateRowsPerSec | rate_rows_per_sec | 🟢 |
| creatorName | join | 🟢 [派生] |
| description | description | 🟢 |
| rate7d | rate_7d_json | 🟢 |
| events | 子表 | 🟢 |
| errorSamples | error_samples_json | 🟢 |

#### 2.8.5 Dictionary（`connector_dictionary` + `connector_dictionary_entry` 已有）

V3 已建。

| DictionaryEntry 前端字段 | 后端列 | 状态 |
|---|---|---|
| id | id | 🟢 |
| dictCode | join `connector_dictionary.code` | 🟢 [派生] |
| sourceCode / sourceLabel / standardCode / standardLabel | 同名 | 🟢 |
| confidence | confidence | 🟢 |
| matchStatus | match_status | 🟢 |

#### 2.8.6 DataQuality（聚合 endpoint）

无表，由 endpoint 聚合：

- 各资源字段覆盖率（mapping_field.coverage_pct 聚合）
- 字典匹配率（`connector_dictionary_entry` GROUP BY match_status）
- raw_event 处理状态
- connector 每小时摄入量
- 异常字段 Top（covered_pct < 阈值的字段）

#### 2.8.7 Connector API endpoints

`/api/v1/connectors`：

| Method | Path | 说明 |
|---|---|---|
| GET | `/` | 列表 `ConnectorItem[]` |
| GET | `/{id}` | 详情含 config / events / errorLogs |
| POST | `/` | 创建 |
| PUT | `/{id}` | 编辑 |
| DELETE | `/{id}` | 软删 |
| POST | `/{id}/_test` | 连通性测试 |
| POST | `/{id}/_sync` | 立即触发一次同步 |
| POST | `/{id}/_pause` / `_resume` | 状态 |
| GET | `/{id}/events` | recentEvents |
| GET | `/{id}/error-logs` | errorLogs |
| GET | `/{id}/sync-trend` | syncTrend7d |
| GET | `/sync-rates` | `ConnectorSyncRate[]`（监控页用） |

`/api/v1/mappings`：

| Method | Path | 说明 |
|---|---|---|
| GET | `/` | 列表 `MappingRuleItem[]`，参数 `connectorId, resourceType, status` |
| GET | `/{id}` | 详情含 fields / versionHistory |
| POST | `/` | 创建 |
| PUT | `/{id}` | 编辑（fields 整体替换 / 增量） |
| DELETE | `/{id}` | 软删 |
| POST | `/{id}/_publish` | 激活 |
| POST | `/{id}/_archive` | 归档 |
| POST | `/{id}/_test` | `{ sampleInput }` → 应用规则返回结果 |
| POST | `/{id}/_diff` | `{ targetVersion }` → 字段 diff |
| POST | `/{id}/versions/{ver}/_rollback` | 回滚 |

`/api/v1/dictionaries`：

| Method | Path | 说明 |
|---|---|---|
| GET | `/` | 字典列表 |
| GET | `/{code}/entries` | 条目列表，参数 `matchStatus, q` |
| POST | `/{code}/entries/{id}/_confirm` | 确认人工映射 |
| POST | `/{code}/entries/{id}/_reject` | 拒绝 |
| POST | `/{code}/entries/_batch-auto` | 触发自动匹配 |

`/api/v1/import-tasks`：

| Method | Path | 说明 |
|---|---|---|
| GET | `/` | 列表 |
| GET | `/{id}` | 详情 |
| POST | `/` | 创建 |
| POST | `/{id}/_start` | 启动 |
| POST | `/{id}/_pause` / `_resume` / `_cancel` | 状态 |
| GET | `/{id}/events` | 事件流 |

`/api/v1/data-quality`：

| Method | Path | 说明 |
|---|---|---|
| GET | `/summary` | 聚合数据 |
| GET | `/coverage` | 覆盖率明细 |
| GET | `/anomalies` | 异常字段 |

---

### 2.9 报告 / 消息 / 审计

涉及前端 type：`ReportItem`、`ReportSectionContent`、`ReportAuditEvent`、`ReportType`、`ReportStatus`、`MessageItem`、`MessageRelatedResource`、`MessageCategory/Priority/Status`、`AuditLogEntry`、`AuditLogEntryExtended`、`AuditActionCategory`。

#### 2.9.1 Report（`rpt_report` + 子表，新建）

```sql
CREATE TABLE rpt_report (
  id              BIGINT       PRIMARY KEY,
  tenant_id       BIGINT       NOT NULL DEFAULT 1,
  report_no       VARCHAR(32)  NOT NULL,
  version         INTEGER      NOT NULL DEFAULT 1,
  title           VARCHAR(256) NOT NULL,
  report_type     VARCHAR(32)  NOT NULL,
  agent_id        BIGINT,
  patient_id      BIGINT,
  cohort_id       BIGINT,
  creator_id      BIGINT       NOT NULL,
  reviewer_id     BIGINT,
  reviewed_at     TIMESTAMPTZ,
  published_by    BIGINT,
  published_at    TIMESTAMPTZ,
  dept_id         BIGINT,
  status          VARCHAR(16)  NOT NULL DEFAULT 'draft',
  summary         TEXT,
  sections_json   JSONB        NOT NULL DEFAULT '[]'::jsonb,   -- ReportSectionContent[]
  references_json JSONB        NOT NULL DEFAULT '[]'::jsonb,   -- references[]
  view_count      INTEGER      NOT NULL DEFAULT 0,
  download_count  INTEGER      NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  deleted_at      TIMESTAMPTZ,
  CONSTRAINT ck_rpt_status CHECK (status IN ('draft','pending_review','published','archived')),
  CONSTRAINT ck_rpt_type CHECK (report_type IN (
    'prescription_review_summary','drug_evaluation','adr_signal','chronic_disease_followup',
    'mtm_plan','discharge_education','special_review','pharmacy_consultation'))
);
CREATE UNIQUE INDEX uk_rpt_no ON rpt_report(report_no, version) WHERE deleted_at IS NULL;
CREATE INDEX idx_rpt_status ON rpt_report(status, created_at DESC);
CREATE INDEX idx_rpt_patient ON rpt_report(patient_id);

CREATE TABLE rpt_audit_event (
  id          BIGINT       PRIMARY KEY,
  report_id   BIGINT       NOT NULL REFERENCES rpt_report(id),
  action      VARCHAR(16)  NOT NULL,
  by_user_id  BIGINT       NOT NULL,
  comment     TEXT,
  occurred_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_rpt_audit_report ON rpt_audit_event(report_id, occurred_at);
```

| 前端字段（ReportItem） | 列 | 状态 |
|---|---|---|
| id / reportNo / version / title / type / status / summary / sections | 同名 | 🟢 |
| agentName | join | 🟢 [派生] |
| patientName / patientId | join | 🟢 |
| cohortName / cohortId | join | 🟢 |
| creatorName | join | 🟢 [派生] |
| reviewerName / reviewedAt | join | 🟢 |
| publishedBy | join | 🟢 [派生] |
| deptName | join | 🟢 [派生] |
| createdAt / publishedAt | 同名 | 🟢 |
| audit `ReportAuditEvent[]` | `rpt_audit_event` | 🟢 |
| references | references_json | 🟢 |
| viewCount / downloadCount | 同名 | 🟢 |

#### 2.9.2 Message（`msg_message` + `msg_message_resource` 新建）

```sql
CREATE TABLE msg_message (
  id              VARCHAR(40)  PRIMARY KEY,    -- 雪花 ID 转字符串（前端 string|number）
  tenant_id       BIGINT       NOT NULL DEFAULT 1,
  recipient_id    BIGINT       NOT NULL REFERENCES iam_user(id),
  category        VARCHAR(16)  NOT NULL,
  priority        VARCHAR(8)   NOT NULL DEFAULT 'normal',
  status          VARCHAR(16)  NOT NULL DEFAULT 'unread',
  title           VARCHAR(256) NOT NULL,
  summary         VARCHAR(512),
  body            TEXT,
  sender_name     VARCHAR(64),
  sender_role     VARCHAR(32),
  sender_avatar_color VARCHAR(16),
  sent_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  action_label    VARCHAR(64),
  read_at         TIMESTAMPTZ,
  archived_at     TIMESTAMPTZ,
  CONSTRAINT ck_msg_category CHECK (category IN ('task','alert','chat','system','approval')),
  CONSTRAINT ck_msg_priority CHECK (priority IN ('normal','high','urgent')),
  CONSTRAINT ck_msg_status CHECK (status IN ('unread','read','archived'))
);
CREATE INDEX idx_msg_recipient ON msg_message(recipient_id, status, sent_at DESC);

CREATE TABLE msg_message_resource (
  id            BIGINT       PRIMARY KEY,
  message_id    VARCHAR(40)  NOT NULL REFERENCES msg_message(id) ON DELETE CASCADE,
  resource_type VARCHAR(16)  NOT NULL,    -- patient/agent/order/cohort/report/skill/prompt
  resource_id   VARCHAR(64)  NOT NULL,
  label         VARCHAR(128) NOT NULL,
  link_url      VARCHAR(512) NOT NULL,
  order_no      INTEGER      NOT NULL DEFAULT 0
);
CREATE INDEX idx_msg_resource_msg ON msg_message_resource(message_id);
```

| 前端字段 | 列 | 状态 |
|---|---|---|
| id / category / priority / status / title / summary / body | 同名 | 🟢 |
| sender `{name,role,avatarColor}` | sender_name/role/avatar_color | 🟢 |
| sentAt | sent_at | 🟢 |
| related `MessageRelatedResource[]` | `msg_message_resource` | 🟢 |
| actionLabel | action_label | 🟢 |

注：现有 V12 `notification` 表是"通知发送"角度（多通道、发送状态），与"用户收件箱"侧重点不同。可保留 notification 作 transport，msg_message 作 inbox view。

#### 2.9.3 AuditLog（`audit_log` 已有，需补字段）

| 前端字段（AuditLogEntryExtended） | 列 | 状态 |
|---|---|---|
| id | id | 🟢 |
| occurredAt | occurred_at | 🟢 |
| userName | user_name | 🟢 |
| action | action | 🟢 |
| resourceType / resourceId | resource_type / resource_id | 🟢 |
| patientName | join `cdr_patient` | 🟢 [派生] |
| result | result | 🟢 |
| detail | `detail_json -> 'summary'` | 🟢 |
| category | 新列 `category VARCHAR(32)` | 🔴 [缺] |
| highRisk | 新列 `high_risk BOOLEAN` | 🔴 |
| ip | user_ip | 🟢 |
| userAgent | user_agent | 🟢 |
| sessionId | 新列 `session_id VARCHAR(64)` | 🔴 |
| traceId | trace_id | 🟢 |
| requestBody | `detail_json -> 'requestBody'` | 🟢 |
| responseBody | `detail_json -> 'responseBody'` | 🟢 |
| diff | `detail_json -> 'diff'` | 🟢 |
| errorCode | `detail_json -> 'errorCode'` | 🟢 |
| errorMessage | error_message | 🟢 |
| durationMs | 新列 `duration_ms INTEGER` | 🔴 |

迁移：

```sql
ALTER TABLE audit_log ADD COLUMN category   VARCHAR(32);
ALTER TABLE audit_log ADD COLUMN high_risk  BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE audit_log ADD COLUMN session_id VARCHAR(64);
ALTER TABLE audit_log ADD COLUMN duration_ms INTEGER;
ALTER TABLE audit_log ADD CONSTRAINT ck_audit_category CHECK (
  category IS NULL OR category IN (
    'review','agent_execution','skill_invocation','data_event','config_change',
    'patient_view','cohort_run','dictionary','auth','export','admin'
  )
);
CREATE INDEX idx_audit_category ON audit_log(category, occurred_at DESC);
CREATE INDEX idx_audit_high_risk ON audit_log(high_risk, occurred_at DESC) WHERE high_risk = TRUE;
```

#### 2.9.4 API endpoints

**Reports** `/api/v1/reports`：

| Method | Path | 说明 |
|---|---|---|
| GET | `/` | 列表 `ReportItem[]`，参数 `type, status, patientId, cohortId, deptId, q` |
| GET | `/{id}` | 详情 |
| POST | `/` | 创建 |
| PUT | `/{id}` | 编辑（草稿） |
| DELETE | `/{id}` | 软删 |
| POST | `/{id}/_submit-review` | 提交审核 |
| POST | `/{id}/_approve` | 审核通过 |
| POST | `/{id}/_reject` | 退回（含 comment） |
| POST | `/{id}/_publish` | 发布 |
| POST | `/{id}/_archive` | 归档 |
| POST | `/{id}/_new-version` | 生成新版本 |
| GET | `/{id}/audit-events` | 审核流水 |
| POST | `/{id}/_download` | 下载（计数 +1） |
| GET | `/{id}/_pdf` | 导出 PDF |

**Messages** `/api/v1/messages`：

| Method | Path | 说明 |
|---|---|---|
| GET | `/` | 列表，参数 `category, status, priority, q` |
| GET | `/{id}` | 详情 |
| POST | `/{id}/_read` | 标记已读 |
| POST | `/_read-all` | 全部已读 |
| POST | `/{id}/_archive` | 归档 |
| DELETE | `/{id}` | 删除 |
| GET | `/_unread-count` | 各 category 未读数 |

**Audit** `/api/v1/audit`：

| Method | Path | 说明 |
|---|---|---|
| GET | `/logs` | 列表 `AuditLogEntryExtended[]`，参数 `category, action, userId, resourceType, resourceId, patientId, result, highRisk, from, to, traceId, q` |
| GET | `/logs/{id}` | 详情 |
| POST | `/logs/_export` | 导出 CSV |
| GET | `/categories` | 类别字典 |

---

### 2.10 系统配置 / 驾驶舱 / 监控

涉及前端 type：`SystemSettings`（含 llm/embedding/smtp/sms/password/security/backup/system）、`AvailableLLM`、`MonitoringData`、`ConnectorSyncRate`、`TimeSeriesPoint`、`MetricSeries`、`MonitorAlert`、`CockpitDirectorData`、`CockpitHospitalData`、`CockpitOperationsData`。

#### 2.10.1 SysConfig（`sys_config` 新表，KV + 分类）

```sql
CREATE TABLE sys_config (
  id          BIGINT       PRIMARY KEY,
  tenant_id   BIGINT       NOT NULL DEFAULT 1,
  scope       VARCHAR(32)  NOT NULL,    -- llm/embedding/smtp/sms/password/security/backup/system
  key         VARCHAR(64)  NOT NULL,
  value_json  JSONB        NOT NULL,
  encrypted   BOOLEAN      NOT NULL DEFAULT FALSE,
  description TEXT,
  updated_by  BIGINT,
  updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  CONSTRAINT ck_sys_config_scope CHECK (scope IN (
    'llm','embedding','smtp','sms','password','security','backup','system'))
);
CREATE UNIQUE INDEX uk_sys_config_scope_key ON sys_config(scope, key, tenant_id);
```

DTO：以 `SystemSettings` 整体形状返回，service 层根据 scope 聚合 jsonb 装配。

#### 2.10.2 LlmEndpoint（`sys_llm_endpoint` 新表）

前端：`AvailableLLM`。

```sql
CREATE TABLE sys_llm_endpoint (
  id                BIGINT       PRIMARY KEY,
  code              VARCHAR(64)  NOT NULL,
  name              VARCHAR(128) NOT NULL,
  provider          VARCHAR(32)  NOT NULL,
  endpoint          VARCHAR(512) NOT NULL,
  context_len       INTEGER      NOT NULL,
  gpu_count         INTEGER,
  gpu_type          VARCHAR(64),
  avg_latency_ms    INTEGER,
  tps               INTEGER,
  qps_7d            INTEGER,
  status            VARCHAR(16)  NOT NULL DEFAULT 'standby',
  is_default        BOOLEAN      NOT NULL DEFAULT FALSE,
  health_checked_at TIMESTAMPTZ,
  note              TEXT,
  created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  CONSTRAINT ck_sys_llm_status CHECK (status IN ('active','standby','inactive'))
);
CREATE UNIQUE INDEX uk_sys_llm_code ON sys_llm_endpoint(code);
```

#### 2.10.3 SsoProvider / SmsTemplate / BackupHistory

```sql
CREATE TABLE sys_sso_provider (
  id           BIGINT       PRIMARY KEY,
  code         VARCHAR(32)  NOT NULL,
  name         VARCHAR(64)  NOT NULL,
  enabled      BOOLEAN      NOT NULL DEFAULT FALSE,
  domain       VARCHAR(128),
  config_json  JSONB,
  bound_users  INTEGER      NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX uk_sys_sso_code ON sys_sso_provider(code);

CREATE TABLE sys_sms_template (
  id          BIGINT       PRIMARY KEY,
  code        VARCHAR(64)  NOT NULL,
  name        VARCHAR(128) NOT NULL,
  channel     VARCHAR(32),
  target      VARCHAR(128),
  body        TEXT,
  enabled     BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX uk_sys_sms_code ON sys_sms_template(code);

CREATE TABLE sys_backup_history (
  id           BIGINT       PRIMARY KEY,
  occurred_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  size_mb      BIGINT,
  duration_sec INTEGER,
  status       VARCHAR(16)  NOT NULL,
  error_message TEXT,
  CONSTRAINT ck_sys_backup_status CHECK (status IN ('success','warning','failed'))
);
CREATE INDEX idx_sys_backup_history_occurred ON sys_backup_history(occurred_at DESC);
```

#### 2.10.4 Cockpit（驾驶舱聚合视图）

前端三个驾驶舱 type（DirectorData / HospitalData / OperationsData）字段极多（30-50 字段/视图），全部是**聚合 / 派生指标**。后端方案：

- **不建独立表**，由 endpoint 实时计算或拉物化视图
- 重指标走 PG **物化视图**，凌晨刷新 + Redis 缓存 5min
- 监控数据（`MonitoringData`、`cpu/memory/disk/jvm/gpu/db/redis` 等）由 `ai-engine` / Prometheus / `business-app` 拉取，非业务库存储

物化视图骨架：

```sql
CREATE MATERIALIZED VIEW mv_cockpit_director AS
SELECT
  (SELECT count(*) FROM prescription_review WHERE created_at::date = current_date) AS today_review,
  (SELECT count(*) FROM prescription_review WHERE date_trunc('month', created_at) = date_trunc('month', current_date)) AS month_review,
  -- … 余下指标
  now() AS refreshed_at;

CREATE MATERIALIZED VIEW mv_cockpit_hospital AS SELECT /* … */;
CREATE MATERIALIZED VIEW mv_cockpit_operations AS SELECT /* … */;

-- 每天凌晨 2 点定时 REFRESH MATERIALIZED VIEW
```

> 字段级映射：每个 `CockpitDirectorData.xxx`、`CockpitHospitalData.xxx`、`CockpitOperationsData.xxx` 都对应物化视图的一列或一段聚合 jsonb。考虑到驾驶舱字段繁多且会持续演进，**首版以 endpoint 聚合 + Redis 缓存为主**，DTO 形状严格遵循前端 type 不变。

字段语义参考 mock：`frontend/src/mock/cockpit.ts`。后端按指标分组实现 service：`CockpitDirectorService / CockpitHospitalService / CockpitOperationsService`，每个方法返回前端对应的子结构。

#### 2.10.5 Cockpit 数据源 + 聚合 SQL 总览

> [v2 修订] 第二遍审计发现驾驶舱大量字段**没有明确数据源**（财务、HIS 床日、HIS 业务量、合规、安防等）。本节补全所有 Cockpit 字段的来源 + 聚合 SQL + 刷新策略 + 缺失处理。

**统一响应 envelope**：

```ts
{
  asOf: string;          // ISO 8601 + offset，本快照对应的业务时间（如 today, 月末）
  generatedAt: string;   // ISO 8601 + offset，本快照生成时间
  data: { ... };         // 真实业务数据
}
```

##### A. 数据源分类

| 来源类型 | 表 / 视图 | 接入方式 |
|---|---|---|
| 业务库 mv（物化视图） | `mv_cockpit_director` / `mv_cockpit_hospital` / `mv_cockpit_operations` | Cron 每小时 REFRESH + Redis 60s 缓存 |
| 业务库实时表 | `prescription_review` / `agent_execution` / `cdr_patient` | 实时 COUNT，按需 Redis 缓存 |
| 业务库 T+1 聚合表 | `agent_daily_stat` / `skill_daily_stat` | 夜间 02:00 写入 |
| HIS 镜像表（connector 接入） | `cdr_bed_day_stat` / `cdr_ward_status_daily` / `cdr_business_volume_daily` | connector_source 拉取 + Mapping 落库 |
| 财务系统镜像（connector 接入） | `cdr_finance_drug_revenue` / `cdr_finance_drug_ratio` / `cdr_inventory_turnover` | connector_source 拉取 + Mapping 落库 |
| Prometheus | — | business-app proxy query，**不落业务库** |
| 合规 / 安防系统 | `cdr_compliance_event` / `sys_security_event_mirror` | connector_source 拉取 |

##### B. CockpitDirector（药学总监视图）字段映射

| 字段 | 数据源 | 聚合 SQL（草稿） | 刷新策略 | 缺失处理 |
|---|---|---|---|---|
| `todayReview` | `prescription_review` | `SELECT count(*) FROM prescription_review WHERE created_at::date = current_date` | 实时 + Redis 60s | 0 |
| `monthReview` | `prescription_review` | `WHERE date_trunc('month', created_at) = date_trunc('month', current_date)` | mv 小时刷新 | 0 |
| `interceptRate` | `prescription_review` | `(count(*) FILTER (WHERE review_status='intercepted'))::numeric / NULLIF(count(*),0)` | 实时算（不物化） | 显示 N/A |
| `savedCostYuan` | `prescription_review` + `sys_config` | `count(intercepted) × (sys_config WHERE key='average_intercept_save_yuan')::int` | 实时 | 0 |
| `monthAdrCount` | `adr_report` | `WHERE date_trunc('month', occurred_at) = date_trunc('month', current_date)` | mv | 0 |
| `monthAdrTrend` | `adr_report` | 按月 group 近 12 月 | mv | 空数组 |
| `agentDispatch7d` | `agent_daily_stat` | 近 7 日 SUM(invocations) | T+1 | 空数组 |
| `agentRanking` | `agent_daily_stat` | TOP 10 by invocations desc | T+1 | 空数组 |
| `riskDistribution` | `cdr_patient_ext.risk_level` | `count(*) GROUP BY risk_level` | mv | 全 0 |

##### C. CockpitHospital（医院级视图）字段映射

| 字段 | 数据源 | 备注 |
|---|---|---|
| `finance.monthDrugRevenueWan` | `cdr_finance_drug_revenue`（**外部接入**） | connector_source vendor='finance'；SUM(revenue_cents) of month / 100000000 |
| `finance.drugRatioPct` | `cdr_finance_drug_ratio` | drug_revenue / total_revenue |
| `finance.drugConsumablesRatio` | `cdr_finance_drug_ratio` | (drug + consumables) / total |
| `finance.centralizedReplaceRate` | `cdr_finance_drug_revenue` | 集采品种金额 / 同品种总金额 |
| `finance.inventoryTurnDays` | `cdr_inventory_turnover` | (期末库存金额 × 周期天数) / 周期销售金额 |
| `finance.nearExpiryValueWan` | `cdr_inventory_turnover` | 近效期（< 6 月）金额求和 |
| `ops.bedOccupancyPct` | `cdr_ward_status_daily`（**外部接入**） | 当日占用床位 / 总开放床位 |
| `ops.avgLosDay` | `cdr_encounter` | AVG(length_of_stay_days) of recent 30d 出院 |
| `ops.icuPatients` | `cdr_ward_status_daily` | 床位标签 'icu' 占用数 |
| `ops.dischargeToday` | `cdr_encounter` | `WHERE discharged_at::date = current_date` |
| `ops.admissionToday` | `cdr_encounter` | `WHERE admitted_at::date = current_date` |
| `todayExtra.surgeryCount` | `cdr_business_volume_daily`（**外部接入**） | source='his_surgery' |
| `todayExtra.erVolume` | `cdr_business_volume_daily` | source='his_er' |
| `todayExtra.clinicVolume` | `cdr_business_volume_daily` | source='his_clinic' |
| `todayExtra.drugTurnoverDays` | 同 `inventoryTurnDays`，或财务定义不同时拆分 | 待 ADR-21 决策 |
| `compliance.*`（抗菌、麻精、特殊病种等合规率） | `cdr_compliance_event`（**外部接入**） | source='compliance_system' |
| `wardBedHeat.*` | `cdr_ward_status_daily` | 按 ward_code group |
| `securityEvents.*` | `sys_security_event_mirror`（**外部接入**） | source='soc' or 自建 |
| `benchmark.*` | 国家 / 区域基准库（**外部接入**） | source='benchmark' |

> 外部接入字段：缺失时**显示 N/A**（不扣除卡片），同时在 `sys_alert` 写入 `level='warning', component='cockpit', message='data source X stale'`。

##### D. CockpitOperations（运营视图）字段映射

| 字段 | 数据源 | 备注 |
|---|---|---|
| `agent.totalRuns / successRate / p95LatencyMs` | `agent_daily_stat` | T+1 |
| `skill.totalCalls / errorRate` | `skill_daily_stat` | T+1 |
| `kb.searches / hits / hitRate` | `knowledge_search_log` | 实时 GROUP BY date |
| `connector.upRate / lagSec` | `connector_source` + `raw_event` | lagSec：**业务库 query** `MAX(now() - raw_event.received_at) FROM raw_event WHERE connector_id = ?`，**不走 Prometheus** |
| `connector.dailySyncTrend7d` | `connector_event_log` | **实时聚合**，不物化 |
| `infra.gpu / cpu / mem` | Prometheus | proxy 查询 |

##### E. 物化视图刷新调度

```sql
-- Spring @Scheduled cron='0 0 * * * ?'  每小时
REFRESH MATERIALIZED VIEW CONCURRENTLY mv_cockpit_director;
REFRESH MATERIALIZED VIEW CONCURRENTLY mv_cockpit_hospital;
REFRESH MATERIALIZED VIEW CONCURRENTLY mv_cockpit_operations;

-- 凌晨 02:00 全量 + connector 外部数据增量
```

##### F. 外部数据 connector 镜像表 DDL

```sql
CREATE TABLE cdr_finance_drug_revenue (
  id              BIGINT      PRIMARY KEY,
  stat_date       DATE        NOT NULL,
  dept_id         BIGINT,
  drug_id         BIGINT,
  drug_category   VARCHAR(64),
  revenue_cents   BIGINT      NOT NULL,
  is_centralized  BOOLEAN     NOT NULL DEFAULT FALSE,
  source_system   VARCHAR(32) NOT NULL DEFAULT 'his_finance',
  ingested_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (stat_date, dept_id, drug_id)
);

CREATE TABLE cdr_finance_drug_ratio (
  id                   BIGINT      PRIMARY KEY,
  stat_date            DATE        NOT NULL,
  total_revenue_cents  BIGINT      NOT NULL,
  drug_revenue_cents   BIGINT      NOT NULL,
  consumables_revenue_cents BIGINT NOT NULL,
  source_system        VARCHAR(32) NOT NULL DEFAULT 'his_finance',
  ingested_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (stat_date)
);

CREATE TABLE cdr_inventory_turnover (
  id                   BIGINT      PRIMARY KEY,
  stat_date            DATE        NOT NULL,
  drug_id              BIGINT,
  stock_value_cents    BIGINT      NOT NULL,
  near_expiry_value_cents BIGINT   NOT NULL DEFAULT 0,
  turnover_days        NUMERIC(8,2),
  source_system        VARCHAR(32) NOT NULL DEFAULT 'his_inventory',
  ingested_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (stat_date, drug_id)
);

CREATE TABLE cdr_ward_status_daily (
  id              BIGINT      PRIMARY KEY,
  stat_date       DATE        NOT NULL,
  ward_code       VARCHAR(32) NOT NULL,
  ward_name       VARCHAR(128),
  total_beds      INTEGER     NOT NULL,
  occupied_beds   INTEGER     NOT NULL,
  icu_beds        INTEGER     NOT NULL DEFAULT 0,
  icu_occupied    INTEGER     NOT NULL DEFAULT 0,
  source_system   VARCHAR(32) NOT NULL DEFAULT 'his',
  ingested_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (stat_date, ward_code)
);

CREATE TABLE cdr_business_volume_daily (
  id              BIGINT      PRIMARY KEY,
  stat_date       DATE        NOT NULL,
  metric_code     VARCHAR(32) NOT NULL,   -- 'surgery' / 'er' / 'clinic' / 'drug_turnover'
  metric_value    NUMERIC(20,2) NOT NULL,
  source_system   VARCHAR(32) NOT NULL DEFAULT 'his',
  ingested_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (stat_date, metric_code)
);

CREATE TABLE cdr_compliance_event (
  id              BIGINT      PRIMARY KEY,
  occurred_at     TIMESTAMPTZ NOT NULL,
  event_type      VARCHAR(64) NOT NULL,    -- 'antibiotic_violation' / 'narcotics_audit' / ...
  patient_id      BIGINT,
  dept_id         BIGINT,
  detail_json     JSONB       NOT NULL DEFAULT '{}'::jsonb,
  source_system   VARCHAR(32) NOT NULL,
  ingested_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_compliance_event_date ON cdr_compliance_event(occurred_at DESC);

CREATE TABLE sys_security_event_mirror (
  id              BIGINT      PRIMARY KEY,
  occurred_at     TIMESTAMPTZ NOT NULL,
  event_type      VARCHAR(64) NOT NULL,
  severity        VARCHAR(16) NOT NULL CHECK (severity IN ('info','warning','critical')),
  source_system   VARCHAR(32) NOT NULL,
  detail_json     JSONB       NOT NULL DEFAULT '{}'::jsonb,
  ingested_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

##### G. 缺失数据策略

- **可外部接入但当前未接**：先建表占位，所有 mv 字段 `COALESCE(value, 0)` 或 DTO 输出 `null`；前端按 `null` 显示 "N/A"
- **必接但失败**：connector 状态 status='down' → 写 `sys_alert` → 卡片显示 "数据源异常"
- **永久无来源**：去掉该 mock 字段（前端 type 待清理）

#### 2.10.6 MonitoringData

**不进业务库**：由 Prometheus + Node Exporter + JVM Micrometer 收集，business-app 提供 `GET /api/v1/monitoring/snapshot` 代理 Prometheus query，DTO 拼成 `MonitoringData` 形状返回。

GPU 数据由 ai-engine 暴露 `/internal/gpu-status`，business-app 调用拼装。

#### 2.10.7 API endpoints

`/api/v1/system`：

| Method | Path | 说明 |
|---|---|---|
| GET | `/settings` | `SystemSettings`（一次性聚合返回） |
| PUT | `/settings/llm` | 编辑 llm 配置 |
| PUT | `/settings/embedding` | embedding |
| PUT | `/settings/smtp` | smtp |
| PUT | `/settings/sms` | sms |
| PUT | `/settings/password` | 密码策略 |
| PUT | `/settings/security` | 安全策略 |
| PUT | `/settings/backup` | 备份策略 |
| POST | `/settings/llm/_test` | 联通测试 |
| POST | `/settings/smtp/_test` | 发测试邮件 |
| POST | `/settings/backup/_run-now` | 立即备份 |
| GET | `/settings/llm/endpoints` | `AvailableLLM[]` |
| POST | `/settings/llm/endpoints` | 创建 |
| PUT | `/settings/llm/endpoints/{id}` | 编辑 |
| DELETE | `/settings/llm/endpoints/{id}` | 删除 |
| POST | `/settings/llm/endpoints/{id}/_set-default` | 设为默认 |
| GET | `/settings/sso-providers` | SSO 列表 |
| PUT | `/settings/sso-providers/{code}` | 编辑 |
| GET | `/settings/sms-templates` | SMS 模板 |
| GET | `/settings/backup/history` | `BackupHistory[]` |

`/api/v1/monitoring`：

| Method | Path | 说明 |
|---|---|---|
| GET | `/snapshot` | `MonitoringData` |
| GET | `/connector-rates` | `ConnectorSyncRate[]` |
| GET | `/alerts` | `MonitorAlert[]` |
| POST | `/alerts/{id}/_ack` | 确认 |
| POST | `/alerts/{id}/_resolve` | 解决 |

`/api/v1/cockpit`：

| Method | Path | 说明 |
|---|---|---|
| GET | `/director` | `CockpitDirectorData` |
| GET | `/hospital` | `CockpitHospitalData` |
| GET | `/operations` | `CockpitOperationsData` |
| POST | `/_refresh` | 触发物化视图刷新（admin） |

---

## 第 3 章 · 实体关系图（ER）

### 3.1 IAM 域

```
iam_user (1) ──< iam_user_role >── (N) iam_role ──< iam_role_permission >── (N) iam_permission
   │                                       │
   │                                       └── iam_role_change_log
   │
   ├──< iam_user_dept >── iam_dept ── iam_dept_ext ── iam_dept_stat (PK: dept_id+date)
   ├── iam_user_ext (1:1)
   ├── iam_user_certificate (1:N)
   ├── iam_user_token (1:N)
   ├── iam_user_binding (1:N)
   ├── iam_user_session (1:N)
   ├── iam_user_login_history (1:N)
   └── iam_user_preference (1:1)
```

### 3.2 CDR 域

```
cdr_patient ── cdr_patient_ext (1:1)
   │
   ├─< cdr_encounter (1:N，每次住院一条)
   │      │
   │      └─< cdr_progress_note / cdr_surgery / cdr_intake_output
   │
   ├─< cdr_condition (诊断；category in primary/secondary/admission/discharge/past/chronic)
   ├─< cdr_medication_request ──< cdr_medication_administration
   ├─< cdr_observation (lab / vital_sign / imaging / social / exam)
   ├─< cdr_allergy_intolerance
   ├─< cdr_diagnostic_report (imaging / 综合)
   └─< cdr_microbiology
```

### 3.3 Workbench 域

```
wb_todo_task (统一 inbox，ref_resource_type/id 指向具体业务表)
   │
   ├── prescription_review ←─ cdr_medication_request
   ├── monitoring_task ←─ cohort
   ├── adr_report ←─ cdr_medication_request
   ├── discharge_education ←─ cdr_encounter
   └── wb_execution_batch (聚合 agent_execution)
```

### 3.4 Cohort 域

```
cohort ──< cohort_member (patient 快照) ── cdr_patient
   │
   └──< cohort_subscription (用户订阅)
```

### 3.5 Agent 域

```
agent ── agent_version (1:N，pointer current_version_id) ──< agent_skill_ref ── skill
   │            │
   │            └── prompt_template_version ↗ (prompt_template_id)
   │
   ├──< agent_trigger_rule
   ├──< agent_daily_stat (PK: agent_id+date)
   ├──< agent_execution (分区) ──< agent_execution_step
   │           │
   │           └──< skill_invocation
   └── agent_group ──< agent_group_node / agent_group_edge
```

### 3.6 Prompt / Skill 域

```
prompt_template ── prompt_template_version (current_version_id)
       │
       └──< prompt_test_case

skill ──< skill_invocation ──→ agent_execution_step
```

### 3.7 Knowledge 域

```
knowledge_base ──< knowledge_document ──< knowledge_chunk (含 vector(1024))
       │
       └── knowledge_search_log (分区，统计用)
```

### 3.8 Connector 域

```
connector_source ──< raw_event (分区)
       │      └──< connector_event_log (分区)
       │
       └──< connector_mapping ──< connector_mapping_field
                  │           ──< connector_mapping_version
                  │
                  ↓ 使用
            connector_dictionary ──< connector_dictionary_entry

connector_import_task ──< connector_import_event
```

### 3.9 报告 / 消息 / 审计

```
rpt_report ──< rpt_audit_event
   │
   └── references_json (JSONB inline)

msg_message ──< msg_message_resource

audit_log (分区) ── 横切所有写操作
notification (V12) ── 多通道发送侧
domain_event (V11，分区) ── 内部事件总线
```

### 3.10 系统配置 / 驾驶舱

```
sys_config (KV，按 scope 聚合成 SystemSettings)
sys_llm_endpoint
sys_sso_provider
sys_sms_template
sys_backup_history

mv_cockpit_director / mv_cockpit_hospital / mv_cockpit_operations (物化视图，凌晨刷新 + Redis 缓存)

MonitoringData → Prometheus + ai-engine /internal/gpu-status 代理
```

---

## 第 4 章 · 待决策项（ADR 候选）

| # | 决策点 | 建议 | 理由 |
|---|---|---|---|
| D1 | Patient 子结构（surgery / progress_note / intake_output / microbiology）：塞 `extension_json` 还是独立子表？ | **独立子表**（cdr_surgery / cdr_progress_note / cdr_intake_output / cdr_microbiology） | 列表 + 时间序列建独立子表，便于按时间筛选 / 索引；轻量字段（紧急联系人、社会史、月经史等）放 `cdr_patient_ext` 或 `extension_json` |
| D2 | Cockpit 三视图聚合策略 | **物化视图 + Redis 5min 缓存**，凌晨 02:00 刷新 | 字段密度高、读多写少，物化视图减重；首版可先用 endpoint 聚合 + Redis |
| D2.1 | Cockpit 业务监控指标（GPU / CPU / 网络） | 走 **Prometheus**，business-app 代理 | 业务库不存基础设施监控，避免高频写入压垮 PG |
| D3 | 智能体 dailyStat | 独立聚合表 `agent_daily_stat`（PK: agent_id + date），定时任务夜间聚合 | 实时算高频时延高；T+1 足够 |
| D4 | 字典软枚举：`sys_dict` + `sys_dict_entry` 通用结构 vs 各域独立 enum 字符串 | **各域独立字符串 + CHECK 约束** | 过早抽象 sys_dict 会引入"配置即数据"的复杂度，且 CHECK 已能保证一致性；只有真正"业务可配置"枚举（如审方拒绝原因）才进 sys_dict（后续 ADR）|
| D5 | 前端 RoleItem.id 是 string、DB iam_role.id 是 BIGINT | DTO 输出时用 `code` 作为 `id`；同时返回 `internalId` 给后端联动 | 兼容前端契约；前端只识别 code |
| D6 | `Message` vs `Notification` | 保留两表：`notification`（V12，发送侧、多通道、状态机）、`msg_message`（收件箱、富资源 link） | 关注点分离；notification 跑 outbox 重试，msg_message 给前端展示 |
| D7 | PrescriptionReview 与 medication_request 关系 | 1:1 强绑定 `medication_request_id`；DTO 输出 drugName/dosage 由 join 拼装 | 已在 V7 设计中固定 |
| D8 | Patient 360 `GET /patients/{id}` 一次返回所有子结构是否太重？ | 子结构按需 GET（已设计独立 endpoint），`GET /patients/{id}` 只返回病案首页 + 当前 encounter + 概要 | 前端按 tab 懒加载 |
| D9 | CohortRule jsonb 存储 vs 拆 condition 表 | jsonb（`filter_json`）+ `cohort_rule_condition` 子表两套 | 规则求值用 jsonb；条件级权限 / 索引 / 版本 diff 用子表（**首版只做 jsonb**，子表二期）|
| D10 | Mapping `fields[]` 整体 PUT 还是逐字段 PATCH | **整体替换 + 服务端生成 version diff** | 简化 API；前端编辑器整体提交 |
| D11 | Audit 日志写入路径 | AOP 切面 + Spring `@AuditLog` 注解，落 `audit_log`（分区）；高风险动作同时写 `domain_event` 触发实时告警 | 已写入 CLAUDE.md |
| D12 | 软枚举值演进（如新增 `task_type`） | CHECK 约束 + Flyway 迁移修改 CHECK；前端 type union 同步更新 | 演进显式可追溯 |
| D13 | **[v2]** Patient.vitals.bmi 是否入库？ | **不入库**，DTO 接口实时算 `weight_kg / (height_cm/100)^2`，避免双写一致性问题 | 派生字段不入库；同理 age / ageUnit |
| D14 | **[v2]** Agent KPI / acceptanceRate / invocations7d 派生策略 | **物化 `agent_daily_stat` T+1**，按 agent_id+stat_date PK；查询时 SUM 累加近 7 天 | 实时 COUNT 高延迟；T+1 足够 |
| D15 | **[v2]** Cohort.memberCount / riskDistribution 派生策略 | **静态群组**：写入时落 `cohort_snapshot` 快照；**动态群组**：每次 refresh 写入 snapshot；查询走 snapshot 不实时跑规则 | 大群组实时跑规则会超时 |
| D16 | **[v2]** Skill KPI 派生策略 | **物化 `skill_daily_stat`** | 与 D14 一致 |
| D17 | **[v2]** Cockpit 全指标缓存层级 | 物化视图（mv_cockpit_*） + Redis 60s 缓存 + cron 每小时 REFRESH，凌晨 02:00 全量 | 字段密度高、读多写少 |
| D18 | **[v2]** Patient.aiAlerts count 派生策略 | **实时 COUNT**（不物化），加索引 `idx_agent_exec_patient_status` | 写多读少，物化收益低 |
| D19 | **[v2]** interceptRate / 拦截率派生策略 | **接口实时算** `intercepted/total`，不入库 | 简单两个 count，无需物化 |
| D20 | **[v2]** savedCostYuan 派生策略 | **物化派生**：拦截/退改的处方数 × 平均节省单价；单价来源 `sys_config` key='average_intercept_save_yuan' | 单价可配，不写死代码 |
| D21 | **[v2]** 驾驶舱外部数据（财务 / HIS / 合规 / 安防）接入策略 | 通过 `connector_source` 拉取 → 落 CDR / sys 镜像表 → mv_cockpit_* 聚合；缺失数据显示 N/A + 写 sys_alert | 与 connector 体系一致，不绕路 |
| D22 | **[v2]** MonitorAlert 存储 | **业务库建 `sys_alert` 表**，从 Prometheus webhook 注入告警 + ack/resolve 走业务库 | 告警生命周期需持久化，纯 Prom 不够 |

> [v2 修订] 新增 ADR D13–D22，共 22 个决策点。

> [v3 修订] 新增 ADR D23–D30（HIS 集成 / 三方签字 / 回写兜底 / NMPA 上报 / 用户双源 / 加收规则 / 病程模板 / 证据归档），共 30 个决策点。

| # | 决策点 | 建议 | 理由 |
|---|---|---|---|
| D23 | **[v3]** HIS 厂商适配策略：绑死单一厂商 vs 通用矩阵 + adapter 模式 | **通用矩阵 + adapter 模式**：抽象 `IHisConnector` / `INmpaConnector` / `ISsoConnector` 接口，每个厂商一个 adapter 实现类（运行期通过 `connector_source.adapter_class` 反射加载，编译期可被信创 profile 替换）。先按 HL7 v2 + FHIR R4 + REST + WebService 通用协议矩阵设计；东软 / 卫宁 / 嘉和 / 海泰 / 自研 各一个 adapter。 | 私有化部署每家医院 HIS 不同，绑死厂商会导致代码分叉；通过 adapter 接口隔离协议细节，业务层不感知。 |
| D24 | **[v3]** 三方签字凭证方案：CA 数字证书 vs SSO 票据 + 时间戳哈希 | **SSO 票据 + SHA-256 时间戳哈希**：用户登录 → 院内 SSO（CAS / OAuth2 / OIDC / AD-LDAP）颁发 token → 签字 API 携带 token → 后端验证 token + `sign_hash = SHA-256(token + payload_canonical + iso_ts)` → 票据原文 AES-256-GCM 加密保留 30 天 + hash 永久保留。 | CA 采购贵 + 部署复杂 + 医院侧用户教育成本高；SSO 票据 + 哈希在合规性（医保抽查）上等效，且与现有 SSO 体系天然集成。30 天票据原文保留覆盖大部分实时抽查窗口，30 天后靠 hash + audit_log 时间链保证不可篡改。 |
| D25 | **[v3]** HIS / NMPA / 省药监回写失败兜底策略 | **outbox 模式 + 5 次指数退避重试 + 死信告警**：所有"我们 → 外部系统"写动作在业务事务内 INSERT `connector_push_log(status='queued')`；独立 worker 异步消费；重试退避 1min / 5min / 30min / 2h / 12h；5 次失败 → `status='dead'` + `sys_alert` + 邮件 / 钉钉 / 工单告警 + admin 端手动重试 / 标记已处理。 | 医院网络环境复杂、HIS 重启 / 维护窗口频繁；任何回写失败都不能丢，必须自动重试 + 人工兜底。outbox 保证业务事务与外部推送解耦，不阻塞主流程。 |
| D26 | **[v3]** NMPA / 省药监上报数据脱敏策略 | **脱敏 + 保留**：去除 `name / phone / id_card / address`；保留 `gender / age_group ('0-17' / '18-44' / '45-64' / '65+') / weight_kg / drug_info / reaction_info / outcome / reporter_hospital`；脱敏由 `AdrPayloadSanitizer` 服务统一执行，结果写入 `adr_external_submission.submission_payload`。 | 国家药品监督管理局上报要求最小必要原则；姓名 / 联系方式 / 身份证 / 详细地址不属于药品安全分析必要数据，按《个人信息保护法》必须去除；年龄段而非生日同理。 |
| D27 | **[v3]** 用户 / 科室双源管理策略（HIS 同步 vs 本地维护） | **行级 source + 字段级 editable_locally**：`iam_user.source ∈ ('his_sync','manual','ad_ldap')`；同一行可同时承载"HIS 同步字段"（name / employee_no / dept_id / title 不可本地编辑）与"本地补充字段"（mfa / preferences / bindings 始终可编辑）。HIS 删除某用户 → `deleted_at` + 清会话，不物理删；HR 复用同 employee_no 时 reactivate。 | 部分医院 HIS 用户主数据全，部分医院只能 AD-LDAP 同步，部分医院药学部独立加用户；行级 source + 字段级 editable_locally 同时满足。本地 MFA / 偏好独立于 HIS 同步，避免 HIS 同步覆盖。 |
| D28 | **[v3]** 15 元加收"一床一日一笔"幂等实现策略 | **DB 唯一约束 + 触发器双校验**：`billing_charge` 表 `UNIQUE (encounter_id, charge_date, charge_type)` 兜底；业务层在写入前 SELECT 近 30 天 SUM(amount_cents) 并校验：30 天累计 ≤ 9000 分（住院 < 30 天）或 ≤ 15000 分（住院 ≥ 30 天）；超额则不 INSERT，写 sys_alert。 | 医保规则刚性（30 天 ≤ 90 / 总累计 ≤ 150），任何重复加收都会被抽查否决并扣分；DB 级唯一约束是最强幂等保证，业务层校验仅作 UX 提示。 |
| D29 | **[v3]** 病程回写模板化策略 | **`note_template_code` 引用 `sys_config` 内置模板 + `note_render_vars` JSONB 保存渲染变量快照**：首版内置 5-10 个模板（抗菌药物审方建议、PIVAS 配置审核、TDM 解读、药物相互作用警示、患者用药教育、ADR 报告摘要、出院用药交代 等）；模板版本化（与 prompt 版本化机制对齐）；渲染快照便于 5 年后取证时还原。 | 病程记录是医保抽查证据，必须格式规范、内容齐全、可追溯；模板化降低药师工作量同时保证合规。 |
| D30 | **[v3]** 医保抽查证据包归档与保留 | **保留 5 年（医保规定）+ 对象存储归档**：每个 `signoff_complete` 处方自动生成 evidence_bundle（JSON envelope + 关联资源），打包为 zip 归档到 MinIO（开发环境）或 OSS（生产）；`billing_charge.evidence_bundle_uri` 记录位置；`evidence_retention_until` 设为 charge_date + 5 年；定时任务在 retention_until 之后才允许冷归档 / 删除。 | 医保规定医疗服务证据保留至少 5 年；对象存储成本低 + 可灰度恢复；JSON envelope + zip 双形态便于医保人员检索（json）或离线提交（zip）。 |

> [v3 修订] 新增 ADR D23–D30，全部围绕 HIS 深度集成。

---

## 第 5 章 · 实施分期（B1–B7）

> 继承 audit 报告分批结构；每批补充 Controller / DTO / Flyway 文件号。Flyway 接续 V14，从 **V15** 起。

### B1 · IAM 与基础（解决登录、用户管理、权限模型）

**Flyway**：
- `V15__iam_user_ext.sql`：iam_user_ext / iam_user_certificate / iam_user_token / iam_user_binding / iam_user_session / iam_user_login_history / iam_user_preference
- `V16__iam_role_perm_extend.sql`：iam_permission 加 category/group_name/risk；iam_role 加 status；iam_role_change_log
- `V17__iam_dept_ext.sql`：iam_dept_ext / iam_dept_stat

**Controller**（包 `cn.chocwell.inpatient.iam.controller`）：
- `AuthController`（login/logout/refresh/me）
- `UserController`（CRUD + reset/disable/enable/sessions）
- `ProfileController`（profile/password/mfa/tokens/sessions/bindings）
- `PreferenceController`（get/put）
- `RoleController`、`PermissionController`、`DepartmentController`

**DTO**：
- `LoginRequest / LoginResponse / UserDTO / UserListVO / UserCreateRequest / UserUpdateRequest`
- `UserProfileDTO / ChangePasswordRequest / TokenCreateRequest / TokenVO / SessionVO`
- `PreferencesDTO`
- `RoleDTO / RoleCreateRequest / RoleChangeLogVO`
- `PermissionDTO`
- `DepartmentDTO / DepartmentTreeVO / DeptStatVO`

### B2 · CDR 患者数据骨架

**Flyway**：
- `V18__cdr_patient_ext.sql`：cdr_patient_ext + cdr_condition.category CHECK 扩展 + cdr_medication_request 加 med_type
- `V19__cdr_clinical_sub.sql`：cdr_microbiology / cdr_progress_note / cdr_surgery / cdr_intake_output
- `V20__cdr_observation_indexes.sql`（panel/sampleType 索引）

**Controller**（包 `cn.chocwell.inpatient.cdr.controller`）：
- `PatientController`（list / detail / search / 子资源 endpoints / tag）
- `EncounterController`
- `MedicationController`、`LabController`、`MicrobiologyController`、`ImagingController`、`ProgressNoteController`、`SurgeryController`、`IntakeOutputController`
- `PatientAgentRunController`

**DTO**：
- `PatientDTO`（完整聚合）、`PatientListVO`（轻量）、`PatientQueryRequest`
- `EncounterDTO`
- `PatientDiagnosisDTO`、`PatientMedicationDTO`
- `LabPanelDTO / LabItemDTO`
- `MicrobiologyDTO`、`ImagingDTO`、`ProgressNoteDTO`、`SurgeryDTO`、`IntakeOutputDTO`
- `VitalSignsDTO`
- `PatientAgentRunVO`

### B3 · Workbench 业务任务

**Flyway**：
- `V21__wb_todo_task.sql`：wb_todo_task
- `V22__wb_execution_batch.sql`：wb_execution_batch
- `V23__pres_rev_indexes.sql`：审方查询索引补强

**Controller**（包 `cn.chocwell.inpatient.workbench.controller`）：
- `DashboardController`
- `TodoController`
- `PrescriptionReviewController`
- `MonitoringTaskController`
- `AdrReportController`
- `DischargeEducationController`
- `ExecutionBatchController`

**DTO**：
- `DashboardSummaryDTO`
- `TodoTaskDTO / TodoQueryRequest / TodoActionRequest`
- `PrescriptionReviewDTO / PrescriptionReviewListVO / ReviewActionRequest / AiFindingDTO`
- `MonitoringTaskDTO / MonitoringHandleRequest`
- `AdrReportDTO / AdrCreateRequest`
- `DischargeEducationDTO / DeliverRequest`
- `ExecutionBatchDTO / BatchCreateRequest`

### B4 · Cohort + Agent + Skill + Prompt + Knowledge

**Flyway**：
- `V24__cohort_extend.sql`：cohort 加 risk_distribution_json
- `V25__agent_extend.sql`：agent 加 priority；agent_version 加 status；agent_trigger_rule / agent_daily_stat / agent_skill_ref
- `V26__agent_group_extend.sql`：agent_group_edge + agent_group 加列
- `V27__agent_execution_step_extend.sql`：step 加 step_index/name/tokens/model/notes；agent_execution 加 triggered_by_user_id/error_code
- `V28__skill_extend.sql`：skill 加 category/type/source_system/version/example/doc_url
- `V29__prompt_extend.sql`：prompt_template_version 加 system_prompt/canary_pct + prompt_test_case
- `V30__knowledge_extend.sql`：kb 加 category/total_size_kb/vector_dim/chunk_strategy；kb_doc 加 doc_type/tags；knowledge_search_log（分区）

**Controller**：
- `CohortController`、`AgentController`、`AgentGroupController`、`AgentExecutionController`
- `SkillController`、`PromptController`、`PromptVersionController`、`PromptTestCaseController`
- `KnowledgeBaseController`、`KnowledgeDocumentController`

**DTO**：
- `CohortDTO / CohortQueryRequest / CohortRuleDTO / CohortConditionDTO / CohortRunRequest`
- `AgentDTO / AgentListVO / AgentVersionDTO / AgentTriggerRuleDTO / AgentDailyStatDTO / AgentRunRequest`
- `AgentGroupDTO / AgentGroupNodeDTO / AgentGroupEdgeDTO`
- `AgentExecutionDTO / AgentExecutionDetailDTO / AgentExecutionStepDTO`
- `SkillDTO / SkillTestRequest`
- `PromptTemplateDTO / PromptVersionDTO / PromptTestCaseDTO`
- `KnowledgeBaseDTO / KnowledgeDocumentDTO / KnowledgeSearchRequest`

### B5 · 数据接入完整化（Connector / Mapping / Dictionary / Import / DQ）

**Flyway**：
- `V31__connector_extend.sql`：connector_source 加 resource_types/sync_mode/sync_interval_sec/vendor 列；connector_event_log（分区）
- `V32__mapping_extend.sql`：connector_mapping 加 code/description/test_pass_rate/sample_*；connector_mapping_field；connector_mapping_version
- `V33__import_task.sql`：connector_import_task + connector_import_event

**Controller**（包 `cn.chocwell.inpatient.connector.controller`）：
- `ConnectorController`、`ConnectorEventController`
- `MappingController`、`MappingVersionController`
- `DictionaryController`、`DictionaryEntryController`
- `ImportTaskController`
- `DataQualityController`

**DTO**：
- `ConnectorDTO / ConnectorListVO / ConnectorTestRequest / ConnectorSyncRateVO`
- `MappingRuleDTO / MappingFieldRuleDTO / MappingVersionDTO / MappingTestRequest`
- `DictionaryDTO / DictionaryEntryDTO`
- `ImportTaskDTO / ImportTaskCreateRequest`
- `DataQualitySummaryVO / DataCoverageVO / DataAnomalyVO`

### B6 · 报告 / 消息 / 审计 / 系统配置（系统域）

> [v2 修订] 原 B6 拆为 B6（系统域）+ B7（驾驶舱物化 + 外部数据 + ADR 补全）。

**Flyway**：
- `V34__report.sql`：rpt_report + rpt_audit_event
- `V35__message.sql`：msg_message + msg_message_resource
- `V36__audit_extend.sql`：audit_log 加 category/high_risk/session_id/duration_ms（验证已有 user_agent）
- `V37__sys_config.sql`：sys_config（含 encrypted 标志）+ sys_llm_endpoint + sys_sso_provider + sys_sms_template + sys_backup_history
- `V37b__sys_alert.sql`：**[v2 新增]** sys_alert（替代纯 Prom 存储） + sys_cluster_node（自注册心跳） + sys_license

**Controller**：
- `ReportController`、`ReportVersionController`、`ReportAuditController`
- `MessageController`
- `AuditController`
- `SystemSettingsController`、`LlmEndpointController`、`SsoProviderController`、`SmsTemplateController`、`BackupController`
- `AlertController`、`ClusterController`、`LicenseController` **[v2]**

**DTO**：
- `ReportDTO / ReportListVO / ReportCreateRequest / ReportAuditEventDTO`
- `MessageDTO / MessageRelatedResourceDTO`
- `AuditLogDTO / AuditLogExtendedDTO / AuditQueryRequest`
- `SystemSettingsDTO`（含 llm/embedding/smtp/sms/password/security/backup/system 子结构）
- `LlmEndpointDTO`、`SsoProviderDTO`、`SmsTemplateDTO`、`BackupHistoryDTO`
- `MonitorAlertDTO`（来源 sys_alert，含 ack/resolve 接口）

### B7 · 驾驶舱物化视图 + 外部数据 connector + ADR 5 个补全 [v2 新增]

**Flyway**：
- `V38__sys_unit_dictionary.sql`：1.9.4 字典表 + cdr_observation.value_unit FK
- `V39__cdr_bed_day_stat.sql`：床日数（B2 一并）
- `V40__cdr_ward_status_daily.sql`：HIS 床日 / 业务量 / 财务镜像三表
- `V41__cockpit_mv.sql`：mv_cockpit_director / mv_cockpit_hospital / mv_cockpit_operations + 每小时 REFRESH（Spring `@Scheduled`）
- `V42__cdr_compliance_security.sql`：cdr_compliance_event + sys_security_event_mirror
- `V43__agent_skill_daily_stat.sql`：agent_daily_stat（确认列）+ skill_daily_stat
- `V44__cohort_snapshot.sql`：cohort_snapshot 表（D15 静态/动态群组快照）
- `V45__finance_inventory.sql`：cdr_finance_drug_revenue / cdr_finance_drug_ratio / cdr_inventory_turnover
- `V46__cdr_observation_unit_fk.sql`：cdr_observation.value_unit FK to sys_unit_dictionary

**Controller**：
- `CockpitController`（driver/hospital/operations + envelope）
- `MonitoringController`（snapshot/connector-rates/alerts/ack/resolve）
- `FinanceMirrorController`（内部 connector 触发，admin only）

**DTO**：
- `MonitoringDataDTO / MetricSeriesDTO / TimeSeriesPointDTO / MonitorAlertDTO / ConnectorSyncRateVO`
- `CockpitDirectorDTO / CockpitHospitalDTO / CockpitOperationsDTO`（**所有响应套 envelope `{asOf, generatedAt, data}`**）
- `CohortSnapshotDTO`
- `UnitDictionaryDTO`

### B8 · HIS 集成与三方签字闭环 [v3 新增]

> [v3 新增] 5 步业务主流程的数据模型、回写 outbox、ADR 上报、用户 / 科室双源、医保抽查证据包 全部集中实施。

**Flyway**（接续 V46，从 **V47** 起）：
- `V47__prescription_signoff.sql`：`prescription_signoff` 表（三方签字 + 状态机 + SSO 票据加密列 + sign_hash）
- `V48__billing_charge.sql`：`billing_charge` 表（15 元加收 + 月度累计 + HIS 回写 + 证据包）+ 触发器幂等校验
- `V49__progress_note_writeback.sql`：`progress_note_writeback` 表（病程回写）
- `V50__connector_push_log.sql`：`connector_push_log` 表（统一 outbox + 死信） + 索引
- `V51__adr_external_submission.sql`：`adr_external_submission` 表（NMPA / 省药监 / 院内）
- `V52__discharge_doc_writeback.sql`：`discharge_doc_writeback` 表（出院小结回写）
- `V53__iam_user_dept_source_columns.sql`：`iam_user / iam_dept` 加 source / source_system / source_id / synced_at / sync_version / sync_batch_id / editable_locally 列 + 唯一索引
- `V54__cdr_source_metadata_columns.sql`：CDR 全表（patient / encounter / condition / medication_request / observation / diagnostic_report / microbiology / progress_note / surgery / intake_output / allergy_intolerance / patient_ext / bed_day_stat / ward_status_daily / finance_drug_revenue / finance_drug_ratio / inventory_turnover / compliance_event）加元数据列 + 唯一索引（source_system, source_id）
- `V55__connector_source_extend_vendor.sql`：`connector_source` 加 vendor_type / direction / adapter_class / vendor_brand / vendor_version 列 + CHECK 扩展
- `V56__sys_config_signing_keys.sql`：sys_config 加签字密钥 / 加密主密钥配置项（encrypted=true）
- `V57__progress_note_templates_seed.sql`：内置 5-10 个病程模板种子数据（写入 sys_config，分类 'progress_note_template'）
- `V58__his_callback_token_secret.sql`：HIS callback 验证用 HMAC secret 配置（sys_config encrypted）

**Controller**（包 `cn.chocwell.inpatient.his` / `cn.chocwell.inpatient.signoff` / `cn.chocwell.inpatient.billing` / `cn.chocwell.inpatient.nmpa`）：
- `HisIntegrationController`（webhook 入口：ADT / ORM / ORU 事件接收、physician callback 回调、ack 回调）
- `SignoffController`（三方签字 endpoint：`POST /prescriptions/{id}/review-decisions`、`GET /signoff/{id}`、`GET /signoff/{id}/_verify-hash`）
- `BillingController`（`GET /billing/charges`、`POST /billing/charges/_recalculate`、`GET /billing/monthly-summary`）
- `NmpaSubmissionController`（`POST /adr-reports/{id}/_submit-nmpa`、`POST /adr-reports/{id}/_submit-prov`、`GET /adr-reports/{id}/submissions`）
- `EvidenceBundleController`（`GET /prescriptions/{id}/_evidence-bundle?format=json|zip`、`GET /prescriptions/{id}/_evidence-bundle/_verify`）
- `PushLogAdminController`（`GET /admin/push-log/dead`、`POST /admin/push-log/{id}/retry`、`POST /admin/push-log/{id}/mark-resolved`、`GET /admin/push-log/{id}`）
- `WriteBackProgressNoteController`（药师起草 + 推送病程到 HIS）
- `DischargeDocWritebackController`（出院小结回写）

**Adapter / Service 接口设计**（包 `cn.chocwell.inpatient.connector.adapter`）：
- `IHisConnector`（抽象类）
  - `syncPatient(...)`、`syncEncounter(...)`、`syncMedicationRequest(...)`
  - `pushReviewDecision(SignoffDecisionPayload): HisAck`
  - `pushBillingCharge(BillingChargePayload): HisAck`
  - `pushProgressNote(ProgressNotePayload): HisAck`
  - `pushDischargeDoc(DischargeDocPayload): HisAck`
  - `queryPhysicianResponse(signoffId): PhysicianResponse | null`
  - 实现类：`DongruanHisConnector / WinningHisConnector / JiaheHisConnector / HaitaiHisConnector / InHouseHisConnector`
- `INmpaConnector`（抽象类）
  - `submitAdrReport(SanitizedAdrPayload): NmpaAck`
  - `queryAdrStatus(externalRefNo): NmpaAckStatus`
  - 实现类：`NmpaNationalConnector` / 各省 `ProvDrugAdminConnector_xxx`
- `ISsoConnector`（抽象类）
  - `validateTicket(ticket: String): UserClaims`
  - 实现类：`CasSsoConnector / OAuth2SsoConnector / OidcSsoConnector / AdLdapSsoConnector / SamlSsoConnector`
- `ILdapConnector`（抽象类）：`syncUsers(...) / syncDepts(...)`
- `IFinanceConnector`（抽象类）：`syncDrugRevenue(...) / syncDrugRatio(...)`

**DTO**：
- `SignoffDecisionRequest / SignoffDecisionResponse / SignoffStatusVO / SignoffVerifyVO`
- `BillingChargeDTO / BillingMonthlySummaryVO / BillingRuleCheckVO`
- `ProgressNoteWritebackDTO / ProgressNoteTemplateDTO / ProgressNoteRenderRequest`
- `DischargeDocWritebackDTO`
- `AdrExternalSubmissionDTO / AdrSanitizedPayloadDTO`
- `ConnectorPushLogDTO / PushLogDeadListVO / PushLogRetryRequest`
- `EvidenceBundleEnvelopeDTO`（JSON envelope schema 见 0.5.5.2）
- `HisCallbackRequest / PhysicianCallbackRequest / HisAckCallbackRequest`
- `IHisConnectorPayload` 系列：`SignoffDecisionPayload / BillingChargePayload / ProgressNotePayload / DischargeDocPayload`

---

## 第 6 章 · 全局通用约束

### 6.1 软删除

- 所有业务表：`deleted_at TIMESTAMPTZ`，NULL 代表未删
- 列表查询统一加 `WHERE deleted_at IS NULL`（MyBatis-Plus `@TableLogic`）
- 审计 / 事件 / raw_event / 分区表**不软删**（按时间归档 / TTL）

### 6.2 多组织预留

- 所有业务表：`tenant_id BIGINT NOT NULL DEFAULT 1`
- 私有化部署默认 `tenant_id=1`
- 所有查询带 `tenant_id = #{currentTenant}`（拦截器自动）

### 6.3 审计

- AOP 切面 `@AuditLog(action, category, highRisk)` 自动落 `audit_log`
- 写操作必带；读操作仅敏感数据（如 `patient:export`）记
- 审计字段填充：从 SecurityContext 取 user/ip/userAgent/trace；从方法参数取 resourceType/resourceId/patientId

### 6.4 幂等

- 所有 `POST` 写操作支持 `X-Idempotency-Key`（UUID）
- Redis key：`idem:{user_id}:{key}` → TTL 24h，value = 首次响应
- 重复请求直接返回缓存响应

### 6.5 事件 / Outbox

- 关键业务写操作（审方决策、智能体执行完成、ADR 上报、报告发布等）在事务内 INSERT `domain_event(status='pending')`
- 后台 `EventPublisher` poll pending → 投递 → 标 `published` / `failed`
- 消费方：站内通知 / WS 推送 / 三方回调

### 6.6 乐观锁

- 业务表 `version INTEGER NOT NULL DEFAULT 0`
- MyBatis-Plus `@Version` 自动 +1 + WHERE version=旧值

### 6.7 时间统一

- DB 列：`TIMESTAMPTZ`，存 UTC
- API 序列化：ISO 8601 with offset，`+08:00`
- 前端处理：dayjs / date-fns 带时区

### 6.8 金额 / 数值

- 金额一律 "分"（`BIGINT`），DTO 输出仍为整数 fen，前端显示时除 100
- 比率（`acceptRate`、`rate`）一律 `0~1` 之间 `double`，前端展示乘 100

### 6.9 命名严格性

- 后端 DTO 字段名**禁止偏离前端 TS 字段名**（包括大小写）
- 后端列名禁止偏离本文档（除非配 ALTER 迁移 + 同步 DTO + 同步前端）
- 新增字段必须：① 改 TS type → ② 加 Flyway 迁移 → ③ 改 DTO → ④ 改 service

### 6.10 错误处理

- 业务错误统一 `BusinessException(code, message)`，全局异常处理器转 `{ code, message, data:null, traceId }`
- HTTP 4xx：参数 / 鉴权 / 权限错误（10000–19999）
- HTTP 200 + code≠0：业务规则不允许（含 70xxx）
- HTTP 5xx：未预期的服务端 bug，必告警

### 6.11 数据脱敏

- `phone` / `id_card` 列存加密；DTO 输出默认脱敏（`138****1234`）
- `patient:export` 权限可拿明文
- 审计日志中的 `requestBody / responseBody` 自动脱敏（按规则替换）

### 6.12 私有化与信创

- SQL 保持 PG 标准方言，避免 `MERGE` / 复杂 `LATERAL`（金仓兼容）
- 自动 schema 升级走 Flyway，不允许手工改库
- 编译期信创分流：`-Pxinchuang` profile → 不同 application.yml

### 6.14 镜像表只读约束 [v3 修订]

- 所有 CDR 镜像表（见附录 0.A）：
  - DB 层面：建议为业务模块 PG 用户授予 `SELECT` only，仅 `connector` 模块用户 / 同步 worker 拥有 `INSERT/UPDATE/DELETE`；
  - 应用层面：`MirrorReadOnlyInterceptor` MyBatis 拦截器拦截所有非 `cn.chocwell.inpatient.connector.*` 包对 `cdr_*` 表的写操作 → 抛 `MirrorTableReadOnlyException`；
  - 单元测试强制：所有 service 改 CDR 表的 PR 自动失败（静态扫描）。
- iam_user / iam_dept 的"HIS 同步行"在字段级强制只读：`editable_locally=FALSE` + 字段在不可编辑白名单时拒绝 UPDATE。

### 6.15 回写 outbox 强制约束 [v3 修订]

- 所有"我们 → 外部系统"的写动作（HIS / NMPA / 省药监 / 财务 / 卫健委 / 出院文档）必须走 outbox：
  - 业务事务内同时写业务表 + `connector_push_log(status='queued')`；
  - **禁止**在业务 service 内直接调用 `IHisConnector / INmpaConnector` 等的 push 方法（这些方法只能由 `PushLogWorker` 调用）；
  - 静态扫描规则：任何业务 service / controller 含 `connector.push(...)` 调用即视为违规；
  - 集成测试覆盖：模拟 HIS down 时业务事务仍能完成、push_log 入队、worker 重试 5 次最终 dead 并触发 sys_alert。

### 6.16 签字哈希校验 [v3 修订]

- 所有"决策 / 签字"动作 API（药师审方决策 / 医生回复 / ADR 提交 / 出院教育宣教完成）必须：
  - 携带 `X-Sso-Provider` + `X-Sso-Ticket` header；
  - 后端 `SsoVerifier` aspect 自动验证 ticket 有效；
  - 计算 `sign_hash = SHA-256(ticket + canonicalize_json(body) + iso_ts)` 存对应 `*_sign_hash` 列；
  - 加密保存 ticket 原文（AES-256-GCM）30 天；
  - 取证 API 校验 hash 一致性。
- 任何"决策" / "签字"动作如缺少 sign_hash 列写入，**禁止**推进状态机；状态机迁移由 service 层 + DB 触发器双校验。

### 6.17 SSO 票据生命周期管理 [v3 修订]

- 加密 ticket 原文保留窗口：**30 天**（由 `sys_config.sso_ticket_retention_days` 配置，默认 30）；
- cron 任务 `SsoTicketPurgeJob` 每日 03:00 执行：
  ```sql
  UPDATE prescription_signoff
  SET pharmacist_sso_ticket_encrypted = NULL,
      pharmacist_ticket_purged_at = NOW()
  WHERE pharmacist_decided_at < NOW() - INTERVAL '30 days'
    AND pharmacist_sso_ticket_encrypted IS NOT NULL;
  -- 同理 physician_sso_ticket_encrypted
  ```
- `sign_hash` 永久保留；
- 取证窗口 30 天内：可重新调用 SSO server 验证 ticket 当时是否有效；
- 取证窗口 30 天外：仅靠 `sign_hash` + `audit_log` 时间链证明不可篡改。

### 6.13 命名一致性修复表 [v2 修订]

> 列出所有"前端字段名 / DB 列名 / 文档表述"不一致的修订映射；后端 DTO 一律按"统一后字段名"输出。前端 TS type 待同步项已标注。

| 类别 | 原 / 错 | 修订后 | 说明 / 影响范围 |
|---|---|---|---|
| Token | `token_usage_in / token_usage_out / promptTokens / completionTokens` | DB `tokens_in / tokens_out` BIGINT；DTO `tokensIn / tokensOut` | 涉及 agent_execution / agent_execution_step / agent_daily_stat / skill_daily_stat |
| Token 成本 | 混在 token 字段 | 拆出 `cost_cents BIGINT` | 全文档 |
| 时长 | `duration_sec / duration_min / latency_ms / cost_time` | `duration_ms BIGINT` / DTO `durationMs` | agent_execution / skill_execution_log / connector_event_log |
| 金额 | `saved_cost_yuan / month_drug_revenue_wan / drug_value_wan` 等 | DB 一律 `*_cents BIGINT`；展示层换算 | finance / prescription_review / cockpit |
| 百分比 | `rate (0-100)` / `ratio_pct` | DB `NUMERIC(5,4) (0-1)`；DTO 0-1 | 全文档 |
| 告警级别 | `'warn' / 'error' / 'ok' / 'green' / 'red'` | `'info' / 'warning' / 'critical'` | sys_alert / connector_event_log / msg_message |
| 健康状态 | `'green' / 'yellow' / 'red' / 'up' / 'partial'` | `'healthy' / 'degraded' / 'down'` | sys_llm_endpoint / sys_cluster_node / connector_source |
| Patient 病区/床 | `bedNo` 混入病区 | 拆字段：`bedNo` + `wardCode` + `wardName` | cdr_encounter 加 `ward_code / ward_name` 列 |
| Patient 住院号 | `hzNo` 落 jsonb | 提升为列 `cdr_encounter.hospitalization_no VARCHAR(64)` + BTREE 索引 | 见 A2 |
| 智能体触发 | 散落 | `agent.trigger_event VARCHAR(64)` 显式列 | agent |
| Cohort 刷新 | `'manual' / '1h' / '4h' / '24h'` 字符串 | `refresh_cron VARCHAR(64) NULL`（NULL = manual） | cohort |
| LLM Token 字段 | `prompt_tokens / completion_tokens` | `tokens_in / tokens_out` | agent_execution / sys_llm_endpoint |
| AgentDailyStat.tokenCost | 单字段含混义 | `total_tokens BIGINT`（输入+输出 Token 总数） + `cost_cents BIGINT`（独立财务字段） | agent_daily_stat |
| IntakeOutput.crrt | 列名不明 | `crrt_volume_ml`（"CRRT 累计净超滤"） | cdr_intake_output |
| KnowledgeBase chunk | `chunkStrategy` 枚举不全 | CHECK `'fixed' / 'semantic' / 'heading'` | knowledge_base |
| KnowledgeDocument.size | 单位混乱 | DB `file_size BIGINT` 字节；DTO `sizeKb`（除 1024） | knowledge_document |
| Message resource_id 类型 | 数字/字符串混用 | DTO 一律 `resourceId: string` | msg_message_resource；**前端 type 待同步** |
| PromptVersion.status | 缺 `'published'` | union 加 `'published'` | **前端 type 待同步** |
| AgentSkill.type / SkillItem.type | 各域不一致 | 统一 `'function_call' / 'rag' / 'external_api' / 'webhook'` | agent_skill_ref / skill；**前端 type 待同步**（加 'webhook'） |
| iam_user_binding.provider | DB 已含 `'sso'`，前端 type 未含 | 文档显示声明保留；**前端 type 待同步**（加 'sso'） | iam_user_binding |
| UserSession.isCurrent / active | 派生字段未声明 | 文档标注 `isCurrent = (session_id == current)`、`active = (revoked_at IS NULL)` | iam_user_session DTO 派生 |
| UserActivity.resource | 拼接规则不明 | `${resource_type}:${resource_id}` 在 DTO 拼接 | audit_log → UserActivity |
| Permission.group | 列宽 64 易截断中文 | `group_name VARCHAR(96)` | iam_permission |
| TodoTask.assignedTo | 数据类型不明 | DTO 返回 `{id: number, name: string}` 对象 | wb_todo_task |
| TodoTask.origins[].type | CHECK 未约束 | CHECK in (`'ward' / 'dept' / 'physician' / 'cohort' / 'drug_specialty' / 'dispatch'`) | wb_todo_task.origins_json schema |
| PrescriptionReview.reviewStatus | 缺 `'amendment_requested'` | CHECK 加 | prescription_review |
| ExecutionBatch.agentCategory | 未声明派生 | DTO join `agent.business_category` | wb_execution_batch |
| AllergyIntolerance.severity | CHECK 未显式 | CHECK in (`'mild' / 'moderate' / 'severe'`) | cdr_allergy_intolerance |
| LabItem.flag | 缺枚举映射 | `H → high / L → low / HH → critical / LL → critical / N → normal` | cdr_observation.abnormal_flag |
| MicrobiologyResult.sensitivity[].result | CHECK 未显式 | jsonb schema 注明 `'S' / 'I' / 'R'` | cdr_microbiology.sensitivity_json |
| ConnectorItem.dbConfig.sslMode | 未约束 | jsonschema CHECK `'disable' / 'require' / 'verify-ca' / 'verify-full'` | connector_source.config_json |
| ConnectorItem.hl7Config.encoding | 未约束 | CHECK `'UTF-8' / 'GB18030' / 'GBK'` | connector_source.config_json |
| ConnectorItem.hl7Config.ackMode | 未约束 | CHECK `'AL' / 'AE' / 'NE'` | connector_source.config_json |
| ConnectorItem.fhirConfig.authType | 未约束 | CHECK `'none' / 'basic' / 'oauth2' / 'apikey'` | connector_source.config_json |
| ImportTaskItem.eta | 类型 string | DB `eta_at TIMESTAMPTZ`；DTO ISO；前端换算 | connector_import_task |
| rpt_audit_event.action | 未列举中文值 | CHECK in (`'创建' / '提交审核' / '审核通过' / '退回' / '发布' / '归档'`) | rpt_audit_event |
| ReportSectionContent.paragraphs[].type | 缺 `'table'` | CHECK `'text' / 'list' / 'table'` | rpt_report.content_json |
| msg_message_resource.type | CHECK 未列七值 | CHECK in (`'patient' / 'prescription' / 'agent_run' / 'report' / 'cohort' / 'knowledge' / 'monitoring_task'`) | msg_message_resource |
| SkillItem.example | 列类型 TEXT 错 | `example_json JSONB` | skill |
| sys_config 含敏感字段 | 明文 | `encrypted BOOLEAN` 强制 + AES-256（PBKDF2）；密钥 K8s secret | sys_config |
| sys_sms_template.channel | 与 NotificationChannel 混 | CHECK `'sms' / 'dingtalk' / 'wecom'`（运营商通道）；与 `NotificationChannel.dingtalk`（通知渠道）区分 | sys_sms_template |
| KnowledgeDocument.status | 映射不明 | `processing → ingest_status='processing'`、`ready → 'done'`、`failed → 'failed'` | knowledge_document |
| CDR observation code 大小写 | 大小写混 | **统一小写**（`egfr / k / na / cr`） | cdr_observation；导入层强制 lower() |

---

## 第 7 章 · v2 修订补丁汇总

> [v2 修订] 本章是第二遍审计 160+ 项遗漏的集中补漏区，按 A–H 八类组织，每条修订都明确"修订对象 + 数据模型 / DTO / 迁移影响"。**所有前 6 章的字段映射表如与本章冲突，以本章为准**。

### 7.A 字段级补漏（IAM / CDR / Workbench / Cohort / Agent / Prompt-Skill / Knowledge / Connector / Report-Message-Audit / System）

#### 7.A.1 IAM 补漏

> [v2 修订] 对应 2.1.x：

1. **UserItem.permissions [派生]**：`GET /auth/me` 与 `GET /users/{id}` 一致返回 `permissions: string[]`（union role→perm.code），在 2.1.1 字段映射表补写"permissions 派生"
2. **UserProfile.officeLocation**：显式映射 `iam_user_ext.office_location VARCHAR(128)`（2.1.2 字段表补）
3. **iam_user_binding.provider**：DB CHECK 保留 `'sso'`（已在 2.1.2 DDL）；前端 type 待同步加 `'sso'`
4. **UserSession 派生字段**：
   - `isCurrent BOOLEAN [派生]`：`session_id == 当前请求 session_id`
   - `active BOOLEAN [派生]`：`revoked_at IS NULL`
5. **UserActivity.resource 拼接规则**：DTO 中 `resource = ${resource_type}:${resource_id}`（如 `prescription:12345`）；前端按 `:` split 渲染图标
6. **UserItem.staffNo 前缀映射**：
   - `IT-*` → role hint = `it_admin`
   - `RX-*` → role hint = `pharmacist`
   - `SYS-*` → role hint = `system_admin`
   - `DBA-*` → role hint = `dba`
   - DTO 中可附 `staffNoRoleHint` 字段供前端 chip 着色
7. **RoleItem.id 用 code string**：所有 path param 写 `GET /roles/{code}`、`PUT /roles/{code}`、`DELETE /roles/{code}`（已在 endpoint 表，2.1.9 补 path 文字描述）
8. **DepartmentItem.agentNames / agentIds 同序约定**：DTO 输出时按 `agentIds` 顺序写入 `agentNames`，下标对齐
9. **Permission.group 列宽**：`group_name VARCHAR(64)` → `VARCHAR(96)`（中文 32 字 + buffer）

```sql
ALTER TABLE iam_permission ALTER COLUMN group_name TYPE VARCHAR(96);
```

#### 7.A.2 CDR 补漏

> [v2 修订] 对应 2.2.x：

1. **Patient.wardName / wardCode 字段**：在 `cdr_encounter` 新增独立列，不再依赖 `bed_no` 字符串解析：

```sql
ALTER TABLE cdr_encounter ADD COLUMN ward_code VARCHAR(32);
ALTER TABLE cdr_encounter ADD COLUMN ward_name VARCHAR(128);
CREATE INDEX idx_cdr_encounter_ward ON cdr_encounter(ward_code);
```

2. **AllergyIntolerance.severity CHECK**：

```sql
ALTER TABLE cdr_allergy_intolerance ADD CONSTRAINT ck_allergy_severity
  CHECK (severity IN ('mild','moderate','severe'));
```

3. **Patient.vitals.bmi**：**不入库**，DTO 接口实时算（参见 ADR-D13）；2.2.3 字段表标注 [派生]
4. **LabItem.flag → abnormal_flag 完整枚举映射**（写入 2.2.6）：

| 源 flag（HL7） | DB 枚举值 |
|---|---|
| `H` / `H*` | `high` |
| `L` / `L*` | `low` |
| `HH` | `critical` |
| `LL` | `critical` |
| `N` / 空 | `normal` |
| 其它 | `unknown` |

```sql
ALTER TABLE cdr_observation ADD CONSTRAINT ck_obs_abn_flag
  CHECK (abnormal_flag IS NULL OR abnormal_flag IN ('high','low','critical','normal','unknown'));
```

5. **MicrobiologyResult.sensitivity[].result**：jsonb schema 中显式 CHECK `'S' / 'I' / 'R'`，文档在 2.2.7 sensitivity_json 段落注明

```jsonc
// sensitivity_json schema
[
  { "antibioticCode": "PEN", "antibioticName": "青霉素", "result": "S|I|R", "mic": 0.5 }
]
```

6. **PatientMedication.aiFlag / aiNote 落 extension_json**：

```sql
CREATE INDEX idx_cdr_medreq_ext ON cdr_medication_request USING gin (extension_json);
```

DTO 提取：`extension_json->>'aiFlag'`、`extension_json->>'aiNote'`

7. **cdr_observation 多时点聚合**：按 `code` 取最近 N 次（默认 N=20），endpoint `GET /patients/{id}/labs?code=cr&limit=20`，按 `effective_time DESC`
8. **code 大小写统一**：导入层强制 `LOWER(code)`，DB 存 `egfr / k / na / cr`；查询同步 lower

```sql
-- 现有数据修复（V20 之前未规范的）
UPDATE cdr_observation SET code = LOWER(code) WHERE code <> LOWER(code);
CREATE INDEX idx_cdr_obs_code_lower ON cdr_observation((LOWER(code)));
```

9. **IntakeOutput.crrt 重命名**：

```sql
ALTER TABLE cdr_intake_output RENAME COLUMN crrt TO crrt_volume_ml;
COMMENT ON COLUMN cdr_intake_output.crrt_volume_ml IS 'CRRT 累计净超滤（ml）';
```

10. **Patient.hzNo（住院号）独立列 + 索引**：

```sql
ALTER TABLE cdr_encounter ADD COLUMN hospitalization_no VARCHAR(64);
CREATE INDEX idx_cdr_enc_hzno ON cdr_encounter(hospitalization_no);
-- 历史数据迁移
UPDATE cdr_encounter SET hospitalization_no = extension_json->>'hzNo'
WHERE extension_json ? 'hzNo';
```

DTO 字段映射：`hzNo → cdr_encounter.hospitalization_no`（替代原 jsonb 取值）。

#### 7.A.3 工作台补漏

> [v2 修订] 对应 2.3.x：

1. **TodoTask.assignedTo**：DTO 返回 `{ id: number, name: string }` 对象（非单纯 id 或 name）

```ts
assignedTo: { id: 1001, name: '张三' }
```

DB 仍存 `assigned_to_user_id BIGINT`，DTO 装配时 join `iam_user.display_name`。

2. **TodoTask.origins[].type CHECK**：在 `origins_json` schema 注明

```sql
-- jsonb schema 校验（业务层）
-- origins_json: [{ type: 'ward'|'dept'|'physician'|'cohort'|'drug_specialty'|'dispatch', ... }]
```

3. **PrescriptionReview.reviewStatus**：加 `'amendment_requested'`

```sql
ALTER TABLE prescription_review DROP CONSTRAINT IF EXISTS ck_pr_review_status;
ALTER TABLE prescription_review ADD CONSTRAINT ck_pr_review_status
  CHECK (review_status IN ('pending','approved','intercepted','amendment_requested','rejected','withdrawn'));
```

4. **ExecutionBatch.agentCategory**：DTO join `agent.business_category`，字段名 `agentCategory`

#### 7.A.4 Cohort 补漏

> [v2 修订] 对应 2.4.x：

1. **Cohort.refreshInterval → refresh_cron**：

```sql
ALTER TABLE cohort ADD COLUMN refresh_cron VARCHAR(64);
-- 旧 refresh_interval 字段保留兼容；DTO 统一输出 refresh_cron
-- 'manual' → NULL； '1h' → '0 0 * * * ?'； '4h' → '0 0 0/4 * * ?'； '24h' → '0 0 2 * * ?'
```

2. **cohort_subscription 表**：

```sql
CREATE TABLE cohort_subscription (
  id              BIGINT      PRIMARY KEY,
  cohort_id       BIGINT      NOT NULL REFERENCES cohort(id),
  user_id         BIGINT      NOT NULL REFERENCES iam_user(id),
  subscribed_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (cohort_id, user_id)
);
CREATE INDEX idx_cohort_sub_user ON cohort_subscription(user_id);
```

3. **CohortCondition.fieldDetail 字典**：**唯一破例**走 `sys_dict` `code='lab_field'`（lab 字段下拉列表），其余 cohort condition 字段仍走 CHECK
4. **CohortCondition.admittedWithin 解析示例**：

```jsonc
// 前端表单
{ "field": "admittedAt", "op": "within", "value": 24, "unit": "h" }
// 后端解析为
"WHERE admitted_at > NOW() - INTERVAL '24 hour'"
```

单位枚举：`'m' / 'h' / 'd' / 'w'`

5. **cohort_snapshot 表**（D15）：

```sql
CREATE TABLE cohort_snapshot (
  id                   BIGINT      PRIMARY KEY,
  cohort_id            BIGINT      NOT NULL REFERENCES cohort(id),
  snapshot_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  member_count         INTEGER     NOT NULL,
  member_ids           BIGINT[]    NOT NULL,
  risk_distribution_json JSONB     NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (cohort_id, snapshot_at)
);
```

#### 7.A.5 Agent / Execution 补漏

> [v2 修订] 对应 2.5.x：

1. **Token 命名统一**：DB 列 `tokens_in / tokens_out BIGINT`；DTO 字段 `tokensIn / tokensOut`：

```sql
ALTER TABLE agent_execution_step RENAME COLUMN token_usage_in TO tokens_in;
ALTER TABLE agent_execution_step RENAME COLUMN token_usage_out TO tokens_out;
ALTER TABLE agent_execution ADD COLUMN tokens_in BIGINT DEFAULT 0;
ALTER TABLE agent_execution ADD COLUMN tokens_out BIGINT DEFAULT 0;
```

2. **AgentExecutionDetail.errorStack 列**：

```sql
ALTER TABLE agent_execution ADD COLUMN error_stack TEXT;
-- 不入 error_message 字段
```

3. **AgentExecutionDetail.contextLog 子表**：

```sql
CREATE TABLE agent_execution_context_log (
  id              BIGINT      PRIMARY KEY,
  execution_id    BIGINT      NOT NULL REFERENCES agent_execution(id),
  step_index      INTEGER,
  log_level       VARCHAR(16) NOT NULL CHECK (log_level IN ('debug','info','warning','error')),
  message         TEXT        NOT NULL,
  context_json    JSONB,
  logged_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_agent_ctx_log_exec ON agent_execution_context_log(execution_id, logged_at);
```

4. **AgentItem.triggerEvent**：

```sql
ALTER TABLE agent ADD COLUMN trigger_event VARCHAR(64);
```

5. **AgentGroupNode.config**：

```sql
ALTER TABLE agent_group_node ADD COLUMN config_json JSONB NOT NULL DEFAULT '{}'::jsonb;
```

6. **AgentSkill.type 与 SkillItem.type 对齐**：四值 `'function_call' / 'rag' / 'external_api' / 'webhook'`

```sql
ALTER TABLE skill DROP CONSTRAINT IF EXISTS ck_skill_type;
ALTER TABLE skill ADD CONSTRAINT ck_skill_type
  CHECK (type IN ('function_call','rag','external_api','webhook'));

ALTER TABLE agent_skill_ref DROP CONSTRAINT IF EXISTS ck_agent_skill_type;
ALTER TABLE agent_skill_ref ADD CONSTRAINT ck_agent_skill_type
  CHECK (type IN ('function_call','rag','external_api','webhook'));
```

前端 type 待同步：AgentSkill.type 加 `'webhook'`。

7. **AgentDailyStat.tokenCost 拆**：

```sql
ALTER TABLE agent_daily_stat ADD COLUMN total_tokens BIGINT NOT NULL DEFAULT 0;
ALTER TABLE agent_daily_stat ADD COLUMN cost_cents BIGINT NOT NULL DEFAULT 0;
-- 旧 tokenCost 列废弃
```

DTO 字段：`totalTokens`（输入+输出 Token 总数）+ `costCents`。

#### 7.A.6 Prompt / Skill 补漏

> [v2 修订] 对应 2.6.x：

1. **PromptVersion.status union 加 'published'**：DB 已有，前端 type 待同步加 `'published'`

```sql
ALTER TABLE prompt_template_version DROP CONSTRAINT IF EXISTS ck_prompt_ver_status;
ALTER TABLE prompt_template_version ADD CONSTRAINT ck_prompt_ver_status
  CHECK (status IN ('draft','testing','canary','published','retired'));
```

2. **SkillItem.example 列类型**：

```sql
ALTER TABLE skill ALTER COLUMN example TYPE JSONB USING example::jsonb;
ALTER TABLE skill RENAME COLUMN example TO example_json;
```

3. **skill_subscription 表**：

```sql
CREATE TABLE skill_subscription (
  id              BIGINT      PRIMARY KEY,
  skill_id        BIGINT      NOT NULL REFERENCES skill(id),
  user_id         BIGINT      NOT NULL REFERENCES iam_user(id),
  subscribed_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (skill_id, user_id)
);
```

#### 7.A.7 知识库补漏

> [v2 修订] 对应 2.7.x：

1. **KnowledgeBase.chunkStrategy CHECK**：

```sql
ALTER TABLE knowledge_base ADD CONSTRAINT ck_kb_chunk_strategy
  CHECK (chunk_strategy IN ('fixed','semantic','heading'));
```

2. **KnowledgeDocument.size**：

```sql
ALTER TABLE knowledge_document RENAME COLUMN size TO file_size;
-- file_size BIGINT 字节
```

DTO 输出 `sizeKb`（除 1024，四舍五入）。

#### 7.A.8 Connector / Mapping 补漏

> [v2 修订] 对应 2.8.x：

1. **ConnectorItem.dbConfig.sslMode** jsonschema CHECK `'disable' / 'require' / 'verify-ca' / 'verify-full'`
2. **ConnectorItem.hl7Config.encoding** CHECK `'UTF-8' / 'GB18030' / 'GBK'`
3. **ConnectorItem.hl7Config.ackMode** CHECK `'AL' / 'AE' / 'NE'`
4. **ConnectorItem.fhirConfig.authType** CHECK `'none' / 'basic' / 'oauth2' / 'apikey'`

上述 jsonschema 在 business-app 启动时由 `ConnectorConfigValidator` 加载并对 `config_json` 字段做 schema validation。

5. **ConnectorItem.syncTrend7d**：**实时聚合**（不物化）

```sql
SELECT date_trunc('day', received_at) AS d, count(*)
FROM connector_event_log
WHERE connector_id = ? AND received_at > NOW() - INTERVAL '7 day'
GROUP BY 1 ORDER BY 1;
```

6. **MappingVersionItem.fieldDiff 生成时机**：**PUT mapping 时服务端 diff**

```java
// MappingService.updateMapping(id, dto)
// 1. 读旧 mapping_json
// 2. 写新 mapping_json + 新版本号
// 3. 服务端计算 diff_json，写入 connector_mapping_version.diff_json
// 4. diff_json 字段对前端 readonly，不可手动改
```

7. **ImportTaskItem.eta**：

```sql
ALTER TABLE connector_import_task ADD COLUMN eta_at TIMESTAMPTZ;
```

DTO 输出 ISO 8601；前端转 "剩 X 小时"。

#### 7.A.9 报告 / 消息 / 审计补漏

> [v2 修订] 对应 2.9.x：

1. **rpt_audit_event.action CHECK**：

```sql
ALTER TABLE rpt_audit_event ADD CONSTRAINT ck_rpt_audit_action
  CHECK (action IN ('创建','提交审核','审核通过','退回','发布','归档'));
```

2. **rpt_report.references[].type CHECK**（jsonb schema）：`'指南' / '文献' / 'AI 模型' / '数据源'`

```jsonc
// rpt_report.references_json schema
[{ "type": "指南|文献|AI 模型|数据源", "title": "...", "url": "..." }]
```

3. **msg_message_resource.resource_id 类型统一**：DB 仍 `BIGINT`，但 DTO 一律转 string；前端 type union 改 `resourceId: string`（**前端待同步**）

```sql
ALTER TABLE msg_message_resource ADD CONSTRAINT ck_msg_res_type
  CHECK (type IN ('patient','prescription','agent_run','report','cohort','knowledge','monitoring_task'));
```

4. **audit_log.user_agent 验证**：V10 迁移已含，若缺补：

```sql
ALTER TABLE audit_log ADD COLUMN IF NOT EXISTS user_agent TEXT;
```

#### 7.A.10 系统 / 驾驶舱补漏

> [v2 修订] 对应 2.10.x：

1. **sys_sso_provider.bound_users 更新机制**：

```sql
-- 触发器：用户绑定 / 解绑时刷新计数
CREATE OR REPLACE FUNCTION trg_refresh_sso_bound_users() RETURNS TRIGGER AS $$
BEGIN
  UPDATE sys_sso_provider sp
  SET bound_users = (
    SELECT count(*) FROM iam_user_binding b WHERE b.provider = sp.code AND b.unbound_at IS NULL
  );
  RETURN NEW;
END; $$ LANGUAGE plpgsql;

CREATE TRIGGER tg_iam_user_binding_sso
AFTER INSERT OR UPDATE OR DELETE ON iam_user_binding
FOR EACH ROW EXECUTE FUNCTION trg_refresh_sso_bound_users();
```

2. **sys_config 含敏感字段**：强制 `encrypted = TRUE`，AES-256 (CBC + PKCS7)，KDF PBKDF2-SHA256（iter 100000，salt 16B），密钥由 K8s secret `inpatient-config-key` 提供

```sql
ALTER TABLE sys_config ADD COLUMN encrypted BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE sys_config ADD COLUMN encryption_iv BYTEA;
-- value 列：明文 or AES-256 密文 base64
```

3. **sys_cluster_node 表**（D17）：

```sql
CREATE TABLE sys_cluster_node (
  id                BIGINT      PRIMARY KEY,
  host              VARCHAR(128) NOT NULL,
  ip                VARCHAR(64),
  role              VARCHAR(32) NOT NULL CHECK (role IN ('business-app','ai-engine','postgres','redis','minio','nginx')),
  status            VARCHAR(16) NOT NULL DEFAULT 'healthy' CHECK (status IN ('healthy','degraded','down')),
  uptime_started_at TIMESTAMPTZ,
  last_seen_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  version           VARCHAR(32),
  UNIQUE (host, role)
);
CREATE INDEX idx_cluster_node_last_seen ON sys_cluster_node(last_seen_at);
```

每个服务进程定时（每 30s）`UPSERT` 自身 `last_seen_at = NOW()`；查询 `last_seen_at > NOW() - INTERVAL '90 sec'` 判健康。

4. **license 文件 + 表**：

```sql
CREATE TABLE sys_license (
  id              BIGINT      PRIMARY KEY,
  license_key     VARCHAR(128) NOT NULL,
  hospital_name   VARCHAR(256) NOT NULL,
  edition         VARCHAR(32) NOT NULL,
  max_users       INTEGER,
  issued_at       DATE        NOT NULL,
  expires_at      DATE        NOT NULL,
  signature       TEXT        NOT NULL,
  loaded_from     VARCHAR(256) NOT NULL DEFAULT '/opt/inpatient/license.dat',
  loaded_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

启动时从 `/opt/inpatient/license.dat`（AES + RSA 签名）加载并写 cache 行；运行时校验 expires_at。

5. **MonitorAlert → sys_alert 表**：

```sql
CREATE TABLE sys_alert (
  id                      BIGINT      PRIMARY KEY,
  prometheus_alert_name   VARCHAR(128),     -- 来源 Prom 时填
  ts                      TIMESTAMPTZ NOT NULL,
  level                   VARCHAR(16) NOT NULL CHECK (level IN ('info','warning','critical')),
  component               VARCHAR(64) NOT NULL,
  message                 TEXT        NOT NULL,
  status                  VARCHAR(16) NOT NULL DEFAULT 'firing'
                          CHECK (status IN ('firing','acked','resolved')),
  acked_by                BIGINT REFERENCES iam_user(id),
  acked_at                TIMESTAMPTZ,
  resolved_at             TIMESTAMPTZ,
  detail_json             JSONB       NOT NULL DEFAULT '{}'::jsonb,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_sys_alert_status ON sys_alert(status, ts DESC);
```

接入：
- Prom webhook → `POST /api/v1/internal/alerts/webhook` → INSERT sys_alert
- `POST /api/v1/monitoring/alerts/{id}/_ack` / `_resolve` → 更新 status / acked_* / resolved_at

### 7.B 业务动作 endpoint 补漏

> [v2 修订] 以下 21+ 个动作 endpoint 补入第 2 章对应 endpoint 列表。

| Method / Path | 业务域 | Request Body | Response | 说明 |
|---|---|---|---|---|
| `POST /prescriptions/_batch-amend` | workbench | `{ ids: number[], comment?: string }` | `{ success: true, affected: number }` | 批量退改 |
| `POST /prescriptions/_batch-reject` | workbench | `{ ids: number[], reasonCode: string, comment?: string }` | `{ success: true, affected: number }` | 批量驳回 |
| `POST /discharge-education/_batch-deliver` | workbench | `{ ids: number[], channels: string[] }` | `{ success: true, delivered: number, failed: number }` | 批量推送 |
| `POST /messages/_batch-read` | message | `{ ids: number[] }` | `{ success: true }` | 按选择批量已读 |
| `POST /import-tasks/{id}/_retry` | connector | `{}` | `{ success: true, taskId: number }` | 重试失败任务 |
| `POST /import-tasks/{id}/lines/{lineNo}/_retry` | connector | `{}` | `{ success: true }` | 按行重试 |
| `POST /knowledge-bases/{id}/_reindex` | knowledge | `{ force?: boolean }` | `{ success: true, jobId: string }` | KB 级全量重建 |
| `GET /knowledge-bases/{id}/documents/{docId}/_preview` | knowledge | — | `{ contentHtml: string, meta: {...} }` | 文档预览 |
| `POST /patients/_export` | cdr | `{ patientIds: number[], fields: string[], format: 'csv'\|'xlsx' }` | `{ success: true, exportId: string }` | 患者批量导出（异步） |
| `POST /agents/{id}/versions/{ver}/_cancel-canary` | agent | `{}` | `{ success: true }` | 取消灰度 |
| `POST /prompts/{id}/versions/{ver}/_duplicate` | prompt | `{ note?: string }` | `{ success: true, newVersion: number }` | 复制版本 |
| `POST /connectors/_test` | connector | `{ type, config: {...} }` （无 id，新建态） | `{ success: true, latencyMs: number }` | 新建态试连接 |
| `POST /llm-endpoints/_test-all` | system | `{}` | `{ results: [{ endpointId, healthy, latencyMs }] }` | 批量探活 |
| `POST /agents/_batch-export-csv` | agent | `{ ids?: number[], filter?: {...} }` | `{ success: true, downloadUrl: string }` | export 模式 |
| `POST /adr-reports/_export-csv` | workbench | 同上 | 同上 | |
| `POST /discharge-education/_export-csv` | workbench | 同上 | 同上 | |
| `POST /monitoring-tasks/_export-csv` | workbench | 同上 | 同上 | |
| `POST /audit-logs/_export-csv` | audit | 同上 | 同上 | |
| `POST /agent-executions/_export-csv` | agent | 同上 | 同上 | |
| `POST /profile/bindings/{provider}/_challenge` | iam | `{}` | `{ challengeId: string, qrCodeUrl: string, expiresAt: string }` | 扫码 challenge 生成 |
| `POST /runs` | agent | `{ cohortId?: number, patientIds?: number[], agentIds: number[], triggerOptions: {...} }` | `{ success: true, batchId: number }` | 提交 RunNew 表单（智能体批跑） |

**统一 export 模式约定**：
- 异步生成：返回 `downloadUrl`（MinIO 预签名 URL，TTL 1h）或 `exportId`（轮询 `GET /exports/{id}` 查状态）
- 大数据量（> 10000 行）一律异步；< 10000 直接同步返回

### 7.C 枚举值修复 / 统一（11 项）

> [v2 修订] 所有枚举修订已散布在 7.A 各小节 DDL；本节集中列出"前端 type 待同步"项，便于一次性扫描：

| # | 字段 | 修订动作 | 前端 type 待同步 |
|---|---|---|---|
| 1 | `PromptVersion.status` | union 加 `'published'` | ✅ 待加 |
| 2 | `msg_message_resource.type` | CHECK 列 7 值 | — |
| 3 | `todo_task.origins_json[].type` | schema 注释 6 值 | — |
| 4 | `ConnectorSyncRate` 加入 2.8 节字段映射 | 字段表补充 | — |
| 5 | alert level | 全文档改 `'info'/'warning'/'critical'` | ✅ MonitorAlert.level / connector_event_log.level |
| 6 | `KnowledgeDocument.status` 映射 | DB 用 `ingest_status` | — |
| 7 | `ReportSectionContent.paragraphs[].type` | 加 `'table'` | ✅ 待加 |
| 8 | cluster / llm status | 全文档改 `'healthy'/'degraded'/'down'` | ✅ SystemSettings.system.cluster[].status |
| 9 | `sys_sms_template.channel` | CHECK 3 值 | — |
| 10 | `AgentSkill.type` | 加 `'webhook'` | ✅ 待加 |
| 11 | `iam_user_binding.provider` | 加 `'sso'` | ✅ 待加 |

### 7.D 路由 / 接口契约补漏

> [v2 修订] 对应原审计 D 类：

1. `/runs/new` 表单 → POST /runs 提交（参见 7.B 表中倒数第一行）
2. `/admin/data-quality` 三个 endpoint 返回结构示例：

```jsonc
// GET /api/v1/data-quality/summary
{
  "code": 0, "data": {
    "asOf": "2026-05-20T15:30:00+08:00",
    "totalEvents": 1234567,
    "errorEvents": 234,
    "errorRate": 0.0019,
    "byConnector": [{ "connectorId": 1, "name": "HIS-PROD", "errorRate": 0.001 }]
  }
}

// GET /api/v1/data-quality/coverage
{
  "code": 0, "data": {
    "byEntity": [{ "entity": "patient", "expected": 1200, "actual": 1198, "coverage": 0.9983 }]
  }
}

// GET /api/v1/data-quality/anomalies
{
  "code": 0, "data": {
    "items": [{ "ts": "...", "entity": "lab", "field": "egfr", "anomaly": "out_of_range" }]
  }
}
```

3. `/admin/monitoring` connector_rates.lagSec 来源：

```sql
SELECT MAX(NOW() - received_at) AS lag
FROM raw_event WHERE connector_id = ? AND received_at > NOW() - INTERVAL '1 hour';
```

**不走 Prometheus**。

4. Cockpit 所有 endpoint 返回统一 envelope：

```ts
{ code: 0, data: { asOf, generatedAt, data: { ... } } }
```

5. 所有 list endpoint `q` 参数搜索范围（在每个实体 endpoint 段明确）：

| 实体 | `q` 搜索字段 |
|---|---|
| User | username / display_name / email / phone / staff_no |
| Role | code / name / description |
| Department | code / name / description |
| Patient | name / mrn / hospitalization_no / phone（密文不搜） |
| Agent | code / name / description / business_category |
| Skill | code / name / description |
| PromptTemplate | code / name / description |
| KnowledgeBase / Document | name / description / tags |
| Connector | code / name / vendor |
| Cohort | code / name / description |
| Report | title / code |
| Message | title / content（仅前 200 字） |
| AuditLog | action / resource_type / user_display_name |

### 7.E 派生字段决策（已统一记入 ADR D13–D22）

> 见第 4 章 ADR 表 D13–D22。本节列出与 mock 实现的映射关系便于审阅：

| Mock 字段 | 派生策略 | ADR |
|---|---|---|
| `agent.kpi / acceptanceRate / invocations7d` | 物化 agent_daily_stat T+1 | D14 |
| `cohort.memberCount / riskDistribution` | snapshot 写入快照 | D15 |
| `patient.aiAlerts` | 实时 COUNT | D18 |
| `skill.invocations7d / errorRate` | 物化 skill_daily_stat | D16 |
| `cockpit.*` | mv + cron + Redis 60s | D17 |
| `interceptRate` | 接口实时算 | D19 |
| `savedCostYuan` | 物化派生（count × 单价） | D20 |
| `patient.vitals.bmi` | DTO 实时算 | D13 |

### 7.F 单位 / 时区 / 金额 / 百分比 / 时长 / Token 全局约定

> 已统一记入第 1.9 节（《全局单位 / 时区 / 金额 / 百分比规范》）。本节为约束摘要：

- **时区**：DB TIMESTAMPTZ UTC；API ISO 8601 + offset；不接受无 offset
- **金额**：DB `_cents BIGINT`；DTO 同；前端展示层换算
- **百分比**：DB `NUMERIC(5,4) (0-1)`；DTO 同；前端 ×100 加 %
- **体征单位**：`sys_unit_dictionary` 字典 + `cdr_observation.value_unit` FK
- **DDD**：床日来自 `cdr_bed_day_stat`（HIS 镜像）
- **时长**：DB `duration_ms BIGINT`；禁止 `_sec / _min / INTERVAL`
- **Token**：DB `tokens_in / tokens_out`；成本独立 `cost_cents`

### 7.G 驾驶舱数据源 + 聚合 SQL

> 已统一记入第 2.10.5 节。

### 7.H 实施分期调整（B1–B7）

> 已统一记入第 5 章。原 B6 拆为：
> - **B6**：报告 / 消息 / 审计 / 系统配置（含 sys_alert / sys_cluster_node / sys_license）
> - **B7（新增）**：驾驶舱物化视图 + 外部数据 connector（财务 / HIS / 合规 / 安防）+ ADR D13–D22 落地

---

## 第 8 章 · v2 修订自查清单

> [v2 修订] 完成所有修订后的自查矩阵，每条对应原审计标记 [MISS] / [TYPE] / [NAME] / [MISS-ACTION]：

| 审计类别 | 文档位置 | 状态 |
|---|---|---|
| IAM 9 项 [MISS] / [NAME] | 7.A.1 | ✅ |
| CDR 10 项 [MISS] / [TYPE] | 7.A.2 + 2.2.x 字段表 + 6.13 | ✅ |
| 工作台 4 项 [MISS] | 7.A.3 + 6.13 | ✅ |
| Cohort 5 项 [MISS] / [NAME] | 7.A.4 | ✅ |
| Agent / Execution 7 项 [NAME] / [MISS] | 7.A.5 + 6.13 | ✅ |
| Prompt / Skill 3 项 [TYPE] / [MISS] | 7.A.6 + 6.13 | ✅ |
| Knowledge 2 项 [TYPE] / [NAME] | 7.A.7 + 6.13 | ✅ |
| Connector / Mapping 7 项 [MISS] | 7.A.8 + 6.13 | ✅ |
| Report / Message / Audit 4 项 [TYPE] / [NAME] | 7.A.9 + 6.13 | ✅ |
| System / Cockpit 5 项 [MISS] / [MISS-TABLE] | 7.A.10 + 第 2.10.5 + 第 5 章 B7 | ✅ |
| Endpoint 补漏 21+ 项 [MISS-ACTION] | 7.B | ✅ |
| 枚举统一 11 项 | 7.C + 6.13 | ✅ |
| 路由契约 5 项 [MISS] | 7.D | ✅ |
| 派生字段策略 8 项 → ADR D13–D22 | 第 4 章 + 7.E | ✅ |
| 单位 / 时区 / 金额 / 时长 / Token 全局约定 7 项 | 第 1.9 节 + 7.F + 6.13 | ✅ |
| 驾驶舱数据源 / 聚合 SQL / 外部接入 | 第 2.10.5 + 7.G | ✅ |
| 实施分期 B6 → B7 拆分 | 第 5 章 + 7.H | ✅ |
| **[v3] 18.** 5 步业务流程的数据点齐全（AI / 药师 / 医生 三方签字 + 收费 + 病程回写）| 第 0.2 + 0.5.3.1-0.5.3.4 | ✅ |
| **[v3] 19.** HIS 对接矩阵（13 个业务场景 × 协议 × 实时性）| 第 0.5.1 | ✅ |
| **[v3] 20.** connector_source 扩展 vendor_type / direction / adapter_class | 第 0.5.2 + 2.8.1 | ✅ |
| **[v3] 21.** 三方签字 + SSO 票据 + 时间戳哈希方案 | 第 0.5.6 + ADR D24 + 6.16 / 6.17 | ✅ |
| **[v3] 22.** HIS 回写 outbox + 5 次重试 + 死信 | 第 0.5.7 + 0.5.3.5 + ADR D25 + 6.15 | ✅ |
| **[v3] 23.** NMPA / 省药监 ADR 上报脱敏 + 状态机 | 第 0.5.3.6 + ADR D26 + 2.3.4 | ✅ |
| **[v3] 24.** 用户 / 科室双源管理（HIS sync + manual + AD-LDAP）| 第 0.5.4 + 2.1.1 + 2.1.7 + ADR D27 | ✅ |
| **[v3] 25.** 医保抽查证据包 + 5 年归档 | 第 0.5.5 + ADR D30 + 6.16 | ✅ |
| **[v3] 26.** 15 元加收一床一日一笔幂等（DB 唯一约束 + 触发器）| 第 0.5.3.2 + ADR D28 | ✅ |
| **[v3] 27.** 病程回写模板化（5-10 个内置模板 + render_vars 快照）| 第 0.5.3.3 + ADR D29 | ✅ |
| **[v3] 28.** CDR 全表镜像只读（source_system / source_id / synced_at / sync_version + 拦截器）| 第 0.A + 2.2 头注 + 6.14 | ✅ |
| **[v3] 29.** 实施分期新增 B8 · HIS 集成与三方签字闭环（V47-V58）| 第 5 章 B8 | ✅ |
| **[v3] 30.** 双向 HIS 互动（药师决策 push + 医生回复 callback + 兜底主动查询）| 第 0.5.8 | ✅ |

---

> **文档维护**：本文档是"活合同"。任何前端 TS type 变更必须：
> 1. 更新 `frontend/src/types/index.ts`
> 2. 同步本文档对应表格
> 3. 加 Flyway 迁移
> 4. 更新 DTO 与 Controller
>
> 否则视为破坏契约。
>
> v2 修订（2026-05-20）：补漏 160+ 项，新增 ADR D13–D22，实施分期拆 B6→B7。前端待同步项已在 6.13 表与 7.C 表标注。
>
> v3 修订（2026-05-20）：将系统从"独立 AI 系统"重新定调为"HIS 深度集成系统"。新增第 0 章（数据流分层与责任边界，含商业模式约束 + 5 步流程 + 4 层架构 + 镜像 / 业务 / 回写 表归属附录 0.A-0.C）；新增第 0.5 章（HIS 对接矩阵 + connector_source 扩展 + 三方签字 5 步流程数据模型 + 用户 / 科室双源 + 医保抽查证据包 + SSO 票据 + 时间戳哈希 + outbox 回写兜底 + 双向 HIS 互动）；新增 6 张核心表（`prescription_signoff` / `billing_charge` / `progress_note_writeback` / `discharge_doc_writeback` / `connector_push_log` / `adr_external_submission`）；新增 ADR D23–D30（HIS adapter 模式 / SSO 签字 / 回写 outbox / NMPA 脱敏 / 用户双源 / 加收幂等 / 病程模板 / 证据归档）；新增 B8 实施分期（V47-V58 + 7 个 Controller + 5 个 adapter 接口 + 完整 DTO 矩阵）；新增 6.14-6.17 全局约束（镜像只读 / outbox 强制 / 签字哈希校验 / 票据生命周期）；新增第 8 章自查清单条目 18-30。所有 v3 内容用 `> [v3 修订]` 或 `**[v3 新增]**` 标记。
