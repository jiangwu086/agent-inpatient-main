# 04 - 后端模块抽象

> 院内 AI 系统 - business-app 模块化单体的内部结构
>
> 版本：v0.1 · 日期：2026-05-18

## 设计原则

1. **模块化单体（Modular Monolith）**：一个 Spring Boot 进程内按业务领域划包
2. **按领域划模块**，**按层次划包**（每个模块内部分 controller / service / mapper / domain）
3. **依赖单向**：上层依赖下层；同层不允许相互直接调用，只能通过 **domain event**
4. **共享内核最薄**：`common` 只放真正全局的东西（response 包装、异常、page、user context）
5. **基础设施隔离**：`infra` 包外部 SDK / Client，业务包不能直接调外部 SDK

## 模块依赖图

```
                  ┌───────────────────────────────────────────┐
                  │              workbench (业务前台)          │
                  │ prescription / monitoring / adr / education│
                  └─────┬──────────────┬─────────────────┬─────┘
                        │              │                 │
                        ▼              ▼                 ▼
                  ┌──────────┐  ┌──────────┐    ┌─────────────┐
                  │  cohort  │  │  agent   │    │     cdr     │
                  │ 患者群组  │  │ 智能体    │    │ 标准化患者库 │
                  └──────────┘  └──────────┘    └──────┬──────┘
                       │             │                  │
                       └─────────────┼──────────────────┘
                                     │
                                     ▼
                  ┌─────────────────────────────────────────┐
                  │            connector (数据接入)           │
                  │  source / mapping / dictionary / raw    │
                  └─────────────────────────────────────────┘
                                     ▲
                  ┌─────────────────┼─────────────────┐
                  │                                   │
            ┌──────────┐  ┌─────────┐    ┌─────────────┐
            │ knowledge│  │ prompt  │    │notification │
            └──────────┘  └─────────┘    └─────────────┘
                  │             │                  │
                  └─────────────┼──────────────────┘
                                ▼
                    ┌──────────────────────┐
                    │   iam (用户/权限)     │   audit (审计)
                    └──────────────────────┘
                                ▼
                    ┌──────────────────────┐
                    │   infra (基础设施)    │   common (公共)
                    └──────────────────────┘
```

**依赖规则**：
- ✅ 上层调下层
- ❌ 下层调上层
- ❌ 同层直接调用（必须通过 domain event 或共享下层抽象）

## Java 包结构

```
cn.chocwell.inpatient
│
├── BusinessAppApplication.java         入口
│
├── common/                             ── 公共组件（最薄）
│   ├── response/
│   │   ├── R.java                      统一响应包装
│   │   ├── PageR.java                  分页响应
│   │   └── ErrorCode.java              错误码枚举
│   ├── exception/
│   │   ├── BusinessException.java
│   │   ├── ResourceNotFoundException.java
│   │   ├── ForbiddenException.java
│   │   └── GlobalExceptionHandler.java @RestControllerAdvice
│   ├── page/
│   │   ├── PageQuery.java              通用分页请求
│   │   └── Pageable.java
│   ├── context/
│   │   └── UserContext.java            ThreadLocal 当前用户上下文
│   ├── validation/                     自定义校验器
│   └── util/                           Date/Json/Id 等工具
│
├── infra/                              ── 基础设施（封装外部依赖）
│   ├── db/
│   │   ├── DataSourceConfig.java
│   │   ├── MybatisPlusConfig.java
│   │   └── JsonbTypeHandler.java       自定义 JSONB 处理
│   ├── redis/
│   │   ├── RedisConfig.java
│   │   ├── DistributedLock.java
│   │   └── RedisStreamProducer.java
│   ├── event/                          域事件总线（PG 表 + Redis Stream 实现）
│   │   ├── DomainEvent.java
│   │   ├── DomainEventPublisher.java
│   │   └── DomainEventListener.java
│   ├── ai/                             AI 引擎客户端
│   │   ├── AiEngineClient.java         调 Python ai-engine
│   │   ├── LlmExtractRequest.java
│   │   └── LlmCompleteRequest.java
│   ├── skill/                          外部 Skill 系统客户端
│   │   ├── SkillGatewayClient.java
│   │   ├── SkillInvocationRequest.java
│   │   └── SkillCallbackVerifier.java  HMAC 验签
│   ├── workflow/                       自研轻量状态机（Agent DAG 编排）
│   │   ├── WorkflowEngine.java
│   │   ├── WorkflowDefinition.java
│   │   ├── WorkflowInstance.java
│   │   └── WorkflowNode.java
│   └── storage/
│       └── MinioClient.java
│
├── iam/                                ── 身份与访问管理
│   ├── controller/
│   │   ├── AuthController.java         登录 / 登出 / 当前用户
│   │   ├── UserController.java
│   │   ├── RoleController.java
│   │   └── DepartmentController.java
│   ├── service/
│   │   ├── AuthService.java
│   │   ├── UserService.java
│   │   ├── RoleService.java
│   │   ├── PermissionService.java      权限校验
│   │   └── DepartmentService.java
│   ├── domain/
│   │   ├── User.java
│   │   ├── Role.java
│   │   ├── Permission.java
│   │   └── Department.java
│   ├── mapper/                         MyBatis Mapper
│   │   ├── UserMapper.java
│   │   ├── RoleMapper.java
│   │   └── DepartmentMapper.java
│   ├── security/
│   │   ├── JwtAuthenticationFilter.java
│   │   ├── PermissionInterceptor.java
│   │   └── DataScopeHelper.java        数据级权限（科室隔离）
│   └── dto/
│       ├── LoginRequest.java
│       ├── UserCreateRequest.java
│       └── UserView.java
│
├── connector/                          ── 数据接入 + Mapping 引擎
│   ├── controller/
│   │   ├── ConnectorController.java
│   │   ├── MappingController.java
│   │   ├── DictionaryController.java
│   │   └── DataQualityController.java
│   ├── service/
│   │   ├── ConnectorService.java
│   │   ├── MappingService.java
│   │   ├── MappingEngineService.java   ★ 核心：执行 mapping 转换
│   │   ├── DictionaryService.java
│   │   ├── RawEventService.java
│   │   └── DataQualityService.java
│   ├── runtime/                        ★ 真正干活的执行单元
│   │   ├── ConnectorRuntime.java
│   │   ├── DbPullConnector.java
│   │   ├── Hl7MllpConnector.java
│   │   ├── FhirSubscriptionConnector.java
│   │   └── WebhookReceiverConnector.java
│   ├── domain/
│   │   ├── Connector.java
│   │   ├── Mapping.java                持有 YAML mapping 配置
│   │   ├── Dictionary.java
│   │   ├── DictionaryEntry.java
│   │   └── RawEvent.java
│   ├── engine/                         ★ Mapping 引擎核心
│   │   ├── MappingExecutor.java
│   │   ├── transform/                  转换器
│   │   │   ├── DirectTransform.java
│   │   │   ├── ValueMapTransform.java
│   │   │   ├── ExpressionTransform.java
│   │   │   ├── DictionaryTransform.java
│   │   │   └── LlmExtractTransform.java
│   │   └── validator/                  字段校验
│   └── mapper/...
│
├── cdr/                                ── Clinical Data Repository
│   ├── controller/
│   │   ├── PatientController.java
│   │   ├── EncounterController.java
│   │   └── ObservationController.java
│   ├── service/
│   │   ├── PatientService.java
│   │   ├── EncounterService.java
│   │   ├── ConditionService.java
│   │   ├── MedicationService.java
│   │   ├── ObservationService.java
│   │   └── AllergyService.java
│   ├── domain/  (FHIR 风格资源)
│   │   ├── Patient.java
│   │   ├── Encounter.java
│   │   ├── Condition.java
│   │   ├── MedicationRequest.java
│   │   ├── Observation.java
│   │   ├── AllergyIntolerance.java
│   │   └── DiagnosticReport.java
│   ├── repository/                     封装复杂 CDR 查询
│   │   └── PatientRepository.java
│   ├── event/
│   │   ├── PatientUpdatedEvent.java
│   │   ├── MedicationOrderCreatedEvent.java
│   │   └── ObservationCreatedEvent.java
│   └── mapper/...
│
├── cohort/                             ── 患者群组
│   ├── controller/
│   │   └── CohortController.java
│   ├── service/
│   │   ├── CohortService.java
│   │   ├── CohortBuilderService.java   ★ 把 DSL 编译成 SQL
│   │   └── CohortMembershipService.java
│   ├── domain/
│   │   ├── Cohort.java
│   │   ├── CohortFilter.java           (条件 DSL 的 Java 表示)
│   │   ├── CohortMember.java
│   │   └── CohortSubscription.java
│   └── mapper/...
│
├── agent/                              ── 智能体配置与编排
│   ├── controller/
│   │   ├── AgentController.java
│   │   ├── AgentGroupController.java
│   │   ├── AgentExecutionController.java
│   │   └── SkillController.java
│   ├── service/
│   │   ├── AgentService.java
│   │   ├── AgentExecutionService.java  ★ 编排执行入口
│   │   ├── AgentGroupService.java
│   │   ├── PromptRenderService.java    Prompt 模板渲染
│   │   ├── SkillService.java
│   │   └── SkillInvocationService.java 处理异步回调
│   ├── domain/
│   │   ├── Agent.java
│   │   ├── AgentVersion.java
│   │   ├── AgentGroup.java
│   │   ├── AgentGroupNode.java
│   │   ├── AgentExecution.java
│   │   ├── AgentExecutionStep.java
│   │   ├── Skill.java
│   │   └── SkillInvocation.java
│   ├── engine/                         ★ Agent 运行时
│   │   ├── AgentRunner.java
│   │   ├── ToolDispatcher.java
│   │   └── OutputValidator.java
│   ├── event/
│   │   ├── AgentExecutionStartedEvent.java
│   │   └── AgentExecutionCompletedEvent.java
│   └── mapper/...
│
├── workbench/                          ── 药师业务前台
│   ├── prescription/                   审方
│   │   ├── PrescriptionReviewController.java
│   │   ├── PrescriptionReviewService.java
│   │   ├── PrescriptionReview.java
│   │   └── PrescriptionReviewMapper.java
│   ├── monitoring/                     用药监护
│   │   ├── MonitoringController.java
│   │   ├── MonitoringTaskService.java
│   │   └── ...
│   ├── adr/                            不良反应
│   │   └── ...
│   ├── education/                      出院教育
│   │   └── ...
│   └── dashboard/
│       └── DashboardController.java    工作台首页聚合
│
├── knowledge/                          ── 知识库
│   ├── controller/
│   ├── service/
│   │   ├── KnowledgeBaseService.java
│   │   ├── DocumentIngestService.java  文档切片+嵌入
│   │   └── RagSearchService.java       检索
│   └── ...
│
├── prompt/                             ── Prompt 模板版本化
│   ├── controller/
│   ├── service/
│   ├── domain/
│   │   ├── PromptTemplate.java
│   │   └── PromptTemplateVersion.java
│   └── ...
│
├── audit/                              ── 审计日志（全量落库）
│   ├── controller/
│   ├── service/
│   │   └── AuditLogService.java
│   ├── aop/
│   │   └── AuditAspect.java            @Auditable 注解切面
│   └── domain/
│       └── AuditLog.java
│
└── notification/                       ── 通知
    ├── service/
    │   ├── NotificationService.java
    │   ├── SmsChannel.java
    │   ├── EmailChannel.java
    │   └── InAppChannel.java
    └── domain/
        └── Notification.java
```

## 各模块职责清单

| 模块 | 一句话职责 | 主要表 | 暴露给上层的接口 |
|------|----------|--------|----------------|
| `common` | 公共工具与异常 | — | R / Pageable / UserContext |
| `infra` | 外部依赖封装 | — | AiEngineClient / SkillGatewayClient / WorkflowEngine |
| `iam` | 用户/角色/权限/科室 | iam_* | UserContext.get() / @PreAuth |
| `connector` | 数据接入与标准化 | connector_* / raw_event | MappingEngineService（被 cdr 调） |
| `cdr` | 患者标准化档案 | cdr_* | PatientService / EncounterService 等 |
| `cohort` | 患者群组 + 筛选 DSL | cohort_* | CohortService.matchPatients() |
| `agent` | 智能体配置 + 编排执行 | agent_* / skill_* | AgentExecutionService.execute() |
| `workbench` | 药师业务前台 | prescription_review / monitoring_task / adr_report / discharge_education | 直接通过 Controller 暴露给前端 |
| `knowledge` | 知识库 RAG | knowledge_* | RagSearchService.search() |
| `prompt` | Prompt 模板版本化 | prompt_template* | PromptRenderService.render() |
| `audit` | 全量审计日志 | audit_log | @Auditable 注解 + AuditLogService |
| `notification` | 多通道通知 | notification | NotificationService.send() |

## 跨模块协作模式

### 1. 直接服务调用（同步）

`workbench → cdr.PatientService.getById()` — 上层调下层服务，注入 Bean 直接用。

### 2. Domain Event（异步、解耦）

```
connector 标准化完一条新医嘱
   ↓ 发出 MedicationOrderCreatedEvent
   ↓
agent 监听该事件
   ↓ 自动触发 "审方智能体"
   ↓ 写 prescription_review 表
   ↓ 发出 PrescriptionReviewCreatedEvent
   ↓
workbench / notification 监听
   ↓ 推送给对应药师
```

事件总线实现：PG `domain_event` 表（outbox pattern）+ Redis Stream 转发，**不引入 Kafka**。

### 3. 工作流引擎（Agent 编排）

`agent.AgentExecutionService` 调用 `infra.workflow.WorkflowEngine` 启动一个 workflow instance，节点之间通过 workflow 引擎本身的状态转移。

### 4. Skill 异步回调

```
agent execution 跑到 skill 节点
   ↓ infra.skill.SkillGatewayClient.invoke(...) 
   ↓ 持久化 skill_invocation 表，状态=pending
   ↓ Workflow 挂起当前节点
   ↓
外部 Skill 系统跑完
   ↓ POST 回调到 /api/skills/callback
   ↓ SkillInvocationService 验签 + 写结果 + 唤醒 workflow
   ↓
workflow 恢复执行下一节点
```

## 模块边界 anti-pattern（禁止）

- ❌ `workbench.PrescriptionReviewService` 直接读 `cdr_patient` 表 → 应该走 `cdr.PatientService`
- ❌ `cdr.PatientService` 反向调 `workbench` 任何东西 → 下层不依赖上层
- ❌ 在 `common` 里放业务类（如 Patient）→ common 必须无业务
- ❌ 在 controller 里写业务 SQL → 业务在 service，SQL 在 mapper
- ❌ 在 service 里直接 new HttpClient 调外部 → 通过 `infra.*Client`
- ❌ 在业务代码里硬编码权限判断 → 用 `@PreAuthorize`

## 关键约定

### 命名

- Controller：`{Resource}Controller`，URL `/api/{module}/{resources}`
- Service：`{Resource}Service`（接口）+ `{Resource}ServiceImpl`（实现）；简单的可以不分接口
- Mapper：`{Resource}Mapper`
- Domain Event：`{Subject}{Action}Event`，如 `MedicationOrderCreatedEvent`
- DTO：请求 `{Resource}CreateRequest` / `{Resource}UpdateRequest` / `{Resource}Query`；响应 `{Resource}View` / `{Resource}Detail`

### 包内分层

```
{module}/
├── controller/    REST 入口
├── service/       业务逻辑
├── domain/        领域对象 (= MyBatis 实体 + 业务方法)
├── mapper/        MyBatis Mapper 接口 + XML
├── dto/           入参/出参传输对象
├── event/         域事件类
└── (其他子包)
```

### 事务

- `@Transactional` 只在 service 层加
- 事务粒度 = 一次完整业务操作
- 写完业务数据 + 发出 domain event 必须在同一事务内（用 outbox 表保证）

### 日志

- 所有业务方法入口/出口打 `INFO` 级别
- 关键决策点（审方决策、智能体执行）打额外的审计日志（通过 `@Auditable` 切面）
- ERROR 日志带 traceId（MDC 自动注入）

## 下一步
→ [05-data-model.md](./05-data-model.md) 数据库 schema
→ [06-api-design.md](./06-api-design.md) REST API 设计
→ [07-rbac.md](./07-rbac.md) 权限模型
