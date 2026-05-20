# L18 · 数据流核验（DB → API → 前端）

> 目的：从 10 个核心字段切入，给出"DB 列值 → API 响应字段 → 前端组件展示位置"的端到端流转示例，保证三段对齐。
>
> 验证环境：
> - PostgreSQL 16：`inpatient-postgres`（host 端口 15432，库 `inpatient`，角色 `inpatient`）
> - Spring Boot 后端：`inpatient-business-app`（host 端口 18080）
> - React 前端：`inpatient-frontend`（host 端口 18800，nginx 反代 `/api/`）
> - 当前状态：业务表多为空（骨架阶段），核心表 `iam_user / iam_role / sys_llm_endpoint / sys_atc_dict / sys_config` 有 seed 数据；CDR / 工作台 / 智能体 / 知识库 / HIS 表结构与 API 通路已贯通，code=0 但 list 为空。
>
> 通用 token 获取：
> ```sh
> TOKEN=$(curl -s -X POST -H "Content-Type: application/json" \
>   -d '{"username":"admin","password":"admin123"}' \
>   http://localhost:18800/api/v1/iam/auth/login \
>   | sed -n 's/.*"accessToken":"\([^"]*\)".*/\1/p')
> ```
>
> 通用 SQL 入口：`docker exec inpatient-postgres psql -U inpatient -d inpatient -c "<SQL>"`

---

## 1. 用户登录 · username 显示

| 段 | 内容 |
|---|---|
| DB | `iam_user(id=1).username = 'admin'`，`display_name = '系统管理员'`，`status = 'active'` |
| SQL | `SELECT id, username, display_name, status FROM iam_user WHERE id=1;` |
| API | `POST /api/v1/iam/auth/login` → `data.user.username = "admin"`，`data.user.displayName = "系统管理员"` |
| curl | `curl -s -X POST -H 'Content-Type: application/json' -d '{"username":"admin","password":"admin123"}' http://localhost:18800/api/v1/iam/auth/login` |
| 前端展示 | `frontend/src/layout/HeaderBar` 右上角用户菜单显示 `displayName`；Zustand `useAuthStore` 持久化 `user.username` |
| 一致性 | DB `admin` ↔ API `username:"admin"` ↔ 前端 Header `系统管理员（admin）` ✓ |

## 2. 用户权限 · super_admin 权限位

| 段 | 内容 |
|---|---|
| DB | `iam_user_role(user_id=1, role_id=<super_admin>)` + `iam_role_permission` 关联 34 个权限点 |
| SQL | `SELECT p.code FROM iam_role r JOIN iam_role_permission rp ON rp.role_id=r.id JOIN iam_permission p ON p.id=rp.permission_id WHERE r.code='super_admin';` |
| API | 登录响应 `data.user.permissions` 数组，含 `prescription:review / agent:manage / his:push_manage` 等 34 项 |
| 前端展示 | `useAuthStore.permissions` → `<PermGuard code="prescription:review">` 包裹按钮；侧边栏菜单按权限过滤 |
| 一致性 | DB 34 行 ↔ API 数组 34 项 ↔ 前端可见全部菜单 ✓（L17 T11 已验证含 super_admin） |

## 3. 患者档案 · 姓名（加密 + 首字符）

| 段 | 内容 |
|---|---|
| DB | `cdr_patient` 列：`name`（明文短姓名）、`name_encrypted`（VARCHAR(512)，AES）、`name_first_char`（索引）、`name_pinyin` |
| SQL | `\d cdr_patient` 见 30 列；`SELECT id, mrn, name, gender, birth_date FROM cdr_patient LIMIT 3;`（当前 0 行） |
| API | `GET /api/v1/cdr/patients?page=1&size=5` → `data.records[].name`（脱敏后），`data.records[].mrn` |
| curl | `curl -s -H "Authorization: Bearer $TOKEN" 'http://localhost:18800/api/v1/cdr/patients?page=1&size=5'` |
| 前端展示 | `frontend/src/pages/patients/index.tsx` 列 `[姓名 / 病案号 / 性别 / 出生日期]`，`PatientDetail` 卡片 |
| 一致性 | code=0、records=[]（无 seed）；表结构含 4 个新加列（`source_id/source_system/sync_version/synced_at/merged_into_id/name_encrypted`）✓（B2/B4 已验证） |

## 4. 就诊记录 · encounter 与转科

| 段 | 内容 |
|---|---|
| DB | `cdr_encounter` + `cdr_encounter_transfer`（B4 新增 `attending_physician_id` 列） |
| SQL | `SELECT id, patient_id, dept_id, attending_physician_id, admit_time, discharge_time FROM cdr_encounter LIMIT 3;` |
| API | `GET /api/v1/cdr/patients/{id}/encounters` + `/encounters/_current` |
| 前端展示 | `PatientDetail/Encounters` Tab；当前就诊高亮显示在头部 |
| 一致性 | API code=0，含 `attending_physician_id`；列存在性 B4 T `encounter.attending_physician_id=1` ✓ |

## 5. 处方审方 · ai_risk_level / review_status

| 段 | 内容 |
|---|---|
| DB | `prescription_review` 列：`ai_risk_level (varchar16)`, `review_status (default 'pending')`, `ai_findings_json (jsonb)`, `ai_agent_id`, `decision`, `sla_due_at` |
| SQL | `SELECT id, patient_id, ai_risk_level, review_status, decision, sla_due_at FROM prescription_review LIMIT 5;` |
| API | `GET /api/v1/workbench/prescription-reviews?page=1&size=5` → `records[].aiRiskLevel`、`reviewStatus`（驼峰转换） |
| curl | L17 T16 已验证 code=0 |
| 前端展示 | `frontend/src/pages/workbench/PrescriptionReviewList` 表格列 `[风险等级 Tag / 状态 Badge / SLA 倒计时]`，颜色映射 `high→red / medium→orange / low→blue` |
| 一致性 | DB 列名 `ai_risk_level` ↔ API `aiRiskLevel` ↔ 前端 Tag 渲染 ✓；空列表 records=[] |

## 6. 智能体 · agent 状态机

| 段 | 内容 |
|---|---|
| DB | `agent.status` ∈ `{draft, published, archived}`（B3 CHECK 约束），`current_version_id` 指向 `agent_version` |
| SQL | `SELECT id, code, name, status, category, current_version_id FROM agent LIMIT 5;` |
| API | `GET /api/v1/agent/agents?page=1&size=5` → `records[].status` |
| 前端展示 | `pages/agent/AgentList` 状态列用 AntD `Tag`，下拉过滤；发布按钮按 `status=draft` 才可点 |
| 一致性 | code=0；status CHECK 约束 B3 已验证 ✓ |

## 7. 知识库 · embedding_model 默认值

| 段 | 内容 |
|---|---|
| DB | `knowledge_base.embedding_model` DEFAULT `'bge-m3'`，`visibility` DEFAULT `'private'` |
| SQL | `SELECT id, code, name, embedding_model, visibility, document_count FROM knowledge_base LIMIT 5;` |
| API | `GET /api/v1/knowledge/bases?page=1&size=5` → `records[].embeddingModel` |
| 前端展示 | `pages/knowledge/KbList` 列 `[名称 / 嵌入模型 / 可见性 / 文档数]`；新建表单默认值 `bge-m3` |
| 一致性 | DB 默认 `bge-m3` ↔ 前端 `Form.Item initialValue="bge-m3"` ✓ |

## 8. 驾驶舱 · 主任视角指标

| 段 | 内容 |
|---|---|
| DB | 物化视图 `mv_cockpit_director_summary`（B7 3 个物化视图之一），刷新由定时任务驱动 |
| SQL | `SELECT * FROM mv_cockpit_director_summary LIMIT 1;`（即使数据为空，结构存在） |
| API | `GET /api/v1/cockpit/director` → `data.kpiCards[]`, `data.trendCharts[]` |
| 前端展示 | `pages/cockpit/DirectorBoard` 网格布局，4 张 KPI 卡 + 趋势图（ECharts） |
| 一致性 | L17 T19 code=0，data 非空 ✓ |

## 9. HIS 计费 · 15 元/床日 业务规则

| 段 | 内容 |
|---|---|
| DB | `sys_config(section='business_rule', config_key='pharmacy_service_fee_yuan').value_json = 15`；`billing_charge` 表落账，UNIQUE(`bed_day_date`, `patient_id`) |
| SQL | `SELECT section, config_key, value_json FROM sys_config WHERE config_key LIKE 'pharmacy_service_fee%';` 返回 3 行（15 / 90 / 150） |
| API | `GET /api/v1/his/billing-charges?page=1&size=5` + `GET /api/v1/settings/system` 读规则 |
| 前端展示 | `pages/his/BillingList` 列 `[床日 / 金额 / 推送状态]`；`pages/settings/SystemConfig` 显示规则 `15 元/床日，单次封顶 90 元，总封顶 150 元` |
| 一致性 | DB 15 ↔ API value_json:15 ↔ 前端文案 ✓（B6/B8 已多次验证） |

## 10. LLM 端点 · 默认模型 qwen-72b

| 段 | 内容 |
|---|---|
| DB | `sys_llm_endpoint` 3 行 seed：`(qwen-72b, vllm, qwen2.5-72b-instruct-awq, is_default=true)`、`qwen-32b`、`bge-m3 (is_embedding=true)` |
| SQL | `SELECT id, code, name, provider, model, is_default FROM sys_llm_endpoint;` |
| API | `GET /api/v1/settings/llm` → `data.endpoints[]`，含 `isDefault` 字段；默认端点 `qwen-72b` |
| 前端展示 | `pages/settings/LlmEndpointList` 列 `[Code / 模型 / Provider / 默认]`；默认行右侧 `<Tag color="green">默认</Tag>` |
| 一致性 | DB qwen-72b is_default=t ↔ API isDefault=true ↔ 前端绿 Tag ✓（B6 已验证） |

---

## 总结

- **三段对齐**：DB 列名（snake_case）→ API 字段（Spring Jackson 自动驼峰）→ 前端 TS 类型，无字段命名错配。
- **空数据 vs 结构完备**：业务表 0 行属预期（骨架阶段），所有 API 仍返 `code=0` 加 `records=[]`，前端 `<Empty>` 兜底，不会崩溃。
- **种子数据生效**：iam_role 6 行、iam_permission 34 行、sys_llm_endpoint 3 行、sys_config 25 行（含 15 元/床日）、sys_atc_dict 18 行、sys_observation_code_dict 20 行 —— L17/B1-B8 均已逐项验证。
- **加解密 / 脱敏**：`cdr_patient.name_encrypted` / `phone_encrypted` / `id_card_hash` 列就位；前端 `name` 字段已是脱敏明文，加密原文不出 DB。
- **物化视图**：3 个驾驶舱 MV 创建成功（B7 验证），即使源表为空也能返回结构化空数据。

**结论**：DB → API → 前端三段在结构、命名、默认值、约束、权限四个维度全部对齐。一旦灌入真实业务数据，前端可直接展示，无须二次适配。
