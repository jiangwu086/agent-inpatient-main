# 06 - REST API 接口设计

> 院内 AI 系统 - 前后端契约
>
> 版本：v0.1 · 日期：2026-05-18

## 设计原则

1. **REST 风格 + 资源命名**，URL 名词复数：`/api/patients/{id}`，**不用动词**（除少数 action 端点）
2. **统一响应包装** `{ code, message, data, traceId }`，HTTP 状态码只表达"是否到达业务层"
3. **请求方法语义**：
   - `GET` 查询（带分页/筛选/排序）
   - `POST` 创建 / 复杂查询（filter 过长走 POST `/_search`）/ 动作（`/_review`）
   - `PUT` 全量更新
   - `PATCH` 局部更新（很少用，复杂场景用 action 端点替代）
   - `DELETE` 软删除
4. **版本通过 URL 前缀**：`/api/v1/...` （目前 v1，未来 breaking change 才升）
5. **鉴权 JWT Bearer**，权限走 `@PreAuthorize`
6. **审计自动**：所有写操作通过 AOP 切面自动记审计日志
7. **分页统一**：`page`（从 1 开始）+ `size`（默认 20，最大 200）

## URL 命名约定

```
/api/v1/{module}/{resources}                  # 列表
/api/v1/{module}/{resources}/{id}             # 单个
/api/v1/{module}/{resources}/{id}/{sub}       # 子资源
/api/v1/{module}/{resources}/_search          # 复杂查询 (POST)
/api/v1/{module}/{resources}/{id}/_action     # 动作 (POST)，下划线前缀避免与 ID 冲突
```

## 统一响应格式

### 成功

```json
{
  "code": 0,
  "message": "ok",
  "data": { ... },          // 或 [...] 或 null
  "traceId": "abc123..."
}
```

### 分页

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "items": [...],
    "total": 1234,
    "page": 1,
    "size": 20,
    "totalPages": 62
  },
  "traceId": "..."
}
```

### 业务错误

```json
{
  "code": 40001,
  "message": "患者不存在",
  "data": null,
  "traceId": "..."
}
```

HTTP 200 = 业务成功；HTTP 4xx = 客户端问题（参数/鉴权/找不到）；HTTP 5xx = 服务端 bug。
业务错误（如"已被审过"）仍然走 HTTP 200 + 非零 code，便于前端统一处理。

## 错误码规范

```
0          ok
10000-19999  通用 (参数错误 / 鉴权 / 权限 / 限流)
20000-29999  iam
30000-39999  connector
40000-49999  cdr
50000-59999  cohort
60000-69999  agent
70000-79999  workbench
80000-89999  knowledge / prompt
90000-99999  system / 第三方
```

例：
- `10001` 参数校验失败
- `10101` 未登录
- `10201` 无权限
- `40001` 患者不存在
- `70101` 审方单状态不允许此操作

## 通用查询参数

| 参数 | 类型 | 说明 |
|------|------|------|
| `page` | int | 页码，从 1 开始 |
| `size` | int | 每页条数，默认 20，最大 200 |
| `sort` | string | 排序 `created_at,desc` 多字段用 `;` 分隔 |
| `keyword` | string | 关键字模糊搜索（接口自定义搜哪些字段）|

复杂筛选用 `POST /_search`，body 传 JSON。

## 认证与鉴权

### 登录

```
POST /api/v1/auth/login
{
  "username": "admin",
  "password": "***",
  "captcha": "AB12",
  "captchaKey": "..."
}
→ {
  "code": 0,
  "data": {
    "accessToken": "eyJ...",
    "refreshToken": "eyJ...",
    "expiresIn": 7200,
    "user": { id, username, displayName, avatarUrl, depts, roles }
  }
}
```

### 后续请求

```
GET /api/v1/patients
Authorization: Bearer eyJ...
```

### 刷新

```
POST /api/v1/auth/refresh
{ "refreshToken": "..." }
```

### 登出

```
POST /api/v1/auth/logout
```

---

## 接口清单（按模块）

> 完整接口数 ≈ 120 个。本文档展开 MVP 范围 ≈ 60 个；V2/V3 接口列出 URL 不展开 schema。

## 1. 认证 (`/api/v1/auth`)

| Method | Path | 说明 |
|--------|------|------|
| POST | `/login` | 登录 |
| POST | `/logout` | 登出 |
| POST | `/refresh` | 刷新 Token |
| GET | `/captcha` | 获取图形验证码 |
| GET | `/me` | 当前用户信息（含权限列表）|
| PUT | `/me/password` | 修改密码 |
| PUT | `/me/profile` | 修改个人信息 |

## 2. IAM (`/api/v1/iam`)

| Method | Path | 权限 | 说明 |
|--------|------|------|------|
| GET | `/users` | iam:user_manage | 用户列表（分页 + keyword + status 筛选）|
| GET | `/users/{id}` | iam:user_manage | 用户详情 |
| POST | `/users` | iam:user_manage | 创建 |
| PUT | `/users/{id}` | iam:user_manage | 编辑 |
| DELETE | `/users/{id}` | iam:user_manage | 禁用（软删）|
| POST | `/users/{id}/_reset_password` | iam:user_manage | 重置密码 |
| POST | `/users/{id}/_roles` | iam:user_manage | 设置角色 |
| GET | `/roles` | iam:role_manage | 角色列表 |
| POST | `/roles` | iam:role_manage | 创建角色 |
| PUT | `/roles/{id}` | iam:role_manage | 编辑角色 |
| PUT | `/roles/{id}/_permissions` | iam:role_manage | 设置角色权限 |
| GET | `/permissions` | iam:role_manage | 权限点列表（按 module 分组）|
| GET | `/depts/tree` | — | 科室树 |
| POST | `/depts` | iam:dept_manage | 创建科室 |
| PUT | `/depts/{id}` | iam:dept_manage | 编辑 |
| DELETE | `/depts/{id}` | iam:dept_manage | 删除 |

### `GET /api/v1/iam/users` 示例

请求：
```
?page=1&size=20&keyword=张&status=active&deptId=10
```

响应：
```json
{
  "code": 0,
  "data": {
    "items": [
      {
        "id": 12,
        "username": "13800138000",
        "displayName": "张药师",
        "phone": "138****8000",
        "status": "active",
        "depts": [{ "id": 10, "name": "药学部" }],
        "roles": [{ "code": "pharmacist", "name": "药师" }],
        "lastLoginAt": "2026-05-18T08:23:01Z",
        "createdAt": "2026-01-15T10:00:00Z"
      }
    ],
    "total": 47, "page": 1, "size": 20, "totalPages": 3
  }
}
```

## 3. CDR · 患者 (`/api/v1/cdr`)

| Method | Path | 权限 | 说明 |
|--------|------|------|------|
| GET | `/patients` | patient:view | 列表（带科室/keyword/risk 筛选）|
| POST | `/patients/_search` | patient:view | 复杂查询 |
| GET | `/patients/{id}` | patient:view | 患者基本信息 + 当前 Encounter |
| GET | `/patients/{id}/encounters` | patient:view | 就诊列表 |
| GET | `/patients/{id}/conditions` | patient:view | 诊断 |
| GET | `/patients/{id}/medications` | patient:view | 当前用药 + 历史 |
| GET | `/patients/{id}/observations` | patient:view | 检验/生命体征（支持 code 筛选）|
| GET | `/patients/{id}/allergies` | patient:view | 过敏 |
| GET | `/patients/{id}/timeline` | patient:view | 综合时间轴（聚合医嘱/检验/事件）|
| GET | `/patients/{id}/summary` | patient:view | AI 总结（cache）|

### `GET /api/v1/cdr/patients` 响应

```json
{
  "items": [
    {
      "id": 1001,
      "mrn": "100012345",
      "name": "王某某",
      "gender": "male",
      "age": 68,
      "currentEncounter": {
        "id": 2001,
        "bedNo": "02-15",
        "deptName": "心内科 ICU",
        "admittedAt": "2026-05-15T10:30:00Z",
        "lengthOfStayDays": 3
      },
      "primaryDiagnosis": "急性 NSTEMI",
      "riskLevel": "high",
      "aiAlerts": 2,
      "tags": ["新入院", "CKD3"]
    }
  ],
  "total": 47
}
```

### `GET /api/v1/cdr/patients/{id}` 响应（详情）

```json
{
  "id": 1001,
  "mrn": "100012345",
  "name": "王某某",
  "gender": "male",
  "birthDate": "1958-03-21",
  "age": 68,
  "phone": "138****8000",
  "heightCm": 172.0,
  "weightKg": 75.0,
  "bmi": 25.4,
  "ethnicity": "汉",
  "allergies": [
    { "substanceLabel": "青霉素", "severity": "moderate" },
    { "substanceLabel": "磺胺", "severity": "mild" }
  ],
  "pastConditions": [
    { "icd10Code": "E11.9", "icd10Label": "2型糖尿病", "onsetDate": "2016-06-01" }
  ],
  "currentEncounter": { "id": 2001, "bedNo": "02-15", "..." },
  "currentDiagnoses": [
    { "icd10Code": "I21.4", "icd10Label": "急性NSTEMI", "category": "primary" }
  ],
  "vitals": {
    "latestEgfr": { "value": 28, "unit": "ml/min", "observedAt": "2026-05-18T06:00:00Z", "trend": "down" }
  }
}
```

## 4. Connector / Mapping / Dictionary (`/api/v1/admin`)

| Method | Path | 权限 | 说明 |
|--------|------|------|------|
| GET | `/connectors` | connector:manage | 列表 + 状态汇总 |
| GET | `/connectors/{id}` | connector:manage | 详情 |
| POST | `/connectors` | connector:manage | 新建 |
| PUT | `/connectors/{id}` | connector:manage | 编辑 |
| DELETE | `/connectors/{id}` | connector:manage | 删除 |
| POST | `/connectors/{id}/_test` | connector:manage | 测试连接 |
| POST | `/connectors/{id}/_start` | connector:manage | 启动 |
| POST | `/connectors/{id}/_stop` | connector:manage | 暂停 |
| GET | `/connectors/{id}/logs` | connector:manage | 同步日志 |
| GET | `/mappings` | mapping:manage | 列表（按 source / resource 筛选）|
| GET | `/mappings/{id}` | mapping:manage | 详情（含 YAML）|
| POST | `/mappings` | mapping:manage | 新建 |
| PUT | `/mappings/{id}` | mapping:manage | 编辑（自动生成新版本）|
| GET | `/mappings/{id}/versions` | mapping:manage | 历史版本 |
| POST | `/mappings/{id}/_test` | mapping:manage | 测试映射（传样例数据）|
| POST | `/mappings/{id}/_publish` | mapping:manage | 发布（draft → active）|
| POST | `/mappings/{id}/_rollback` | mapping:manage | 回滚到指定版本 |
| GET | `/dictionaries` | dictionary:manage | 字典列表 |
| GET | `/dictionaries/{code}/entries` | dictionary:manage | 字典条目（分页/筛选）|
| POST | `/dictionaries/{code}/entries` | dictionary:manage | 新增条目 |
| PUT | `/dictionaries/{code}/entries/{id}` | dictionary:manage | 修改 |
| POST | `/dictionaries/{code}/entries/_auto_match` | dictionary:manage | LLM 自动匹配未对齐条目 |
| POST | `/dictionaries/{code}/entries/_import` | dictionary:manage | Excel 批量导入 |
| GET | `/data-quality/summary` | data_quality:view | 看板汇总 |
| GET | `/data-quality/sources/{id}` | data_quality:view | 单源质量明细 |
| GET | `/data-quality/issues` | data_quality:view | 问题字段 Top |

### `POST /api/v1/admin/mappings/{id}/_test` 请求

```json
{
  "samples": [
    { "PAT_ID": "P001", "PAT_NAME": "王某某", "SEX_CD": "1", "BIRTH_DATE": "1958-03-21" },
    { "PAT_ID": "P002", "PAT_NAME": "李某某", "SEX_CD": "2", "BIRTH_DATE": "1960-07-15" }
  ]
}
```

响应：
```json
{
  "results": [
    {
      "input": { ... },
      "output": {
        "patientId": "P001",
        "name": "王某某",
        "gender": "male",
        "birthDate": "1958-03-21",
        "age": 68
      },
      "warnings": ["height_cm 未映射，使用默认值 null"]
    }
  ],
  "fieldCoverage": {
    "patient_id": 1.0,
    "gender": 1.0,
    "height_cm": 0.0
  }
}
```

## 5. Cohort (`/api/v1/cohorts`)

| Method | Path | 权限 | 说明 |
|--------|------|------|------|
| GET | `/cohorts` | cohort:view | 列表 |
| GET | `/cohorts/{id}` | cohort:view | 详情 |
| POST | `/cohorts` | cohort:manage | 创建 |
| PUT | `/cohorts/{id}` | cohort:manage | 编辑 |
| DELETE | `/cohorts/{id}` | cohort:manage | 删除 |
| POST | `/cohorts/_preview` | cohort:view | 预览（创建前看匹配数）|
| GET | `/cohorts/{id}/members` | cohort:view | 成员列表（分页）|
| POST | `/cohorts/{id}/_refresh` | cohort:manage | 立即刷新 |
| POST | `/cohorts/{id}/_run` | cohort:execute | 执行智能体（选 agent + 参数）|
| GET | `/cohorts/{id}/runs` | cohort:view | 历次执行记录 |
| POST | `/cohorts/{id}/_subscribe` | cohort:view | 订阅 |
| POST | `/cohorts/{id}/_unsubscribe` | cohort:view | 取消订阅 |

### Cohort Filter DSL (filter_json 结构)

```json
{
  "op": "and",
  "conditions": [
    { "field": "encounter.status", "op": "eq", "value": "in_progress" },
    { "field": "encounter.dept_id", "op": "in", "value": [11, 12] },
    {
      "field": "observation.code:egfr.value",
      "op": "lt",
      "value": 60,
      "window": "7d"
    },
    {
      "field": "medication.atc",
      "op": "starts_with",
      "value": "J01",
      "status": "active"
    },
    {
      "op": "or",
      "conditions": [
        { "field": "condition.icd10", "op": "starts_with", "value": "N18" },
        { "field": "patient.age", "op": "gte", "value": 75 }
      ]
    }
  ]
}
```

**支持的 op**：`eq` `ne` `in` `nin` `gt` `gte` `lt` `lte` `between` `starts_with` `contains` `is_null` `not_null`

**支持的 field 命名**（点路径）：
- `patient.{age|gender|allergy}`
- `encounter.{status|dept_id|admitted_at|length_of_stay}`
- `condition.{icd10|category}`
- `medication.{atc|drug_code|status}`
- `observation.code:{code}.{value|abnormal}`，可带 `window`

## 6. Agent (`/api/v1/agents`)

| Method | Path | 权限 | 说明 |
|--------|------|------|------|
| GET | `/agents` | agent:view | 列表 |
| GET | `/agents/{id}` | agent:view | 详情（含 current version）|
| POST | `/agents` | agent:manage | 创建 |
| PUT | `/agents/{id}` | agent:manage | 编辑（生成新版本）|
| DELETE | `/agents/{id}` | agent:manage | 归档 |
| GET | `/agents/{id}/versions` | agent:view | 版本列表 |
| GET | `/agents/{id}/versions/{ver}` | agent:view | 版本详情 |
| POST | `/agents/{id}/versions/{ver}/_compare` | agent:view | 对比版本 |
| POST | `/agents/{id}/_test` | agent:manage | 测试（传患者 ID 试跑）|
| POST | `/agents/{id}/_publish` | agent:publish | 发布（draft → active / canary）|
| POST | `/agents/{id}/_rollback` | agent:publish | 回滚到指定版本 |
| POST | `/agents/{id}/_run` | agent:view | 人工触发执行 |
| GET | `/agents/{id}/executions` | agent:view | 执行历史 |
| GET | `/executions/{id}` | agent:view | 单次执行详情（含每步）|
| GET | `/agent-groups` | agent:view | 智能体组列表 |
| GET | `/agent-groups/{id}` | agent:view | 详情（含 DAG）|
| POST | `/agent-groups` | agent:manage | 创建 |
| PUT | `/agent-groups/{id}` | agent:manage | 编辑 DAG |
| POST | `/agent-groups/{id}/_validate` | agent:manage | 校验 DAG 合法性 |
| GET | `/skills` | agent:view | 外部 Skill 列表（来自 Skill 系统）|
| POST | `/skills/_sync` | agent:manage | 从外部 Skill 系统拉最新元数据 |
| POST | `/skills/callback` | — | **外部 Skill 系统回调入口**（HMAC 验签）|

### `POST /api/v1/agents/{id}/_test` 请求

```json
{
  "patientIds": [1001, 1002, 1003],
  "extraInputs": {}
}
```

响应：
```json
{
  "testRunId": "uuid...",
  "results": [
    {
      "patientId": 1001,
      "status": "completed",
      "input": { ... },
      "output": {
        "riskLevel": "high",
        "findings": [ ... ],
        "suggestion": "..."
      },
      "durationMs": 2780,
      "tokensIn": 450,
      "tokensOut": 320
    }
  ]
}
```

### `POST /api/v1/agents/skills/callback`

外部 Skill 系统调完任务回调：
```
POST /api/v1/agents/skills/callback
X-Skill-Signature: hmac-sha256=...
{
  "invocationId": "uuid...",
  "status": "completed",
  "output": { ... },
  "error": null
}
```
我们的 SkillInvocationService 校验签名 → 写 skill_invocation 表 → 唤醒挂起的 workflow。

## 7. Workbench · 工作台首页 (`/api/v1/workbench`)

| Method | Path | 说明 |
|--------|------|------|
| GET | `/dashboard/summary` | 首页四卡 |
| GET | `/dashboard/high-priority` | 高优先级待办（3-5 条）|
| GET | `/dashboard/weekly-stats` | 周工作量 |
| GET | `/dashboard/my-cohorts` | 我订阅的群组 + 最近结果 |

## 8. 审方 (`/api/v1/workbench/prescription-reviews`)

| Method | Path | 权限 | 说明 |
|--------|------|------|------|
| GET | `/` | prescription:view | 列表（带 status/dept/risk 筛选）|
| GET | `/{id}` | prescription:view | 详情（左半屏患者断面 + 右半屏 AI 意见）|
| POST | `/{id}/_review` | prescription:review | 审方决策 |
| POST | `/_batch_review` | prescription:review | 批量决策（同类） |
| GET | `/stats` | prescription:view | 个人统计（采纳率等）|

### `POST /api/v1/workbench/prescription-reviews/{id}/_review`

```json
{
  "decision": "amend",
  "note": "接受 AI 建议改 1g q24h",
  "amendmentSuggestion": "1g q24h iv",
  "notifyPrescriber": true
}
```

## 9. 用药监护 (`/api/v1/workbench/monitoring`)

| Method | Path | 说明 |
|--------|------|------|
| GET | `/tasks` | 任务列表 |
| GET | `/tasks/{id}` | 详情 |
| POST | `/tasks/{id}/_handle` | 处理任务 |
| POST | `/tasks/{id}/_dismiss` | 忽略 |
| POST | `/tasks/_batch_assign` | 批量分配 |

## 10. 不良反应 (V2 · `/api/v1/workbench/adr`)

```
GET    /reports
GET    /reports/{id}
POST   /reports             创建
PUT    /reports/{id}
POST   /reports/{id}/_submit_national    上报国家系统
POST   /reports/{id}/_close
```

## 11. 出院教育 (V2 · `/api/v1/workbench/discharge-education`)

```
GET    /pending             待出院待生成
POST   /generate            为指定患者生成
PUT    /{id}                编辑
POST   /{id}/_deliver       推送（短信/打印/微信）
```

## 12. 知识库 (V3 · `/api/v1/knowledge`)

```
GET    /bases
POST   /bases
GET    /bases/{id}/documents
POST   /bases/{id}/documents/_upload    multipart
DELETE /documents/{id}
POST   /_search             跨知识库语义检索
```

## 13. Prompt 模板 (V3 · `/api/v1/prompt-templates`)

```
GET    /
GET    /{id}
POST   /
PUT    /{id}                生成新版本
GET    /{id}/versions
POST   /{id}/versions/{ver}/_publish
POST   /{id}/_test          传变量值，渲染出最终文本
```

## 14. 审计日志 (`/api/v1/admin/audit-logs`)

```
GET    /                    分页查询（user/patient/action/time）
GET    /{id}                单条详情（含完整 detail_json）
GET    /_export             CSV 导出
GET    /chain/{traceId}     按 traceId 看完整事件链
```

## 15. 系统设置 (V3 · `/api/v1/admin/system`)

```
GET    /settings            读全部设置
PUT    /settings            改设置（admin 角色）
GET    /llm-status          LLM 推理服务可用性
GET    /version             当前版本信息
```

---

## 通用约定补充

### 日期时间

- 全部用 **ISO 8601 UTC**：`2026-05-18T08:30:00Z`
- 前端展示时本地化
- 仅日期：`2026-05-18`

### ID 类型

- 业务 ID 雪花 BIGINT，传输用 **string**（避免 JS Number 精度问题）
- UUID 用于跨系统通信（如 skill_invocation_id）

### 文件上传

```
POST /api/v1/{resource}/_upload
Content-Type: multipart/form-data
field: file
```

响应：
```json
{ "fileId": "...", "url": "/files/...", "size": 12345, "mimeType": "application/pdf" }
```

### 长任务

异步任务返回 `taskId`：
```json
{ "taskId": "uuid...", "status": "pending" }
```

轮询：
```
GET /api/v1/tasks/{taskId}
→ { "status": "running", "progress": 45, "result": null }
```

或 SSE 推送进度。

### Rate Limit

- 同 IP：100 req/min
- 同用户：500 req/min
- LLM 类接口：10 req/min/user
- 超限返回 `429 Too Many Requests` + `Retry-After` header

### 幂等

写操作支持 `Idempotency-Key` header（24h 内同 key 返回同一结果）。

### CORS

私有化只允许同源；如需跨源走 Nginx 反代而非 CORS。

## OpenAPI 文档

后端启动后访问 `http://localhost:18080/swagger-ui.html`（基于 springdoc-openapi）。

## 下一步
→ [07-rbac.md](./07-rbac.md) 权限模型详解
