# 07 - RBAC 权限模型

> 院内 AI 系统 - 用户 / 角色 / 权限 / 数据范围
>
> 版本：v0.1 · 日期：2026-05-19

## 设计层次

```
用户 (User)
   │
   │ ── 1:N ── 科室 (Department)        ── 数据范围（行级权限）
   │                                       决定"能看哪些患者"
   │
   └ ── M:N ── 角色 (Role)
                  │
                  └ ── M:N ── 权限点 (Permission)
                                  │
                                  └─ 操作授权（功能权限）
                                     决定"能做哪些动作"
```

**两条独立维度**：
1. **功能权限**（能做什么）：用户 → 角色 → 权限点 → 操作
2. **数据权限**（能看什么）：用户 → 科室 → 数据范围规则

两者**交集生效**：你既要有"审方"功能权限，又要数据权限能看到这个患者。

---

## 1. 用户 (User)

- 一个用户**可属于多个科室**，标记一个 `is_primary` 为主科室
- 一个用户**可有多个角色**（如 `pharmacist` + `cohort_creator`）

```sql
iam_user
iam_user_dept (user_id, dept_id, is_primary)
iam_user_role (user_id, role_id)
```

## 2. 角色 (Role)

### 内置角色（系统级，不可删）

| Code | 名称 | 说明 |
|------|------|------|
| `super_admin` | 超级管理员 | 跨租户、全部权限（仅 SaaS 端用，私有化禁用）|
| `admin` | 管理员 | 单家医院的全部业务管理权限（除系统设置）|
| `implementor` | 实施工程师 | Connector / Mapping / 字典 / 数据质量；查看患者只读 |
| `chief_pharmacist` | 主任药师 | 全院药师业务 + 智能体管理 + 群组管理 |
| `pharmacist` | 药师 | 本科室药师业务 |
| `physician` | 临床医师 | 只读患者 + 审方结果查看（不能审）|

### 自定义角色

可以在管理后台创建，绑定任意权限点组合。常见自定义：
- `cohort_creator`（专门管群组的）
- `kb_curator`（专门管知识库的）

## 3. 权限点 (Permission)

所有权限点格式：`{module}:{action}`

### 完整权限点清单

#### Workbench 模块
```
prescription:view          查看审方单
prescription:review        审方决策
monitoring:view            查看监护任务
monitoring:handle          处理监护任务
adr:view                   查看 ADR
adr:create                 上报 ADR
adr:submit_national        上报国家系统
education:generate         生成出院教育
education:deliver          推送出院教育
```

#### CDR 模块
```
patient:view               查看患者
patient:export             导出患者数据
patient:sensitive          查看敏感字段（身份证完整 / 电话原文）
```

#### Cohort 模块
```
cohort:view                查看群组
cohort:manage              管理群组（增删改）
cohort:execute             执行群组任务
cohort:share               群组共享给其他人 / 部门
```

#### Agent 模块
```
agent:view                 查看智能体
agent:manage               配置智能体
agent:publish              发布智能体（含灰度/全量/回滚）
agent:test                 测试智能体
agent_group:manage         管理智能体组 (DAG)
```

#### Connector 模块（实施 / 管理员）
```
connector:manage           管理 Connector
mapping:manage             管理 Mapping
mapping:publish            发布 Mapping
dictionary:manage          管理字典
dictionary:auto_match      LLM 自动匹配字典
data_quality:view          查看数据质量
data_import:manage         管理数据回灌任务
```

#### Knowledge 模块
```
knowledge:view             查看知识库
knowledge:manage           管理知识库
knowledge:upload           上传文档
```

#### Prompt 模块
```
prompt:view                查看 Prompt 模板
prompt:manage              管理 Prompt 模板
prompt:publish             发布版本
```

#### IAM 模块
```
iam:user_manage            用户管理
iam:role_manage            角色权限管理
iam:dept_manage            科室管理
```

#### Audit 模块
```
audit:view                 查看审计日志
audit:export               导出审计日志
audit:view_all             查看全院（否则只能看本科室）
```

#### System 模块
```
system:settings            系统设置
system:llm_config          LLM 配置
system:integration         外部 Skill 系统对接配置
```

## 4. 角色与权限映射矩阵

> ✅ = 完整 · 🟡 = 受限 · ❌ = 无

| 权限点 | super_admin | admin | implementor | chief_pharmacist | pharmacist | physician |
|--------|:-:|:-:|:-:|:-:|:-:|:-:|
| prescription:view | ✅ | ✅ | ✅ 只读 | ✅ | ✅ | ✅ 只读 |
| prescription:review | ✅ | ✅ | ❌ | ✅ | ✅ | ❌ |
| monitoring:view | ✅ | ✅ | ❌ | ✅ | ✅ | ❌ |
| monitoring:handle | ✅ | ✅ | ❌ | ✅ | ✅ | ❌ |
| adr:create | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ |
| education:generate | ✅ | ✅ | ❌ | ✅ | ✅ | ❌ |
| patient:view | ✅ | ✅ | ✅ 只读 | ✅ | ✅ | ✅ |
| patient:export | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ |
| patient:sensitive | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ |
| cohort:view | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ |
| cohort:manage | ✅ | ✅ | ❌ | ✅ | 🟡 自创 | ❌ |
| cohort:execute | ✅ | ✅ | ❌ | ✅ | ✅ | ❌ |
| agent:view | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ |
| agent:manage | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ |
| agent:publish | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ |
| agent:test | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ |
| connector:manage | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| mapping:manage | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| dictionary:manage | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| data_quality:view | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| knowledge:manage | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ |
| prompt:manage | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ |
| iam:user_manage | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| iam:role_manage | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| iam:dept_manage | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| audit:view | ✅ | ✅ | ✅ | ✅ | 🟡 仅自己 | ❌ |
| audit:view_all | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| audit:export | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| system:settings | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| system:integration | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |

## 5. 数据范围（行级权限）

功能权限解决"能不能操作"，**数据范围**解决"能看到哪些行"。

### 数据范围维度

| 维度 | 用于哪些资源 |
|------|------------|
| 科室 (dept_id) | 患者、就诊、医嘱、审方、监护任务、ADR、出院教育 |
| 创建人 (created_by) | 群组、智能体、Prompt、知识库（私有可见性时）|
| 可见性 (visibility) | 群组、知识库（public / department / private 三档）|

### 五档"科室范围"

| 范围 | 说明 | 谁有 |
|------|------|------|
| `ALL` | 全院 | super_admin / admin / chief_pharmacist |
| `DEPT_AND_SUB` | 本科室及子科室 | （目前不用，备用）|
| `DEPT` | 仅本科室（用户的所有科室）| pharmacist / physician |
| `MINE` | 仅自己创建 / 接手 | 自定义场景 |
| `NONE` | 看不到 | — |

### 计算逻辑

```java
// 伪代码
List<Long> dataScopeDepts = computeDataScope(currentUser);

// 范围拼到 SQL where
String sql = """
  SELECT ... FROM cdr_patient p
  JOIN cdr_encounter e ON e.patient_id = p.id AND e.status='in_progress'
  WHERE e.current_dept_id IN (#{dataScopeDepts})
""";
```

**实现位置**：`iam.security.DataScopeHelper`，通过 MyBatis Interceptor 或 service 层手动拼接。

### 越权访问示例

| 场景 | 处理 |
|------|------|
| 药师 A（心内科）尝试看 患者 B（在肾内科）| 列表查不出；详情访问返回 404（不告诉是否存在）|
| 药师 A 通过分享链接 `?patientId=B` 直接访问 | 服务端再校验，拒绝 |
| 药师 A 在群组里看到肾内科患者（因为群组定义包含跨科室）| 群组本身允许，但点详情时单独校验 |

## 6. 实现机制

### Spring Security + 自定义注解

```java
// Controller
@RestController
public class PrescriptionReviewController {

    @GetMapping("/api/v1/workbench/prescription-reviews/{id}")
    @PreAuthorize("@auth.has('prescription:view')")
    @DataScope(resource = "patient", field = "p.dept_id")
    public R<PrescriptionReviewDetailVO> detail(@PathVariable Long id) { ... }

    @PostMapping("/api/v1/workbench/prescription-reviews/{id}/_review")
    @PreAuthorize("@auth.has('prescription:review')")
    @Auditable(action = "prescription:review:decision")
    public R<Void> review(@PathVariable Long id, @RequestBody ReviewRequest req) { ... }
}
```

### 关键组件

#### `AuthService` (`@Component("auth")`)

```java
public class AuthService {
    public boolean has(String permission) {
        UserContext ctx = UserContext.get();
        return ctx.getPermissions().contains(permission);
    }

    public List<Long> getDeptScope() {
        UserContext ctx = UserContext.get();
        if (ctx.hasPermission("audit:view_all")) return null; // null = 全院
        return ctx.getDeptIds();  // 用户所属所有科室
    }
}
```

#### `UserContext` (ThreadLocal)

```java
public class UserContext {
    private Long userId;
    private String username;
    private Long tenantId;
    private List<Long> deptIds;
    private Set<String> roles;
    private Set<String> permissions;

    public static UserContext get() { ... }
    public boolean hasPermission(String code) { ... }
    public boolean hasRole(String code) { ... }
}
```

#### `JwtAuthenticationFilter`

```
1. 解 JWT → userId
2. 查 Redis 缓存的 UserContext（key = "user:ctx:{userId}"）
   - 命中 → 注入 ThreadLocal
   - 未命中 → 从 DB 加载（用户/角色/权限/科室）→ 写 Redis (TTL 30min) → 注入
3. 之后请求走业务
4. 请求结束清 ThreadLocal
```

#### `@DataScope` 注解 + Interceptor

MyBatis 拦截器解析 `@DataScope`：
```
@DataScope(resource = "patient", field = "p.dept_id")
```
拦截 SQL 自动注入：
```sql
... AND p.dept_id IN (12, 15, 18)
```

如果用户是 `chief_pharmacist`，跳过注入（看全院）。

#### `@Auditable` 切面

```java
@Aspect
@Component
public class AuditAspect {
    @AfterReturning(value = "@annotation(auditable)", returning = "result")
    public void log(JoinPoint jp, Auditable auditable, Object result) {
        AuditLog log = AuditLog.builder()
            .userId(UserContext.get().getUserId())
            .action(auditable.action())
            .resourceType(...)
            .resourceId(...)
            .detailJson(...)
            .traceId(MDC.get("traceId"))
            .build();
        auditLogService.async(log);
    }
}
```

## 7. 缓存与失效

权限数据缓存在 Redis：
```
user:ctx:{userId}      → UserContext (TTL 30min)
role:perms:{roleId}    → permission codes (TTL 1h)
dept:tree              → 整树 (TTL 10min)
```

失效触发：
- 改用户角色 → DEL user:ctx:{userId}
- 改角色权限 → DEL role:perms:{roleId} + DEL 所有该角色用户的 ctx
- 改科室 → DEL dept:tree + 影响用户的 ctx

## 8. 越权防护清单

| 攻击点 | 防御 |
|--------|------|
| 越权访问别人的患者 | `@DataScope` + service 层二次校验 |
| 改 JWT 里的 userId | JWT 签名校验，且 Redis 缓存只信 token 中的 userId |
| 删别人的群组 | service 层校验 `owner_id` |
| 直接调内部 API | Nginx/Gateway 只放白名单路径 |
| SQL 注入 | MyBatis 参数化查询 + 字段白名单 |
| 越权 export | `patient:export` + 数据范围 + 速率限制 + 审计 |

## 9. 特殊场景

### 跨科室会诊

医师/药师临时需要看其他科室某患者：
- 由科主任授权创建"临时访问凭证"（24h 有效）
- 该患者临时进入用户的数据范围
- 全程审计

未来实现（V3）。

### 患者本人访问（家属端）

患者要看自己的报告：
- 走完全不同的对外端（不在本系统范围）
- 通过 OAuth2 患者端流程（V3+）

## 10. 信创合规

等保三级要求关键控制点：

| 要求 | 我们的实现 |
|------|----------|
| 强口令策略 | 密码长度 ≥ 8 + 大小写 + 数字 + 特殊字符 |
| 密码加密 | BCrypt cost=10 |
| 失败锁定 | 5 次失败锁定 30 分钟 |
| 强制改密 | 首次登录 + 90 天 |
| 操作审计 | 所有 @Auditable 全量落库 5 年 |
| 越权防护 | 数据范围 + Service 二次校验 |
| 数据加密 | 身份证号 / 电话 / 地址 字段级 AES |
| 传输加密 | TLS 1.3（Nginx 终结）|
| 日志不可篡改 | audit_log 分区表，仅追加，不允许 UPDATE/DELETE |

## 11. 配置示例

### admin 用户登录后 UserContext

```json
{
  "userId": 1,
  "username": "admin",
  "displayName": "系统管理员",
  "tenantId": 1,
  "deptIds": [1],
  "primaryDeptId": 1,
  "roles": ["admin"],
  "permissions": [
    "prescription:view", "prescription:review",
    "monitoring:view", "monitoring:handle",
    "patient:view", "patient:export", "patient:sensitive",
    "cohort:view", "cohort:manage", "cohort:execute",
    "agent:view", "agent:manage", "agent:publish",
    "connector:manage", "mapping:manage",
    "iam:user_manage", "iam:role_manage", "iam:dept_manage",
    "audit:view", "audit:view_all", "audit:export"
  ],
  "dataScope": "ALL"
}
```

### 药师登录后 UserContext

```json
{
  "userId": 12,
  "username": "13800138000",
  "displayName": "张药师",
  "tenantId": 1,
  "deptIds": [11],
  "primaryDeptId": 11,
  "roles": ["pharmacist"],
  "permissions": [
    "prescription:view", "prescription:review",
    "monitoring:view", "monitoring:handle",
    "adr:create", "education:generate",
    "patient:view",
    "cohort:view", "cohort:execute",
    "agent:view"
  ],
  "dataScope": "DEPT"
}
```

## 完成

后端设计四件套全部完成：
- ✅ [04-modules.md](./04-modules.md) 模块抽象
- ✅ [05-data-model.md](./05-data-model.md) 数据库 schema
- ✅ [06-api-design.md](./06-api-design.md) REST API
- ✅ [07-rbac.md](./07-rbac.md) 权限模型

下一阶段：完整前端原型 + Mock 数据。
