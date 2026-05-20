# 前后端联调计划

> 后端 B1-B6 已实施完成（~280 endpoints / 128/128 e2e PASS / 115 张表），B7（驾驶舱）+ B8（HIS 集成）正在 agent 后台跑。
> 前端 24+ 模块还在用静态 `@/mock` 数据（48 个文件 import），**0 个真实 API 调用**。
> 本文档记录联调任务清单，**等 B7/B8 完成后启动**。

## 现状对照

| 项 | 状态 | 备注 |
|---|---|---|
| 后端 endpoint | ✅ ~280 个 | B1-B6 完成 |
| 后端 e2e | ✅ 128/128 PASS | b1-b6 各自脚本 |
| 后端表 | ✅ 115 张（B7/B8 后约 130） | Flyway V1-V34 |
| 前端 `src/api/` 目录 | ❌ 不存在 | 待 L1 创建 |
| 前端 `fetch / axios` 调用 | ❌ 0 处 | 待逐模块接入 |
| 前端 `from '@/mock'` 引用 | ❌ 48 个文件 | 保留 mock 作为离线 fallback，新增 api 层包一层 |
| 联调 docker compose | ✅ 已有 | frontend 18800 / business-app 18080 / pg / redis |

## 公共约定

### 1. 鉴权流（合同 §1.6）
- 登录返回 `accessToken` 存 localStorage / Pinia / Zustand
- 所有请求 header：`Authorization: Bearer <token>`
- 401 → 清 token + 跳 `/login`
- token 过期前 5 分钟主动 refresh（如果后端有 refresh endpoint，B1 暂无，先用过期跳登录）

### 2. 统一响应（合同 §1.5）
```ts
type Result<T> = {
  code: number;          // 0 = ok
  message: string;
  data: T;
  traceId: string;
  serverTime: string;
};
```
拦截器统一解包：`code === 0` 返 `data`，否则抛业务异常 + toast。

### 3. 错误码（B1 已落地）
- `10002` 未登录 / token 失效
- `10004` 资源不存在
- `10001` 参数校验失败
- `10500` 系统异常
- `20003` 用户名密码错误
- `10401/10403` 权限相关
- 业务码 `2xxxx`/`9xxxx` 按模块

### 4. 分页（合同 §1.4）
请求：`?page=1&size=20&sort=created_at,desc&q=`
响应：`{ items, total, page, size, totalPages }`

### 5. mock 与真接口切换
```ts
// src/api/client.ts
const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';
export async function get<T>(path: string, mockData: T): Promise<T> {
  if (USE_MOCK) return Promise.resolve(mockData);
  // 走真实 axios
}
```
环境变量：
- `.env.development` → `VITE_API_BASE=http://localhost:18080`
- `.env.mock`        → `VITE_USE_MOCK=true`

### 6. 时间 / 金额 / 百分比（合同 §1.9）
- 后端返 ISO 8601 UTC → 前端用 dayjs 本地化
- 后端返 `*_cents` 分 → 前端 ÷100 显示元；`*_yuan` 元直接显示
- 后端返 `0-1` numeric → 前端 ×100 加 `%`

---

## 联调分阶段

### L1 · 基础设施（前置，~500 LOC，1 agent）

**目标**：建好 `src/api/` + 全局拦截器 + Auth store + 路由守卫 + 错误 toast。

**新建文件**：
- `src/api/client.ts` —— axios 实例 + 请求/响应拦截器
- `src/api/auth.ts` —— login / logout / me / refresh
- `src/api/types.ts` —— Result / PageResult / ApiError
- `src/stores/auth.ts` —— Zustand：token / currentUser / permissions / hasPermission
- `src/router/guards.ts` —— beforeEach 校验 token + 权限
- `.env.development` / `.env.mock` / `.env.production`
- `vite.config.ts` 加 proxy `/api` → `http://localhost:18080`

**改动文件**：
- `src/pages/Login.tsx` —— 表单 submit 调 `authApi.login()`，存 token，跳 dashboard
- `src/layout/Header.tsx` —— 头像 dropdown 登出 调 `authApi.logout()`，清 token + 跳 login
- `src/layout/AppLayout.tsx` —— 加 unauthorized redirect

**验收**：
- 启动后 `/dashboard` 强制跳 `/login`
- admin/admin123 能登进
- F5 刷新 token 保持
- 401 自动跳 login
- `currentUser.permissions` 数组从后端拿，权限路由生效

---

### L2 · IAM + 用户 + 偏好（1 agent，~14 文件）

**模块** → **endpoint**：
- `UserList / UserDetail / UserEditor` → `/api/v1/iam/users*`
- `RoleList / RoleDetail / RoleEditor` → `/api/v1/iam/roles*`
- `Departments` → `/api/v1/iam/depts/tree` + `/api/v1/iam/depts/{id}`
- `Profile` → `/api/v1/iam/profile*`
- `Preferences` → `/api/v1/iam/profile/preferences`
- `AuditLog` → `/api/v1/iam/audit-logs`

**新建** `src/api/iam.ts`：CRUD 方法 + 类型。
**改动**：上述 14 个 page 把 `from '@/mock'` 改为 `import * as iamApi from '@/api/iam'`，所有 list/detail 用 `useQuery`。

---

### L3 · CDR + 工作台（1 agent，~12 文件）

**模块** → **endpoint**：
- `PatientList / PatientDetail` → `/api/v1/cdr/patients*`（含 14 个子资源 endpoint）
- `PrescriptionList / PrescriptionDetail` → `/api/v1/workbench/prescription-reviews*`
- `MonitoringList / AdverseEvents / DischargeEducation` → 对应 workbench endpoint
- `Dashboard`（工作台）→ `/api/v1/workbench/todo-tasks` + `/api/v1/workbench/dashboard/summary`
- `Dashboard` 患者档案右栏 → patient 子资源按 tab 懒加载

**新建** `src/api/cdr.ts` + `src/api/workbench.ts`。

**关键**：Dashboard 是核心页面，要做好分栏数据加载（左栏任务 / 中栏患者 / 右栏档案按需）。

---

### L4 · 智能体平台 + 知识库 + 群组（1 agent，~18 文件）

**模块** → **endpoint**：
- `AgentList / AgentDetail / AgentEditor / AgentExecutionHistory` → `/api/v1/agent/agents*` + `/agent/executions*`
- `AgentGroups / AgentGroupDetail / AgentGroupEditor` → `/api/v1/agent/groups*`
- `PromptTemplates / PromptTemplateDetail / PromptEditor` → `/api/v1/prompt/templates*`
- `Skills / SkillDetail / SkillEditor` → `/api/v1/skill/skills*`
- `Knowledge / KnowledgeDetail / KnowledgeEditor` → `/api/v1/knowledge/bases*`
- `CohortList / CohortDetail / CohortEditor` → `/api/v1/cohort/cohorts*`

**新建** `src/api/{agent,prompt,skill,knowledge,cohort}.ts`。

---

### L5 · 管理后台 + 报告 + 消息（1 agent，~14 文件）

**模块** → **endpoint**：
- `ConnectorList / ConnectorDetail / ConnectorEditor` → `/api/v1/connector/connectors*`
- `MappingList / MappingDetail / MappingEditor` → `/api/v1/connector/mappings*`
- `DictionaryList` → `/api/v1/connector/dictionaries*`
- `DataQuality` → `/api/v1/connector/data-quality/*`
- `DataImport` → `/api/v1/connector/import-tasks*`
- `Settings / Monitoring` → `/api/v1/settings/*` + `/api/v1/monitoring/*`
- `AuditLog`（admin 全局）→ `/api/v1/iam/audit-logs`
- `AgentExecutions`（admin 全局）→ `/api/v1/agent/executions`
- `ReportList / ReportDetail` → `/api/v1/report/reports*`
- `Messages` → `/api/v1/message/messages*`

**新建** `src/api/{connector,settings,monitoring,report,message}.ts`。

---

### L6 · HIS 集成（B8 完成后做，1 agent，~8 文件）

**模块** → **endpoint**：
- `PrescriptionDetail` 的 `SignoffTimeline` 组件 → `/api/v1/his/signoffs/*` + `_pharmacist-decide` 触发签字
- `BillingChargeList / BillingChargeDetail` → `/api/v1/his/billing-charges*`
- `HisIntegrationMonitor / HisPushDetail` → `/api/v1/his/push-logs*`
- `AdrSubmissionLog / AdrSubmissionDetail` → `/api/v1/his/adr-submissions*`

**关键**：
- 药师签字按钮需要带 SSO 票据（前端从 cookie / sessionStorage 取，传给后端验证 + 哈希）
- 取证包下载用 `/api/v1/his/billing-charges/{id}/_evidence-bundle`，返 JSON 转成 zip 下载

**新建** `src/api/his.ts`。

---

### L7 · 驾驶舱（B7 完成后做，1 agent，~3 文件）

**模块** → **endpoint**：
- `DirectorDashboard / HospitalCockpit / OperationsCockpit` → `/api/v1/cockpit/director|hospital|operations`
- envelope `{asOf, generatedAt, data}` 前端读 `data` 渲染，`asOf` 显示在 banner

**新建** `src/api/cockpit.ts`。

---

## 执行顺序与依赖

```
L1（基础设施）────► L2 ─┬─► L3 ─┬─► L6 (依赖 B8)
                      │       ├─► L7 (依赖 B7)
                      └─► L4 ─┤
                              └─► L5
```

**L1 必须最先**（所有后续依赖 axios + auth store）。
L2-L5 可以并行，L6/L7 依赖 B8/B7。

## 验收标准

每个阶段验收：
1. `VITE_USE_MOCK=false` 启动，所有该阶段模块的列表 / 详情 / 编辑都能正常显示数据
2. 写操作 + 401 拦截 + 错误 toast 工作
3. 一遍 manual smoke test：登录 → 操作主流程 → 登出
4. （可选）e2e 测试（Playwright / Cypress 未引入，先 manual）

## 工作量预估

| 阶段 | LOC 改动 | 时长（agent）|
|---|---|---|
| L1 基础设施 | ~500 | 1h |
| L2 IAM | ~800 | 1.5h |
| L3 CDR + 工作台 | ~1000 | 2h |
| L4 智能体平台 | ~1200 | 2h |
| L5 管理后台 | ~1000 | 2h |
| L6 HIS 集成 | ~600 | 1h |
| L7 驾驶舱 | ~300 | 0.5h |
| **合计** | ~5400 | **~10h**（5 agent 并行约 2-3h） |

---

## 触发条件

**等以下完成后启动联调**：
- ✅ B6 已完成
- ⏳ B7 驾驶舱物化视图（agent 后台跑）
- ⏳ B8 HIS 集成（agent 后台跑）
- ⏳ B7+B8 e2e 全过

然后按 L1 → L2-L5 并行 → L6-L7 顺序推进。

## 风险与注意

1. **CORS**：dev 用 vite proxy 透传 `/api` 到 18080，prod nginx 同源不需要
2. **大列表分页**：前端目前一些列表（如 patient mock 80 条）直接 array，真接 API 后必须做分页 / 虚拟滚动
3. **乐观更新**：写操作（如标已读、订阅）用 TanStack Query 的 onMutate / onError 做乐观更新
4. **Idempotency-Key**：批量操作 / 关键写操作前端生成 UUID 作 header，防止重复提交
5. **HIS 集成测试数据**：B8 真签字流要 mock 一个 SSO 票据，前端 mock 一个 `getMockSsoTicket()` 用于开发
6. **驾驶舱物化视图**：刷新时间戳前端显示 `generatedAt` + 提示"数据每 1 小时刷新"
