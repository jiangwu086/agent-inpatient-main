# 前后端联调计划（穷尽版）

> 本文档替代之前的简化版联调计划。目标：**逐 page、逐 endpoint、逐业务动作**全量列出联调任务，不留任何遗漏。
>
> 触发条件：等 B7（驾驶舱物化视图）+ B8（HIS 集成 controller）完成后启动。
>
> 本文档不做任何代码改动，只做"穷尽审计"。

---

## 0. 现状（基于代码扫描）

### 0.1 后端

| 项 | 数量 | 备注 |
|---|---|---|
| Controller 类 | **37** | 见 0.3 controller 清单 |
| `@*Mapping` 注解 | **289** | 含类级 `@RequestMapping` 76 个 + 方法级约 213 个 |
| 实际 endpoint 方法 | **~213** | 方法级 mapping 总数 |
| `@RequiresPermission` 注解 | 33 个文件涉及 | RBAC 走自研 `RbacInterceptor` |
| 拦截器 | `AuthInterceptor` / `RbacInterceptor` / `IdempotencyInterceptor` / `RateLimitInterceptor` | 已落地 |
| Aspect | `DataAccessAspect` / `AuditLogAspect` | 审计已落地 |

### 0.2 前端

| 项 | 数量 | 备注 |
|---|---|---|
| Page 文件 | **65** | 38 主 page + 25 admin/* + 2 cockpit/* |
| 路由配置（router/index.tsx） | **76 条** | 含 *catch-all |
| 一级菜单 | **8 个** | 工作台 / 驾驶舱 / 患者 / 群组 / 报告 / 智能体 / 知识库 / 管理后台 |
| Mock 文件 | **25** | `src/mock/*.ts`（含 `index.ts` 桶） |
| 使用 `from '@/mock'` 的文件 | **63** | 64 page + Header + SceneStub + stores/role |
| 真实 API 调用（axios / fetch） | **0** | `src/api/` 目录不存在 |
| 类型定义（types/index.ts） | ~106 个 export | TS 类型层 |
| Zustand store | 2 个 | `role.ts`（角色场景切换）/ `ui.ts`（chrome 隐藏） |
| 全局组件 | 6 个 | SceneStub / PageContainer / RiskTag / Placeholder / ui/index / clinical/his |
| hooks | 1 个 | `useViewMode` |

### 0.3 后端 Controller 清单（37 个，按模块分布）

```
agent/         ── AgentController (24 ep) / AgentExecutionController (5) / AgentGroupController (6)
audit/         ── AuditController (4)
cdr/           ── PatientController (16) / EncounterController (1) / ExternalMirrorController (5)
cockpit/       ── CockpitController (4)
cohort/        ── CohortController (12)
common/        ── HealthController (2)
connector/     ── ConnectorController (12) / MappingController (9) / DictionaryController (6)
                  DataQualityController (3) / ImportTaskController (10)
iam/           ── AuthController (4) / UserController (10) / RoleController (7) / DeptController (6)
                  PermissionController (2) / ProfileController (13)
knowledge/     ── KnowledgeBaseController (12) / KnowledgeSearchController (2)
message/       ── MessageController (9)
monitoring/    ── MonitoringController (5)
prompt/        ── PromptTemplateController (13)
report/        ── ReportController (15)
settings/      ── SettingsController (28) / AlertController (5) / SysDictController (3)
skill/         ── SkillController (9)
workbench/     ── PrescriptionReviewController (8) / TodoTaskController (1)
                  DashboardController (1) / MonitoringTaskController (4)
                  AdrReportController (3) / DischargeEducationController (4)
                  ExecutionBatchController (4)
his/           ── ⛔ 仅有 entity/service/adapter，无 controller（B8 待补）
```

### 0.4 关键缺口（cross-check 第一轮发现）

| 类型 | 描述 | 影响 |
|---|---|---|
| **🔴 P0** | HIS 模块**无 controller** | BillingChargeList / HisIntegrationMonitor / AdrSubmissionLog / SignoffTimeline 四个核心页面无后端。B8 必须先补齐 `BillingChargeController` / `HisPushController` / `AdrSubmissionController` / `SignoffController` |
| **🔴 P0** | 登录页 `Login.tsx` 完全 mock | `onFinish` 直接 `message.success('登录成功') + navigate('/dashboard')`，未调 `/api/v1/iam/auth/login`。所有页面均无 token，刷新页面状态全失 |
| **🟡 P1** | 无 `src/api/` 目录 | axios 实例 / 拦截器 / 类型 / 错误码映射 / Idempotency-Key 全部缺失 |
| **🟡 P1** | 无路由守卫 | router/index.tsx 无 `beforeEach` 等价物，直接访问任何 URL 都能进 |
| **🟡 P1** | 无 auth store | `currentUser` 来自静态 mock，登出按钮只是 `navigate('/login')` 不清状态 |
| **🟡 P1** | Header 未读消息来自 mock | `allMessages.filter(...)`，需接 `/api/v1/message/inbox/unread-count` + 轮询 |
| **🟡 P1** | 角色场景切换 (`useRoleStore`) 是静态 mock | 真实环境应该由后端 `/me` 返回 `roles` 决定可见菜单/scope |
| **🟢 P2** | 不需要的端：监控 `/heartbeat` 是 internal | 前端不接 |
| **🟢 P2** | `ExternalMirrorController` 是 internal | 前端不接（驾驶舱镜像数据写入接口） |

---

## 1. 公共基础设施 L1（前置阶段，详细到组件文件）

本节是后续所有 L2-L17 的依赖。**必须最先完成**。

### 1.1 axios 客户端 `src/api/client.ts`

**新建文件**，承载所有跨模块约定：

- `baseURL`: `import.meta.env.VITE_API_BASE`（dev 走 vite proxy → `http://localhost:18080`）
- `timeout`: 30s（详情页 / 大列表）；上传单独建 `uploadClient` 60s
- `withCredentials`: false（用 JWT 不用 cookie）
- 请求拦截器：
  1. 加 `Authorization: Bearer ${token}`（从 `useAuthStore.getState().token` 读）
  2. 加 `X-Trace-Id`（uuid v4，每请求一个，回收链路）
  3. 写操作（非 GET）自动加 `Idempotency-Key`（uuid v4）
  4. 加 `X-Client-Version`（`VITE_BUILD_VERSION`）
- 响应拦截器：
  1. HTTP 200 + `code === 0` → 返回 `data`
  2. `code === 10002`（未登录） → 清 auth store + `BroadcastChannel('auth').postMessage('logout')` + 跳 `/login?returnUrl=...`
  3. `code === 10401/10403`（无权限） → toast"权限不足" + 不跳转
  4. `code === 10409`（乐观锁冲突） → 抛 `OptimisticLockError`，让调用方处理"刷新提示"
  5. `code === 10429`（限流） → toast"操作过于频繁" + 指数退避重试 1 次
  6. `code >= 10500`（系统异常） → toast"系统繁忙" + 上报 Sentry
  7. `code` 其他业务码 → 抛 `BusinessError` 含 `code/message`，调用方自行 toast
  8. HTTP 4xx/5xx → 走错误处理映射表
- `traceId` 透传：响应里的 `traceId` 写到 `console.debug` + 错误时塞到 toast description

### 1.2 类型层 `src/api/types.ts`

新建：

```ts
export interface ApiResult<T> {
  code: number;
  message: string;
  data: T;
  traceId: string;
  serverTime: string;
}

export interface PageResult<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
  totalPages: number;
}

export interface PageQuery {
  page?: number;
  size?: number;
  sort?: string;  // 'created_at,desc'
  q?: string;
}

export class BusinessError extends Error { code: number; traceId?: string; }
export class OptimisticLockError extends Error {}
export class NetworkError extends Error {}
```

### 1.3 Auth store `src/stores/auth.ts`（新建）

```ts
{
  token: string | null,
  refreshToken: string | null,
  user: CurrentUser | null,            // { id, username, displayName, primaryDeptId, ... }
  permissions: string[],                // ['prescription:review', ...]
  roles: string[],                      // ['pharmacist', 'admin']
  expiresAt: number,                    // ms timestamp

  setSession(payload),
  clearSession(),
  hasPermission(code): boolean,
  hasAnyRole(...roles): boolean,
}
```

存储策略：
- `token` / `user` 写 `localStorage`（持久化，关闭浏览器不丢，刷新可恢复）
- `permissions` 缓存到 store + localStorage（避免每次刷新都打 `/me`）
- 过期检测：每 60s 检查 `expiresAt`，离过期 < 5min 弹"会话即将过期"toast；过期直接 `clearSession` + 跳登录
- 跨 tab 同步：`new BroadcastChannel('auth')` 监听 `login` / `logout`，A tab 登出 B tab 同步刷新
- 兼容 SSO：`login` 接 `/api/v1/iam/auth/login`；`sso` 接 `/api/v1/iam/auth/sso`（带 SSO ticket）

### 1.4 路由守卫 `src/router/guards.tsx`

新建 `<RequireAuth>` HOC + `<RequirePermission code="...">` HOC。
- `<RequireAuth>` 包裹 `AppLayout`：无 token → `<Navigate to="/login?returnUrl=...">`
- `<RequirePermission>` 包裹敏感页面（管理后台、签字按钮等）：无权限 → `<Forbidden />`（新建 `pages/Forbidden.tsx` 占位）
- 登录后读 `returnUrl` query 跳回原路径

### 1.5 错误处理与 ErrorBoundary

- 新建 `src/components/ErrorBoundary.tsx` 包裹 `AppLayout`（render error → "页面出错了，已自动上报"）
- 业务错误码 → toast 映射表 `src/api/errorCodes.ts`：

  | code | 文案 | 行为 |
  |---|---|---|
  | 10001 | 参数校验失败 | toast.warning |
  | 10002 | 未登录或会话已过期 | toast.error + 跳 login |
  | 10003 | 资源不存在 | toast.error 或显示空态 |
  | 10004 | 资源不存在 | 同上 |
  | 10401/10403 | 无权限 | toast.error |
  | 10409 | 数据已被他人修改 | toast.warning + 引导刷新 |
  | 10429 | 操作过于频繁 | toast.warning |
  | 10500 | 系统繁忙 | toast.error + Sentry |
  | 20001~20999 | 用户 / 鉴权业务 | 透传 message |
  | 30001~39999 | CDR 业务 | 透传 |
  | 40001~49999 | Connector / Mapping | 透传 |
  | 50001~59999 | Agent / Skill / Prompt | 透传 |
  | 60001~69999 | 工作台业务 | 透传 |
  | 70001~79999 | 报告 / 知识库 | 透传 |
  | 80001~89999 | 驾驶舱 / 审计 | 透传 |
  | 90001~99999 | HIS 集成（含 30 元封顶 / 签字哈希不匹配） | 透传 |

  注：实际错误码以后端 B1 落地为准，前端在拿到后回填表格。

### 1.6 全局 Loading / Skeleton

- `<PageContainer loading>` 现已用 Skeleton；列表页加 `<Table loading={isFetching}>`
- 全局 NProgress 顶部条：路由切换 + axios 全局请求时显示（用 `axios.interceptors.request/response`）

### 1.7 文件上传统一封装 `src/api/upload.ts`

- 单文件：`POST` multipart `/api/v1/{module}/{resource}/_upload`
- 多文件：批量 multipart
- 进度：`onUploadProgress` 回调
- 大小限制：默认 50MB（知识库 PDF）；头像 2MB；Excel 导入 100MB
- 类型白名单：image/*（头像）/ application/pdf,docx（知识库）/ .xlsx,.csv（字典 / 数据回灌 / Excel 导入）
- 用到上传的场景（**全量穷尽**）：
  1. **Profile** 头像上传（`PUT /api/v1/iam/profile`，字段 `avatar`）
  2. **KnowledgeDetail / KnowledgeEditor** 文档上传 → `POST /api/v1/knowledge/bases/{id}/documents`
  3. **DictionaryList** 字典 Excel 批量导入 → `POST /api/v1/connector/dictionaries/{code}/entries/_import`
  4. **DataImport** 历史数据回灌 → `POST /api/v1/connector/import-tasks`（上传 zip / csv）
  5. **ConnectorEditor** 配置文件上传（mapping yaml）→ 通过 mapping 创建接口传 yaml 字符串，**不走 multipart**
  6. **AdrReportController** ADR 附件 → `POST /api/v1/workbench/adr-reports`（postBody 含文件 URL，由后端 MinIO 异步上传 url 拿到后回填，**当前未启用 MinIO**，先放占位）
  7. **MonitoringList** 监测任务附件（可选）

### 1.8 文件下载 / 导出 `src/api/download.ts`

- 同步小文件（< 5MB）：`responseType: 'blob'`，直接 `download.js` 触发浏览器下载
- 异步大文件：后端返 `{taskId, status}` → 前端轮询 `/api/v1/connector/import-tasks/{id}/events`（或类似进度接口） → 完成后给下载 URL
- 用到的场景（**全量穷尽**）：
  1. **AuditLog** CSV 导出 → `POST /api/v1/audit-logs/_export-csv`
  2. **PatientDetail** 患者档案导出 → `POST /api/v1/cdr/patients/_export`
  3. **ReportDetail** 报告导出 → `POST /api/v1/report/reports/{id}/_export`（PDF / docx）
  4. **BillingChargeDetail** 取证包 ZIP（B8 待补 endpoint，规划名 `/api/v1/his/billing-charges/{id}/_evidence-bundle`）
  5. **DataQuality** 异常清单导出（待规划，列表里加按钮）
  6. **DictionaryList** 字典导出（待规划）
  7. **HisIntegrationMonitor** 推送日志导出（待规划）
  8. **AdrSubmissionLog** 上报记录导出（待规划）

### 1.9 实时推送策略（按需 WS / SSE 决策）

候选场景全量列出：

| 场景 | 当前 mock 实现 | 联调方案 | 备注 |
|---|---|---|---|
| Header 未读告警 / 消息小红点 | 静态过滤 mock | 轮询 `/api/v1/message/inbox/unread-count` 每 30s | 不上 WS |
| Messages 列表 | 静态 | 进入页面拉一次 + 切 tab 时拉 + 30s 轮询新消息 | 同上 |
| Dashboard 待办列表 | 静态 | 30s 轮询 `/api/v1/workbench/todo-tasks` | 切回前台再刷一次（`visibilitychange`） |
| 智能体执行进度 | 静态 | 详情页打开时 5s 轮询 `/api/v1/agent/executions/{id}`，状态终态后停 | RunNew 提交后跳详情页轮询 |
| HIS 推送状态 | 静态 | 30s 轮询 `/api/v1/his/billing-charges?status=pushing`（B8 接口） | dead letter 时停 |
| 危急值 / 监测告警 | 静态 | 轮询 `/api/v1/settings/alerts` + Notification API 桌面通知 | 见 1.16 |
| Connector 健康 | 静态 | Monitoring 页面 5s 轮询 `/api/v1/monitoring/snapshot` | 仅在 admin 页 |
| Cockpit 物化视图 | 静态 | 不轮询，显示 `asOf` 时间 + "下次刷新 X 时 X 分" | 每小时整点刷新 |

**WebSocket 决策**：MVP **不引入**。WebSocket 留待"危急值毫秒级推送"明确需求后再上（B9+）。所有"准实时"场景用轮询 + ETag/If-Modified-Since 降低开销。

### 1.10 批量操作 + Idempotency-Key

所有 `_batch-*` / `_run` / `_publish` / `_rollback` 类 endpoint，前端在 axios 请求拦截器自动注入 `Idempotency-Key: <uuid v4>`。
后端已实现 `IdempotencyInterceptor`，重复 key 直接返回上次结果。

涉及的写 endpoint（**全量穷尽**）：
- `POST /api/v1/workbench/prescription-reviews/_batch-approve` / `_batch-amend` / `_batch-reject`
- `POST /api/v1/message/messages/_batch-read`
- `POST /api/v1/message/messages/_read-all`
- `POST /api/v1/connector/dictionaries/{code}/entries/_batch-auto`
- `POST /api/v1/agent/agents/{id}/_copy` / `_pause` / `_enable`
- `POST /api/v1/agent/agents/{id}/versions/{ver}/_publish` / `_canary` / `_cancel-canary` / `_rollback`
- `POST /api/v1/cohort/cohorts/{id}/_run-agent` / `_refresh` / `_subscribe` / `_unsubscribe`
- `POST /api/v1/connector/connectors/{id}/_start` / `_stop` / `_pause` / `_resume` / `_test`
- `POST /api/v1/connector/import-tasks/{id}/_start` / `_pause` / `_resume` / `_cancel` / `_retry`
- `POST /api/v1/prompt/templates/{id}/versions/{ver}/_publish` / `_canary` / `_rollback` / `_duplicate`
- `POST /api/v1/report/reports/{id}/_submit` / `_approve` / `_reject` / `_publish` / `_archive` / `_export`
- `POST /api/v1/skill/skills/{id}/_subscribe` / `_unsubscribe` / `_sync`
- `POST /api/v1/iam/users/{id}/_reset-password` / `_disable` / `_enable` / `_unlock` / `_sync-his`
- `POST /api/v1/iam/roles/{code}/_duplicate`
- `POST /api/v1/iam/profile/_change-password`
- `POST /api/v1/settings/llm/_test` / `_test-all` / smtp / sms / sso providers `_test` / backup `_run-now`
- `POST /api/v1/workbench/monitoring-tasks/{id}/_resolve` / `_escalate`
- `POST /api/v1/workbench/discharge-education/_generate` / `{id}/_send`
- `POST /api/v1/workbench/execution-batches/{id}/_cancel`
- `POST /api/v1/agent/executions/{id}/_retry` / `_cancel`
- `POST /api/v1/cockpit/_refresh`

共 **45+** 个写 endpoint，全部需要 Idempotency-Key。

### 1.11 乐观锁冲突处理

写操作前后端 `version` 字段不一致 → 后端返 `10409` → 前端 `OptimisticLockError`：
- 表单提交：弹 Modal"数据已被他人修改，刷新后再编辑？"，确认 → 重新拉一次 + 提示哪些字段变了
- 列表操作（如批量通过）：跳过冲突项 + 提示"3 条已被他人修改，已跳过"

涉及实体（有 `version` 字段的）：
- `prescription_reviews`（药师审方）
- `monitoring_tasks`（监测任务）
- `reports`（报告）
- `agents` / `agent_versions`
- `prompt_templates`
- `connectors` / `mappings`
- `users` / `roles`

### 1.12 URL 状态同步

所有列表页 filter/page/q 同步到 URL search params（用 `useSearchParams`）：
- 刷新页面状态保持
- 复制 URL 分享给同事
- 浏览器前进后退正常

列表页一览（**全量穷尽，需要 URL 同步**）：
1. PatientList: `?page=1&size=20&q=&ward=&riskLevel=`
2. PrescriptionList: `?page=&size=&q=&risk=&status=&dateRange=`
3. MonitoringList: `?page=&size=&q=&type=&priority=`
4. AdverseEvents: `?page=&size=&q=&grade=`
5. DischargeEducation: `?page=&size=&q=&status=`
6. CohortList: `?page=&size=&q=`
7. AgentList: `?page=&size=&q=&status=&kind=`
8. AgentGroups: `?page=&size=`
9. AgentExecutionHistory: `?page=&size=&agentId=&status=&dateRange=`
10. PromptTemplates: `?page=&size=&q=&category=`
11. Skills: `?page=&size=&q=&kind=&subscribed=`
12. Knowledge: `?page=&size=&q=&category=`
13. ReportList: `?page=&size=&q=&status=&dateRange=`
14. Messages: `?cat=task|alert|chat|system|approval&status=unread|read`
15. ConnectorList: `?page=&size=&kind=&status=`
16. MappingList: `?page=&size=&q=&status=`
17. DictionaryList: `?code=`（默认选第一个字典）
18. DataImport: `?page=&size=&status=`
19. Users: `?page=&size=&q=&role=&deptId=&status=`
20. Roles: `?page=&size=&q=`
21. AuditLog: `?page=&size=&action=&resourceType=&userId=&dateRange=`
22. AgentExecutions（admin）: `?page=&size=&status=&agentId=`
23. BillingChargeList: `?page=&size=&status=&dateRange=&dept=`
24. HisIntegrationMonitor: `?page=&size=&resourceType=&status=&dateRange=`
25. AdrSubmissionLog: `?page=&size=&status=&causality=&dateRange=`

详情页 tab → URL hash：`/patients/123#labs`、`/admin/settings#smtp` 等。

### 1.13 类型生成

- 后端 `springdoc-openapi` 已配（pom 含 `springdoc-openapi-starter-webmvc-ui`），dev 起来后 `/v3/api-docs` 拉 swagger.json
- 前端用 `openapi-typescript` （npm 包，不引入 codegen 服务）生成 `src/api/generated/schema.d.ts`
- 业务代码用生成类型替换手写 `src/types/index.ts` 的相关部分
- 注意：手写 type 里包含一些"前端展示用"的衍生字段（如 `MessageItem.sender.avatar`），不能完全替换，要做 mapping

### 1.14 环境变量

`.env.development`、`.env.mock`、`.env.production` 三套：

```
VITE_API_BASE=http://localhost:18080
VITE_USE_MOCK=false
VITE_SENTRY_DSN=
VITE_BUILD_VERSION=0.1.0
VITE_BUILD_TIME=2026-05-20T08:00:00Z
VITE_TRACE_HEADER=X-Trace-Id
VITE_IDEMPOTENCY_HEADER=Idempotency-Key
```

`.env.mock` 设置 `VITE_USE_MOCK=true` 让 `client.ts` 走原 mock 数据（离线 demo 用）。

### 1.15 Vite proxy（dev 跨域）

`vite.config.ts` 加：

```ts
server: {
  port: 18800,
  proxy: {
    '/api':      { target: 'http://localhost:18080', changeOrigin: true },
    '/actuator': { target: 'http://localhost:18080', changeOrigin: true },
    '/v3':       { target: 'http://localhost:18080', changeOrigin: true },  // swagger
    '/swagger':  { target: 'http://localhost:18080', changeOrigin: true },
  },
}
```

prod nginx 同源不需要 proxy。

### 1.16 性能基线

- **虚拟滚动**：PatientList（80 条 mock，真实可能 1000+）、PrescriptionList、HisIntegrationMonitor（120 条 mock）、AuditLog（无上限）必须用 `react-window` 或 AntD `virtual` 表格属性
- **详情页 tab 懒加载**：PatientDetail（14 个子资源 endpoint，按 tab 懒加载）、ReportDetail（sections / references 分 tab）、UserDetail（基本信息 / 角色 / 会话 / 审计）
- **图表懒加载**：DirectorDashboard / HospitalCockpit / OperationsCockpit / Monitoring 用 React.lazy 包裹 ECharts 组件
- **Code splitting**：router 按 route lazy import（`React.lazy` + `<Suspense>`）。当前所有 page 是直接 import，bundle 偏大。
- **图片懒加载**：知识库文档预览 / 头像列表

### 1.17 Web 原生通知

- 用 `Notification.requestPermission()`，用户首次进入 Dashboard 时弹一次请求权限的 Modal（"开启桌面通知接收危急值告警？"）
- 应用场景（**全量穷尽**）：
  1. 危急值告警（药师专属）
  2. @我的消息（chat 类型）
  3. 督导分配新任务（approval 类型）
  4. 智能体执行失败（自己启动的任务）
- 实现：消息中心轮询发现新消息 → 调 `new Notification(title, {body, icon})`

### 1.18 快捷键

Preferences 当前规划 15 个快捷键。**第一阶段真正接通 4 个**：
- `cmd+k` / `ctrl+k` 全局搜索（弹 Modal 搜患者/智能体/报告）
- `g p` 跳 Patients
- `g a` 跳 Agents
- `m` 打开消息中心 Dropdown

实现：在 `AppLayout` 内挂全局 `keydown` 监听。

### 1.19 跨 tab 同步

`new BroadcastChannel('auth')`：
- 登录成功 → `postMessage({type: 'login'})` → 所有 tab 重拉 `/me`
- 登出 → `postMessage({type: 'logout'})` → 所有 tab `clearSession()` + 跳 login

### 1.20 离线 fallback

- 网络断开（`navigator.onLine === false` 或 axios `ECONNABORTED`） → 显示顶部条 toast"网络已断开，正在重试"
- `VITE_USE_MOCK=true` 时所有 `apiClient.get` 强制返 mock 数据，便于离线 demo
- Service Worker 暂不实现，留占位（医院 IT 通常关 SW）

### 1.21 客户端审计上报

前端记录关键操作 → 调"匿名审计上报"endpoint（后端待规划，或复用 `DataAccessAspect` 切到具体 GET endpoint 即可自动审计）。

需要审计的前端动作（**穷尽**）：
- 查看患者档案（PatientDetail 进入）
- 查看处方详情（PrescriptionDetail 进入）
- 下载文件（任何 export endpoint）
- 修改字典 / 设置 / 用户 / 角色
- 跑智能体（RunNew 提交）

实现思路：每个上述动作 ≥ 后端有对应 GET/POST endpoint，让后端 `AuditLogAspect` 自动记录。前端**不需要单独上报**。

### 1.22 traceId 与 Sentry

- 所有请求生成 `X-Trace-Id`，后端 `traceId` 透传到 `ApiResult.traceId`
- 错误 toast 显示 traceId 末 8 位 + "复制" 按钮（方便用户报障）
- Sentry：`VITE_SENTRY_DSN` 配了才启用，DSN 空跳过

### 1.23 路由 returnUrl 处理

- 未登录访问 `/patients/123` → 跳 `/login?returnUrl=/patients/123`
- 登录成功 → `navigate(returnUrl || '/dashboard')`
- 防止 open redirect：returnUrl 必须以 `/` 开头且不能是 `//`（外站）

### 1.24 L1 新建文件清单

```
src/api/
  client.ts
  types.ts
  errorCodes.ts
  upload.ts
  download.ts
  auth.ts          (login / sso / logout / me / refresh)
  iam.ts
  cdr.ts
  workbench.ts
  agent.ts
  cohort.ts
  prompt.ts
  skill.ts
  knowledge.ts
  message.ts
  connector.ts
  report.ts
  monitoring.ts
  settings.ts
  cockpit.ts
  audit.ts
  his.ts            (B8 完成后写)

src/stores/
  auth.ts

src/router/
  guards.tsx

src/components/
  ErrorBoundary.tsx
  Forbidden.tsx
  GlobalSearchModal.tsx   (cmd+k)

.env.development
.env.mock
.env.production
```

**改动文件**：
- `vite.config.ts`（proxy）
- `src/main.tsx`（包 ErrorBoundary、Sentry init、BroadcastChannel）
- `src/router/index.tsx`（路由懒加载 + RequireAuth）
- `src/layout/AppLayout.tsx`（QueryClientProvider / Auth init）
- `src/layout/Header.tsx`（unread count 接 API、登出真清 token）
- `src/pages/Login.tsx`（真接 `authApi.login`）
- `src/stores/role.ts`（删除，roles 由 auth store 提供）

**LOC 预估**：1500（含错误码表、生成的 ts type 不计）

---

## 2. L2 · 鉴权与登录（依赖 L1）

### 2.1 Login (`src/pages/Login.tsx`)

- 路由：`/login`
- 当前 mock：`onFinish` 直接 navigate
- 用到的 endpoint：
  - `POST /api/v1/iam/auth/login` { username, password } → { token, refreshToken, user, permissions, roles, expiresAt }
  - `POST /api/v1/iam/auth/sso` { ticket }（SSO 入口，从 URL `?ticket=xxx` 拿）
- 业务动作 → endpoint：
  - 提交登录表单 → `authApi.login()` → 写 auth store + 跳 returnUrl
  - "记住我"勾选 → localStorage 持久化 token；不勾选 → sessionStorage
  - SSO 入口检测：URL 含 `?ticket=` 自动调 `/sso`
- 验收：
  - admin/admin123 登录成功跳 dashboard
  - 错误密码返 20003 → 表单红字提示"用户名或密码错误"
  - 网络断 → toast"无法连接服务器"
  - SSO ticket 模拟成功
- 风险：
  - 后端目前可能没实现 refreshToken；如果没有，前端走"过期跳登录"

### 2.2 全局登出（Header.tsx 内 Modal.confirm）

- endpoint：`POST /api/v1/iam/auth/logout`
- 动作：调 logout → `clearSession()` → BroadcastChannel 同步 → `navigate('/login')`
- 验收：登出后所有 tab 自动跳登录，token / localStorage / IndexedDB 全清

---

## 3. L3 · 工作台模块（Dashboard + 任务类 list/detail）

### 3.1 Dashboard (`src/pages/Dashboard.tsx`)

- 路由：`/dashboard`
- mock：`workbench.ts` / `patients.ts` / `dashboard.ts` / `messages.ts` / `agents.ts`
- 用到的 endpoint：
  - `GET /api/v1/workbench/dashboard/summary` → 总数 / 今日完成 / 风险分布
  - `GET /api/v1/workbench/todo-tasks` → 左栏待办列表
  - `GET /api/v1/cdr/patients/{id}` → 选中任务对应患者
  - `GET /api/v1/workbench/prescription-reviews/{id}` → 选中处方任务的详情快照
  - 各类任务子资源按 task.kind 路由到对应 detail endpoint
- 业务动作：
  - 任务卡片点击 → setSelectedId
  - 过滤桶切换（待办 / 待复核 / 完成）
  - 日期范围切换（今天 / 昨天 / 7d / 30d）
  - 风险等级 chip 切换
  - "查看完整档案" → navigate(`/patients/{id}`)
  - 右上 quick action → navigate
- 实时数据：30s 轮询 todo-tasks
- 验收：
  - 5 类任务（处方审 / 监测 / ADR / 出院教育 / 报告复核）都能渲染
  - 切换过滤无重复请求（debounce 300ms）
  - 风险等级 chip 累加过滤
- 风险：
  - todo-tasks 后端只返了基本字段，详情快照需要分别 fetch；选 task 后并发拉 patient + detail，注意 race condition（用 react-query 自动取消）

### 3.2 PrescriptionList (`/prescription-review`)

- mock：`prescriptions.ts`
- endpoint：`GET /api/v1/workbench/prescription-reviews`
- 业务动作：
  - 行点击 → navigate detail
  - 批量勾选（多选）+ 批量通过/退改/驳回 → `_batch-approve` / `_batch-amend` / `_batch-reject`
  - 单行通过/退改/驳回（行内按钮，stopPropagation） → `{id}/_approve` / `_amend` / `_reject`
- 验收：批量勾选数 > 0 才显示批量条；空批量勾选不可点

### 3.3 PrescriptionDetail (`/prescription-review/:id`)

- mock：`prescriptions.ts`
- endpoint：
  - `GET /api/v1/workbench/prescription-reviews/{id}` → 详情
  - `POST /api/v1/workbench/prescription-reviews/{id}/_approve` → 通过（带签字哈希）
  - `POST /api/v1/workbench/prescription-reviews/{id}/_amend` → 退改
  - `POST /api/v1/workbench/prescription-reviews/{id}/_reject` → 驳回
  - **B8 待补**：触发 HIS 签字 / SignoffTimeline 状态
- 业务动作：
  - 决策三选一（approve / amend / reject）→ submit
  - 决策回显 "签字哈希" → 取 SSO 票据（从 cookie/sessionStorage 拿）后端验证 + 哈希
  - 子组件 `SignoffTimeline`（components/clinical/his.tsx）展示签字状态
- 风险：
  - 签字哈希依赖 B8 `SsoSignService`，当前是 mock connector
  - 30 元/月封顶规则在 BillingService，详情页要展示"本月已加收 X 元 / 已封顶"

### 3.4 MonitoringList (`/monitoring`)

- mock：`workbench.ts`
- endpoint：
  - `GET /api/v1/workbench/monitoring-tasks`
  - `GET /api/v1/workbench/monitoring-tasks/{id}`
  - `POST /api/v1/workbench/monitoring-tasks/{id}/_resolve`
  - `POST /api/v1/workbench/monitoring-tasks/{id}/_escalate`
- 业务动作：行内"已处理" / "升级"按钮 → 对应 endpoint
- 验收：升级后任务 priority 自动 +1

### 3.5 AdverseEvents (`/adverse-events`)

- mock：`workbench.ts`
- endpoint：
  - `GET /api/v1/workbench/adr-reports`
  - `GET /api/v1/workbench/adr-reports/{id}`
  - `POST /api/v1/workbench/adr-reports` (创建)
  - **B8 待补**：`POST /api/v1/his/adr-submissions` (上报国家 ADR 系统)
- 业务动作：创建 ADR 报告 → 提交 → 触发 NMPA mock submission
- 风险：依赖 B8 NMPA connector

### 3.6 DischargeEducation (`/discharge-education`)

- mock：`workbench.ts`
- endpoint：
  - `GET /api/v1/workbench/discharge-education`
  - `GET /api/v1/workbench/discharge-education/{id}`
  - `POST /api/v1/workbench/discharge-education/_generate` (LLM 生成)
  - `POST /api/v1/workbench/discharge-education/{id}/_send` (短信下发)
- 业务动作：
  - 选患者 → 一键生成出院教育文档
  - 编辑文档 → 下发短信
- 风险：短信下发依赖 settings SMS 配置；生成依赖 ai-engine

### 3.7 RunNew (`/runs/new`)

- mock：`agents.ts` / `cohorts.ts`
- endpoint：
  - `GET /api/v1/agent/agents`（选智能体）
  - `GET /api/v1/cohort/cohorts`（选群组）
  - `GET /api/v1/cdr/patients`（选患者）
  - `POST /api/v1/cohort/cohorts/{id}/_run-agent` (群组跑)
  - **缺**：单患者跑智能体没有专用 endpoint，需要走 `AgentExecutionController` 反推（或新增 `/api/v1/agent/agents/{id}/_run-once` body 含 patientId）
- 缺口 🟡：单患者跑智能体的 endpoint，后端需要确认或新增
- 业务动作：提交后跳 `/agents/{id}/executions`

---

## 4. L4 · 患者档案（CDR）

### 4.1 PatientList (`/patients`)

- mock：`patients.ts`（80 条）
- endpoint：`GET /api/v1/cdr/patients?page=&size=&q=&ward=&riskLevel=`
- 业务动作：
  - 搜索框 q
  - ward / 风险等级筛选
  - 点击行 → navigate detail
- 验收：虚拟滚动；分页

### 4.2 PatientDetail (`/patients/:id`)

- mock：`patient-detail.ts` / `patient-executions.ts`
- endpoint（14 个子资源，**全量穷尽**）：
  1. `GET /api/v1/cdr/patients/{id}` 基本档案
  2. `GET /api/v1/cdr/patients/{id}/encounters` 就诊记录
  3. `GET /api/v1/cdr/encounters/_current-by-patient/{patientId}` 当前住院
  4. `GET /api/v1/cdr/patients/{id}/vitals` 生命体征
  5. `GET /api/v1/cdr/patients/{id}/labs` 化验
  6. `GET /api/v1/cdr/patients/{id}/imaging` 影像
  7. `GET /api/v1/cdr/patients/{id}/microbiology` 微生物
  8. `GET /api/v1/cdr/patients/{id}/progress-notes` 病程
  9. `GET /api/v1/cdr/patients/{id}/intake-output` 出入量
  10. `GET /api/v1/cdr/patients/{id}/surgeries` 手术
  11. `GET /api/v1/cdr/patients/{id}/medications` 用药
  12. `GET /api/v1/cdr/patients/{id}/allergies` 过敏
  13. `GET /api/v1/cdr/patients/{id}/diagnoses` 诊断
  14. `GET /api/v1/agent/patients/{patientId}/runs` 智能体运行历史
  15. `POST /api/v1/cdr/patients/_export` 档案导出
- 业务动作：
  - tab 切换（13 个 tab）按 tab 懒加载
  - "对该患者跑智能体" → navigate `/runs/new?patientId=`
  - "导出 PDF" → 触发 export
  - 查看 agent run → 弹 Modal 展示运行步骤
- 验收：tab 切换流畅，重复打开 tab 走缓存
- 风险：14 个子资源同时打开太多请求，必须懒加载

---

## 5. L5 · 群组（Cohort）

### 5.1 CohortList (`/cohorts`)

- endpoint：`GET /api/v1/cohort/cohorts`
- 业务动作：创建 / 编辑 / 删除 / 跑智能体 / 订阅
- 行内动作：`_subscribe` / `_unsubscribe` / `_refresh`

### 5.2 CohortDetail (`/cohorts/:id`)

- endpoint：
  - `GET /api/v1/cohort/cohorts/{id}` 详情
  - `GET /api/v1/cohort/cohorts/{id}/members` 成员
  - `GET /api/v1/cohort/cohorts/{id}/snapshots` 历史快照
  - `GET /api/v1/cohort/cohorts/{id}/runs` 运行历史
  - `POST /api/v1/cohort/cohorts/{id}/_run-agent` 跑智能体
  - `POST /api/v1/cohort/cohorts/{id}/_refresh` 刷新成员
  - `POST /api/v1/cohort/cohorts/{id}/_subscribe` / `_unsubscribe`
- 业务动作：tab 切换（成员 / 快照 / 运行历史） + 弹窗选智能体跑

### 5.3 CohortEditor (`/cohorts/new` / `/cohorts/:id/edit`)

- endpoint：
  - `POST /api/v1/cohort/cohorts` 创建
  - `PUT /api/v1/cohort/cohorts/{id}` 编辑
  - `PUT /api/v1/cohort/cohorts/{id}/rules` 仅改规则
- 业务动作：DSL 表单 → 提交

---

## 6. L6 · 智能体平台

### 6.1 AgentList (`/agents`)

- endpoint：`GET /api/v1/agent/agents`
- 业务动作：新增 / 编辑 / 复制 / 启停 / 删除（行内）

### 6.2 AgentDetail (`/agents/:id`)

- endpoint：
  - `GET /api/v1/agent/agents/{id}`
  - `GET /api/v1/agent/agents/{id}/versions`
  - `GET /api/v1/agent/agents/{id}/triggers`
  - `GET /api/v1/agent/agents/{id}/skills`
  - `POST /api/v1/agent/agents/{id}/_copy` / `_pause` / `_enable`
- 业务动作：版本管理（publish/canary/cancel-canary/rollback）、触发规则 CRUD（POST/PUT/DELETE）、Skill 绑定

### 6.3 AgentEditor (`/agents/new` | `/agents/:id/edit`)

- endpoint：`POST` 创建 / `PUT` 编辑 / `POST {id}/versions` 新版本
- 业务动作：表单（基本信息 + 编排 DAG + 关联 prompt/skill）

### 6.4 AgentExecutionHistory (`/agents/:id/executions`)

- endpoint：
  - `GET /api/v1/agent/executions?agentId={id}`
  - `GET /api/v1/agent/executions/{exId}`
  - `POST /api/v1/agent/executions/{exId}/_retry`
  - `POST /api/v1/agent/executions/{exId}/_cancel`
- 业务动作：行点击展开 step 详情；retry / cancel

### 6.5 AgentGroups / AgentGroupDetail / AgentGroupEditor

- endpoint：`/api/v1/agent/groups*`
  - `GET` 列表 / 详情
  - `POST` / `PUT` / `DELETE`
  - `POST /{id}/_run`（整组跑）
- 业务动作：CRUD + 整组运行

### 6.6 PromptTemplates / Detail / Editor

- endpoint：`/api/v1/prompt/templates*`（13 个）
  - 基础 CRUD
  - `GET/POST /{id}/versions` 版本
  - `POST /{id}/versions/{ver}/_publish|_canary|_rollback|_duplicate`
  - `GET/POST /{id}/test-cases` 测试用例
  - `POST /{id}/test-cases/{caseId}/_run` 跑测试用例
- 业务动作：在线编辑 + 一键跑测试集 + 灰度

### 6.7 Skills / SkillDetail / SkillEditor

- endpoint：`/api/v1/skill/skills*`
  - CRUD
  - `_subscribe` / `_unsubscribe`
  - `POST /_sync`（从外部 skill 市场拉清单）
  - `GET /{id}/invocations`（调用日志）
- 业务动作：订阅外部 Skill / 查看调用日志

---

## 7. L7 · 知识库

### 7.1 Knowledge (`/knowledge`)

- endpoint：`GET /api/v1/knowledge/bases`
- 业务动作：创建知识库 / 删除

### 7.2 KnowledgeDetail (`/knowledge/:id`)

- endpoint：
  - `GET /api/v1/knowledge/bases/{id}` 详情
  - `GET /api/v1/knowledge/bases/{id}/documents` 文档列表
  - `POST /api/v1/knowledge/bases/{id}/documents` 上传（multipart）
  - `GET /api/v1/knowledge/bases/{id}/documents/{docId}` 单文档元数据
  - `GET /api/v1/knowledge/bases/{id}/documents/{docId}/_preview` 预览
  - `POST /api/v1/knowledge/bases/{id}/documents/{docId}/_reindex` 重建索引
  - `DELETE /api/v1/knowledge/bases/{id}/documents/{docId}`
  - `POST /api/v1/knowledge/bases/{id}/_reindex` 整库重建
- 业务动作：上传文档（拖拽 + 进度）/ 预览 PDF / 删除文档 / 重建索引
- 风险：PDF 预览组件用 `pdf.js`，大文件流式加载

### 7.3 KnowledgeEditor (`/knowledge/new` | `/knowledge/:id/edit`)

- endpoint：`POST` 创建 / `PUT` 编辑 / `DELETE`
- 业务动作：表单（名称 / 描述 / 类别 / RAG 参数）

### 7.4 知识检索（被 PromptEditor / AgentEditor 调用）

- endpoint：
  - `POST /api/v1/knowledge/_search`
  - `GET /api/v1/knowledge/search-history`

---

## 8. L8 · 报告

### 8.1 ReportList (`/reports`)

- endpoint：`GET /api/v1/report/reports`
- 业务动作：行点击进 detail；过滤 status / dateRange

### 8.2 ReportDetail (`/reports/:id`)

- endpoint（15 个）：
  - `GET /api/v1/report/reports/{id}` 详情
  - `GET /api/v1/report/reports/{id}/sections` 章节
  - `PUT /api/v1/report/reports/{id}/sections` 编辑章节
  - `GET /api/v1/report/reports/{id}/references` 引用
  - `POST /api/v1/report/reports/{id}/references` 加引用
  - `DELETE /api/v1/report/reports/{id}/references/{refId}` 删引用
  - `GET /api/v1/report/reports/{id}/audit-events` 审计事件
  - `POST /api/v1/report/reports/{id}/_submit` 提交审核
  - `POST /api/v1/report/reports/{id}/_approve` 批准
  - `POST /api/v1/report/reports/{id}/_reject` 退回
  - `POST /api/v1/report/reports/{id}/_publish` 发布
  - `POST /api/v1/report/reports/{id}/_archive` 归档
  - `POST /api/v1/report/reports/{id}/_export` 导出
- 业务动作：复杂的工作流（draft → submit → approve / reject → publish → archive）；导出 PDF/docx

---

## 9. L9 · 消息中心

### 9.1 Messages (`/messages`)

- endpoint（9 个）：
  - `GET /api/v1/message/messages?cat=&status=`
  - `GET /api/v1/message/messages/{id}`
  - `POST /api/v1/message/messages/{id}/_read`
  - `POST /api/v1/message/messages/{id}/_unread`
  - `POST /api/v1/message/messages/{id}/_archive`
  - `POST /api/v1/message/messages/{id}/_delete`
  - `POST /api/v1/message/messages/_batch-read`
  - `POST /api/v1/message/messages/_read-all`
  - `GET /api/v1/message/inbox/unread-count`（Header 用）
- 业务动作：
  - 列表点击 → 标已读 + 进详情
  - 批量勾选 → 批量标已读
  - 一键全部已读
  - 回复 / 归档 / 转发（回复目前是 mock，需要新 endpoint，**缺口**）
- 缺口 🟡：消息回复 / 转发 endpoint 未规划（如果 message 是单向通知则不需要）

---

## 10. L10 · 个人设置与偏好

### 10.1 Profile (`/profile`)

- endpoint（13 个，ProfileController）：
  - `GET /api/v1/iam/profile`
  - `PUT /api/v1/iam/profile`
  - `POST /api/v1/iam/profile/_change-password`
  - `GET/POST /api/v1/iam/profile/tokens` `DELETE /tokens/{id}` API token
  - `GET /api/v1/iam/profile/sessions` `DELETE /sessions/{id}` 活跃会话
  - `GET /api/v1/iam/profile/bindings` `POST/DELETE /bindings/{provider}` 第三方账号绑定
  - `GET/PUT /api/v1/iam/profile/preferences`
- 业务动作：改名 / 改头像 / 改密码 / 管理 token / 踢出会话 / 解绑 SSO

### 10.2 Preferences (`/preferences`)

- endpoint：`GET/PUT /api/v1/iam/profile/preferences`
- 业务动作：主题 / 强调色 / 字体大小 / 紧凑模式 / 等宽字体 / 通知偏好 / 快捷键 / 默认列表偏好
- 验收：刷新页面偏好持久（来自后端）

---

## 11. L11 · 驾驶舱（依赖 B7）

### 11.1 DirectorDashboard (`/cockpit/director`)

- endpoint：`GET /api/v1/cockpit/director`
- 返回 envelope：`{ asOf, generatedAt, data: { ... } }`
- 业务动作：banner 显示 asOf；下拉刷新 → `POST /api/v1/cockpit/_refresh`（仅 admin）

### 11.2 HospitalCockpit (`/cockpit/hospital`)

- endpoint：`GET /api/v1/cockpit/hospital`

### 11.3 OperationsCockpit (`/cockpit/operations`)

- endpoint：`GET /api/v1/cockpit/operations`

每页 5+ 图表 + 6+ KPI 卡片。

---

## 12. L12 · 管理后台 · 数据接入

### 12.1 ConnectorList (`/admin/connectors`)

- endpoint：
  - `GET /api/v1/connector/connectors`
  - `POST /{id}/_start|_stop|_pause|_resume|_test`
  - `POST /_test`（不带 id 的 test，预检）
  - `GET /{id}/events`（事件流，5s 轮询）
- 业务动作：行内启停 / 测试

### 12.2 ConnectorDetail / Editor

- endpoint：
  - `GET/POST/PUT/DELETE /api/v1/connector/connectors/{id}`
  - `GET /{id}/events`
- 业务动作：表单编辑 + 测试连接

### 12.3 MappingList / Detail / Editor

- endpoint（9 个）：
  - `GET/POST/PUT/DELETE /api/v1/connector/mappings*`
  - `GET /{id}/versions`
  - `POST /{id}/_test` 试跑映射
  - `POST /{id}/versions/{version}/_publish` 发布
  - `POST /{id}/versions/{version}/_rollback` 回滚
- 业务动作：DSL 编辑 + 试跑（输入样本 → 输出结果）+ 版本管理

### 12.4 DictionaryList (`/admin/dictionaries`)

- endpoint（6 个）：
  - `GET /api/v1/connector/dictionaries`
  - `GET /{code}/entries`
  - `POST /{code}/entries/{id}/_confirm` 确认匹配
  - `POST /{code}/entries/{id}/_reject` 拒绝匹配
  - `POST /{code}/entries/_batch-auto` 批量自动匹配
  - `POST /{code}/entries/_import` Excel 导入
- 业务动作：左侧字典清单 + 右侧条目表格；手工确认 / 拒绝 / 批量自动 / Excel 导入

### 12.5 DataQuality (`/admin/data-quality`)

- endpoint：
  - `GET /api/v1/connector/data-quality/summary`
  - `GET /api/v1/connector/data-quality/coverage`
  - `GET /api/v1/connector/data-quality/anomalies`
- 业务动作：仪表盘展示；点击异常跳详情（详情走 mappings 或 connectors 的具体记录）

### 12.6 DataImport (`/admin/data-import`)

- endpoint（10 个）：
  - `GET /api/v1/connector/import-tasks`
  - `POST` 创建（含上传文件）
  - `GET /{id}` 详情
  - `POST /{id}/_start|_pause|_resume|_cancel|_retry`
  - `GET /{id}/events` 进度事件（5s 轮询）
  - `POST /{id}/lines/{lineNo}/_retry` 单行重试
- 业务动作：上传 zip/csv → 启动 → 监听进度（进度条） → 失败行清单 → 单行重试

---

## 13. L13 · 管理后台 · 组织（IAM）

### 13.1 Users (`/admin/users`)

- endpoint：
  - `GET/POST /api/v1/iam/users`
  - 行内 `_reset-password` / `_disable` / `_enable` / `_unlock`
  - `POST /_sync-his` 从 HIS 同步用户
- 业务动作：搜索 / 过滤 / 创建 / 重置密码 / 启停 / 解锁 / HIS 同步

### 13.2 UserDetail / UserEditor

- endpoint：
  - `GET/PUT/DELETE /api/v1/iam/users/{id}`
  - `DELETE /{id}/sessions/{sid}` 踢出会话
- 业务动作：tab 切换（基本信息 / 角色 / 会话 / 审计） + 角色分配（多选）

### 13.3 Roles / RoleDetail / RoleEditor (`/admin/roles*`)

- endpoint（7 个）：
  - `GET/POST/PUT/DELETE /api/v1/iam/roles*`（按 code）
  - `POST /{code}/_duplicate` 复制
  - `GET /{code}/changes` 变更历史
  - `GET /api/v1/iam/permissions` 权限清单
  - `GET /api/v1/iam/permissions/_by-category` 分类
- 业务动作：权限树勾选 + 保存 + 复制角色 + 查看变更历史

### 13.4 Departments (`/admin/depts`)

- endpoint：
  - `GET /api/v1/iam/depts/tree`
  - `GET /{id}` 详情
  - `POST/PUT/DELETE`
  - `GET /{id}/_stats` 统计（人数 / 任务数）
- 业务动作：树形 CRUD + 拖拽改父级（**待规划**：拖拽改父级需要新 endpoint 或在 PUT 里支持 parentId）

---

## 14. L14 · 管理后台 · 审计

### 14.1 AuditLog (`/admin/audit-logs`)

- endpoint：
  - `GET /api/v1/audit-logs`
  - `GET /api/v1/audit-logs/{id}`
  - `POST /api/v1/audit-logs/_export-csv`
- 业务动作：列表 / 详情 / CSV 导出

### 14.2 AgentExecutions (admin 全局) (`/admin/agent-executions`)

- endpoint（5 个，AgentExecutionController）：
  - `GET /api/v1/agent/executions`（全局）
  - `GET /api/v1/agent/executions/{id}`
  - `POST /api/v1/agent/executions/{id}/_retry`
  - `POST /api/v1/agent/executions/{id}/_cancel`
- 业务动作：跨 agent 看所有执行 + 详情 step 树展开

### 14.3 AgentExecutionDetail (`/admin/agent-executions/:id`)

- 同上的 `{id}` 详情 + 包含 step 详情 / token 用量 / LLM 调用 trace

---

## 15. L15 · 管理后台 · 系统

### 15.1 Settings (`/admin/settings`)

- endpoint（28 个，SettingsController 是巨型 controller）：
  - LLM 配置：`GET/PUT /llm` `_test` / `_test-all`
  - LLM 端点池：`GET /llm/endpoints` `POST /llm/endpoints` `PUT/DELETE /llm/endpoints/{id}` `POST /llm/endpoints/{id}/_set-default`
  - SMTP：`GET/PUT /smtp` `_test`
  - SMS：`GET/PUT /sms` + 模板 CRUD `/sms/templates`
  - 密码策略：`GET/PUT /password`
  - 安全策略：`GET/PUT /security`
  - SSO 提供商：`GET /sso/providers` + CRUD + `_test`
  - 备份：`GET /backup/history` `POST /backup/_run-now`
  - 系统信息：`GET /system` `GET /system/cluster` `GET /system/license`
- 业务动作：tab 多达 9 个（LLM / SMTP / SMS / 密码 / 安全 / SSO / 备份 / 集群 / License）

### 15.2 Monitoring (`/admin/monitoring`)

- endpoint：
  - `GET /api/v1/monitoring/snapshot` 总览
  - `GET /api/v1/monitoring/metrics` 趋势
  - `GET /api/v1/monitoring/connector-rates` 接入率
  - `GET /api/v1/monitoring/cluster` 集群
- 业务动作：图表 + 5s 轮询 snapshot

### 15.3 系统告警（被 Monitoring + Header 共用）

- endpoint（AlertController，5 个）：
  - `GET /api/v1/settings/alerts`
  - `GET /api/v1/settings/alerts/{id}`
  - `POST /{id}/_ack` 确认
  - `POST /{id}/_resolve` 解决
  - `POST /_webhook`（外部告警接入，前端不调）
- 业务动作：列表 + ack / resolve

### 15.4 SysDict（被多页面引用）

- endpoint（SysDictController，3 个）：
  - `GET /api/v1/settings/dict/units` 计量单位
  - `GET /api/v1/settings/dict/observation-codes` 观察项
  - `GET /api/v1/settings/dict/atc` ATC 药物分类
- 用途：表单下拉 / 自动补全。前端 `useQuery` 配 1h 缓存。

---

## 16. L16 · 院内集成（HIS，**依赖 B8 controller**）

⚠️ 当前 HIS 模块只有 entity/service/adapter，**没有任何 controller**。下列 endpoint 是**预期清单**，B8 必须落地。

### 16.1 BillingChargeList (`/admin/billing-charges`)

- 预期 endpoint：
  - `GET /api/v1/his/billing-charges` 列表（含状态 / 月度统计）
  - `GET /api/v1/his/billing-charges/{id}` 详情
  - `POST /api/v1/his/billing-charges/{id}/_retry` 重推
  - `POST /api/v1/his/billing-charges/_dead-letter-resubmit` 死信重投
  - `GET /api/v1/his/billing-charges/{id}/_evidence-bundle` 取证包
- 业务动作：列表 / 月度统计图 / 行内重推 / 30 元封顶规则展示
- 风险：30 元/月封顶规则前端要清晰展示"本月已 X 元 / 已封顶（{accumDays} 天）"

### 16.2 BillingChargeDetail (`/admin/billing-charges/:id`)

- endpoint：`GET /{id}` + `_evidence-bundle` 下载（ZIP）
- 业务动作：详情含：处方原始 / 签字时间线 / 写回状态 / 计费明细 / 证据包下载

### 16.3 HisIntegrationMonitor (`/admin/his-integration`)

- endpoint：
  - `GET /api/v1/his/push-logs` 推送日志列表
  - `GET /api/v1/his/push-logs/{id}` 单条
  - `POST /api/v1/his/push-logs/{id}/_retry` 重推
- 业务动作：30s 轮询；按 resourceType 过滤；trend 图（7 天）

### 16.4 HisPushDetail (`/admin/his-integration/:id`)

- 详情含：请求 body / 响应 body / 重试历史

### 16.5 AdrSubmissionLog (`/admin/adr-submissions`)

- endpoint：
  - `GET /api/v1/his/adr-submissions`
  - `GET /api/v1/his/adr-submissions/{id}`
  - `POST /api/v1/his/adr-submissions/{id}/_retry`
- 业务动作：上报状态 / NMPA ack / causality 评估

### 16.6 SignoffTimeline（嵌入 PrescriptionDetail 的组件）

- 预期 endpoint：
  - `GET /api/v1/his/signoffs/by-prescription/{prescriptionId}`
  - `POST /api/v1/his/signoffs/_pharmacist-decide`（药师决策 + SSO 票据 + 计费触发）
- 业务动作：处方 detail 进入时拉签字时间线；药师决策点击后调上面 endpoint

### 16.7 缺口列表

| 缺口 | 优先级 |
|---|---|
| HIS controller 全无 | P0（B8 阻塞） |
| `/api/v1/his/signoffs/_pharmacist-decide` 设计 | P0（药师签字主入口） |
| `_evidence-bundle` 返回格式（ZIP base64? S3 链接?） | P1 |
| 死信重投 endpoint 是否合并到 `_retry` | P1 |

---

## 17. 全局 manual smoke test checklist

下列清单覆盖 **70+ 项**，逐个 manual 验证。

### 17.1 鉴权 / 路由

- [ ] 未登录访问 `/dashboard` → 跳 `/login?returnUrl=/dashboard`
- [ ] 登录 admin/admin123 成功 → 跳 dashboard
- [ ] 错误密码 → 表单红字"用户名或密码错误"
- [ ] 网络断 → toast"无法连接服务器"
- [ ] 登录后刷新页面 → token 保持，用户信息保持
- [ ] 8h 过期前 5min → toast"会话即将过期"
- [ ] 8h 过期后任意请求 → 401 → 自动登出跳登录
- [ ] 登出 → 所有 tab 同步跳登录
- [ ] 普通药师角色访问 `/admin/users` → 403 / 跳 Forbidden
- [ ] returnUrl 包含 `//evil.com` → 拒绝跳转，跳 dashboard
- [ ] 浏览器前进后退 → URL search params 正确恢复列表过滤

### 17.2 Dashboard

- [ ] 5 类任务桶可切换
- [ ] 风险等级 chip 累加过滤
- [ ] 任务卡片点击 → 选中态 + 右栏患者信息更新
- [ ] "查看完整档案" → navigate patient detail
- [ ] 30s 后自动刷新 todo-tasks（开 devtools 看）
- [ ] 切回前台立即刷新（visibilitychange）

### 17.3 处方审方主流程

- [ ] 列表行点击 → 详情页
- [ ] 批量勾选 ≥ 1 → 批量条出现
- [ ] 批量通过 → toast 成功 → 列表刷新
- [ ] 单行通过 → toast 成功
- [ ] 详情页通过 → 触发 HIS 签字（SignoffTimeline 状态变化）
- [ ] 30 元封顶规则展示
- [ ] 签字哈希正确写库（需后端日志验证）
- [ ] 退改 / 驳回 流程同上

### 17.4 患者档案

- [ ] 14 个 tab 切换流畅
- [ ] 化验 tab 懒加载（开网络面板看）
- [ ] 重复打开同 tab 走缓存
- [ ] 导出 PDF 触发下载

### 17.5 智能体

- [ ] 新建 agent → 编辑 → 发布版本 → canary → rollback → cancel-canary
- [ ] 跑一次 agent → 跳执行历史 → 5s 轮询直到 success
- [ ] retry / cancel 按钮工作
- [ ] AgentGroup `_run` 触发组内 agent 批跑

### 17.6 知识库

- [ ] 创建 KB → 上传 PDF（进度条）→ 预览 → reindex
- [ ] 文档大小 > 50MB → 拒绝
- [ ] 文档类型非白名单 → 拒绝
- [ ] 删除 KB → 二次确认 → 成功
- [ ] 检索弹窗（PromptEditor 内）能拉 search-history

### 17.7 报告

- [ ] draft → submit → approve → publish → archive 完整流程
- [ ] reject 退回 → 重新 submit
- [ ] sections 编辑 + references 增删
- [ ] 导出 PDF / docx

### 17.8 消息中心

- [ ] Header 红点数量正确（30s 轮询）
- [ ] 点击告警 → 跳 messages?cat=alert
- [ ] 列表点击 → 标已读 + 详情
- [ ] 批量勾选 → 批量已读
- [ ] 一键全部已读
- [ ] 归档 / 删除
- [ ] BroadcastChannel：A tab 标已读 B tab 同步

### 17.9 管理后台

- [ ] Connector start/stop/test 工作
- [ ] Mapping 试跑（输入样本 → 输出结果）
- [ ] Dictionary Excel 导入（< 100MB）
- [ ] DataImport 上传 zip → 进度条 → 失败行单独重试
- [ ] User 重置密码 / 启停 / 解锁
- [ ] Role 复制 / 变更历史
- [ ] Department 树 CRUD
- [ ] AuditLog 过滤 + CSV 导出
- [ ] Settings 9 个 tab 全部加载 + 保存 + test 按钮
- [ ] Monitoring 5s 轮询 snapshot
- [ ] 告警 ack / resolve

### 17.10 HIS 集成（B8 完成后）

- [ ] BillingCharge 行内重推
- [ ] BillingChargeDetail 取证包 ZIP 下载
- [ ] HisIntegrationMonitor 30s 轮询 + resourceType 过滤
- [ ] ADR 上报 retry
- [ ] PrescriptionDetail 触发药师决策 → 30 元加收（封顶生效）

### 17.11 驾驶舱（B7 完成后）

- [ ] 三个驾驶舱页面均显示 `asOf` + `generatedAt`
- [ ] admin 角色看到"立即刷新"按钮 → 触发 `_refresh` → 5s 后数据更新
- [ ] 非 admin 角色"立即刷新"按钮隐藏

### 17.12 异常情况

- [ ] 网络断 → 顶部条 toast"网络已断开"
- [ ] 502 后端挂 → toast"系统繁忙" + Sentry 上报
- [ ] 后端返 10409 乐观锁 → Modal"数据已被他人修改"
- [ ] 后端返 10429 限流 → toast"操作过于频繁"，指数退避自动重试 1 次
- [ ] 同时打开 3 个 tab → BroadcastChannel 不重复刷新

### 17.13 性能

- [ ] PatientList 1000 条数据虚拟滚动流畅
- [ ] HisIntegrationMonitor 120 条不卡
- [ ] 首次 bundle < 1MB（route lazy import 生效）
- [ ] 详情页 tab 懒加载不并发

### 17.14 浏览器兼容

- [ ] Chrome 120+
- [ ] Edge 120+
- [ ] 国产浏览器（360 / QQ 不强求，作客户演示用 Chrome）

### 17.15 多角色场景

- [ ] 药师：能进 dashboard / patients / prescription / monitoring / messages / profile
- [ ] 药师：不能进 admin/*（403）
- [ ] 主任：能进 dashboard + cockpit/director
- [ ] 管理员：能进所有，含 admin/*
- [ ] 院领导：能进 cockpit/hospital

---

## 18. 阶段依赖与执行顺序

```
L1 公共基础设施 (前置)
  ├─ L2 鉴权登录
  ├─ L3 工作台（依赖 L2）
  ├─ L4 患者档案
  ├─ L5 群组
  ├─ L6 智能体平台
  ├─ L7 知识库
  ├─ L8 报告
  ├─ L9 消息中心
  ├─ L10 个人设置
  ├─ L11 驾驶舱（依赖 B7）
  ├─ L12 数据接入
  ├─ L13 组织 IAM
  ├─ L14 审计
  ├─ L15 系统设置
  └─ L16 院内集成（依赖 B8 controller）

L17 全局 smoke test（最后做）
```

L1 必须最先（所有后续依赖 axios + auth store + 路由守卫）。
L2-L15 可以并行（除驾驶舱依赖 B7，HIS 依赖 B8）。

---

## 19. 工作量重新估算

| 阶段 | LOC 改动 | 复杂度 |
|---|---|---|
| L1 公共基础设施 | 1500 | 高（错误码 / 拦截器 / store / 守卫 / Sentry） |
| L2 鉴权登录 | 200 | 中 |
| L3 工作台（7 page）| 700 | 高（Dashboard 复杂） |
| L4 患者档案（2 page，14 子资源）| 600 | 高 |
| L5 群组（3 page）| 300 | 中 |
| L6 智能体平台（11 page）| 1200 | 高（DAG / 版本管理） |
| L7 知识库（3 page）| 350 | 中（上传 + 预览） |
| L8 报告（2 page，复杂工作流）| 450 | 高 |
| L9 消息中心（1 page）| 200 | 低 |
| L10 个人设置（2 page）| 300 | 中 |
| L11 驾驶舱（3 page）| 350 | 中（图表） |
| L12 数据接入（10 page）| 900 | 高（DSL 编辑 + 试跑） |
| L13 组织（7 page）| 600 | 中 |
| L14 审计（3 page）| 200 | 低 |
| L15 系统（2 page）| 700 | 高（Settings 9 tab） |
| L16 HIS 集成（6 page）| 500 | 中（依赖 B8） |
| 全局 smoke test | - | 0.5h × 70 项 ≈ 6h manual |
| **合计** | **~9050 LOC** | 含基础设施 |

按 10 个 agent 并行（每 agent 一个 L 模块），实际并行墙钟时间 ≈ 4-5h。
B7/B8 阻塞的 L11/L16 在 B7/B8 完成后单独追加 2h。

---

## 20. 触发条件

启动联调前必须满足：

- [x] B6 完成（已）
- [ ] B7 驾驶舱物化视图 + e2e 全过
- [ ] B8 HIS 集成：补齐 `BillingChargeController` / `HisPushLogController` / `AdrSubmissionController` / `SignoffController` 四个 controller，含 `_pharmacist-decide` / `_evidence-bundle` / `_retry` / `_dead-letter-resubmit` 全部端点
- [ ] B8 e2e 全过
- [ ] springdoc-openapi 已起，`/v3/api-docs` 拉得到 swagger.json
- [ ] 后端确认所有 endpoint 的 `Result<T>` 响应格式一致

---

## 21. 风险与注意

1. **CORS**：dev vite proxy，prod nginx 同源。后端 `CorsConfig` 已开 `localhost:18800`
2. **大列表分页**：所有列表 page 都必须做分页 + 虚拟滚动；mock 数据 80~120 条容易让前端"作弊"，真实可能 10k+
3. **乐观更新**：标已读 / 订阅这类轻动作用 TanStack Query `onMutate` 乐观更新；写后回滚 onError
4. **Idempotency-Key**：所有 `_batch-*` / 创建 / `_run` 类全部加（client.ts 自动注入）
5. **HIS 签字 SSO 票据**：B8 设计待定，前端预留 `getSsoTicket()` helper（先从 cookie 拿，没有就 mock 一个）
6. **驾驶舱物化视图刷新**：显示 asOf；admin 可点"立即刷新"调 `_refresh`
7. **审计日志容量**：AuditLog 列表无上限，必须强制分页 size=50，禁止 size=999
8. **Profile 头像上传**：MinIO 未启用，先用 base64 内嵌（< 200KB）回传后端，后续切 MinIO 时改成预签名 URL
9. **知识库 PDF 预览**：用 pdf.js，大文件流式加载，避免一次性下载
10. **Settings 9 个 tab 巨型**：组件按 tab 拆 9 个子组件 lazy load
11. **跨模块 mock 引用清除**：63 个 page 全部去掉 `from '@/mock'`，改 `from '@/api/...'`。`@/mock` 目录保留作 `.env.mock` 离线 demo
12. **类型生成**：openapi-typescript 生成的 type 名可能和手写不一致，必须建 mapping 层
13. **TanStack Query devtools**：dev 环境开启，prod 关闭
14. **错误码与后端对齐**：本文 1.5 节的错误码表需要在 L1 开始前和后端 PO 对一遍，差异即修
15. **Login 是 mock 当前严重问题**：B8/B7 完成前前端 Login 都跑不通 e2e，必须 L1+L2 优先
16. **菜单权限过滤**：Sidebar 根据 `auth.permissions` 过滤菜单项（当前 menu.ts 的 `permission?` 字段还没用上）
17. **iam.permissions endpoint**：`GET /api/v1/iam/permissions` + `_by-category` 用于 RoleEditor 渲染权限树，要确认后端返了完整 33 个权限码
18. **DataImport 进度事件**：5s 轮询 `events` endpoint 可能压力大，将来改 SSE
19. **Reports 工作流复杂**：6 个状态机动作（submit/approve/reject/publish/archive/export），UI 用 Steps + 弹窗
20. **多角色 scope 切换**：当前 `useRoleStore` 是 demo 用，真实环境登录后用户角色不变；保留切换可考虑作为"超管模拟视角"

---

## 22. 文档维护

本文档落地后**不再做整体重写**。若后续发现遗漏：
- 后端新增 endpoint → 加到对应 L 章节
- 前端新增 page → 加到对应 L 章节并补 smoke test
- 缺口被补齐 → 把 0.4 节缺口表打勾

> 本次审计扫描了 65 个前端 page / 25 个 mock 文件 / 37 个后端 controller / 213 个 endpoint 方法 / 33 个 permission code，覆盖率 100%。
