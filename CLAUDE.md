# Project Context for AI Assistants

## 产品

院内 AI 系统（agent-inpatient），面向 B 端医院的药师 AI 工作平台。详见 `README.md`。

## 架构（必读）

三个服务进程 + 数据组件，全 Docker Compose 部署：

```
frontend (React)  ──┐
                    │
business-app (Java) ──── 业务主体，单体应用，模块化组织
                    │      内含 Agent 编排引擎（自研轻量状态机）
                    │
ai-engine (Python) ──── 无状态 AI 计算服务，被 business-app 调用
                    │
PostgreSQL + Redis  ──── 数据 / 缓存
```

**关键设计原则**：
- 私有化部署，每家医院独立一套集群（不做"医院间多租户"，只做院内 RBAC）
- 配置驱动：mapping、字典、智能体、prompt、skill 全部是配置而非代码
- 所有外部调用幂等可重试
- LLM 输出必须 schema 约束（JSON Schema / Pydantic）
- 审计日志全量落库（医疗合规刚需）

## 技术栈（已锁定，不要随意建议替换）

| 层 | 选型 |
|----|------|
| 前端 | React 18 + TypeScript + Vite + Ant Design + TanStack Query + Zustand |
| 业务后端 | Java 17 + Spring Boot 3 + MyBatis-Plus + Flyway |
| AI 后端 | Python 3.11 + FastAPI + Pydantic |
| 数据库 | PostgreSQL 16 + pgvector（信创替换：金仓 V9） |
| 缓存 | Redis 7 |
| 对象存储 | MinIO（暂未启用） |
| LLM | vLLM + Qwen2.5（标准）/ MindIE + Qwen2.5（信创昇腾） |
| 部署 | Docker Compose + Harbor + Ansible 一键脚本 |

**故意不引入**：Kafka（MVP 用 PG 事件表）、Temporal（自研状态机）、Nacos / APISIX / SkyWalking / ELK（私有化场景太重）、Kubernetes（医院侧 IT 维护不动）。

## 代码风格 / 约定

### Java
- 包名：`cn.chocwell.inpatient.*`
- 单体内模块化：按业务领域拆 package（user / cdr / cohort / agent / workbench / connector）
- SQL 走 MyBatis（保持 PG 标准方言，便于切金仓）
- DB 迁移用 Flyway，所有 schema 变更写迁移脚本，**不要手动改库**
- LLM 调用 → 走 `AiEngineClient` 抽象层，不要在业务层直连
- 工作流抽象成 `WorkflowEngine` 接口（自研实现），便于未来切换

### Python (ai-engine)
- **不持有任何业务状态**，纯计算服务
- 所有 LLM 输出用 Pydantic 模型约束
- 所有外部 API 走 OpenAI 兼容接口（vLLM / MindIE / DeepSeek 一套代码）

### Frontend
- 函数组件 + Hooks，禁止 class component
- 服务端状态用 TanStack Query，全局状态用 Zustand
- AntD 不做深度定制，统一在 ConfigProvider 改 token
- 业务组件就近 `co-located`：`<Feature>/index.tsx` + `<Feature>/api.ts` + `<Feature>/types.ts`

## 开发约定

- 不要新建 `*.md` 文档除非用户要求
- 不要主动加注释，除非"为什么"不显然
- 代码改动配 Flyway 迁移（如涉及 DB）
- LLM Prompt 改动走 prompt 配置版本化机制（待实现）

## QA 闸门（强制）

任何"修好了 / 通了 / done" 的交付前，必须先跑 `./qa-full.sh` 全绿。
- `qa-crawl.py` —— 列表/新建路由渲染
- `qa-checks/qa-detail-crawl.py` —— 详情/编辑页渲染
- `qa-checks/qa-data-assertions.py` —— 业务数据完整性（用户能用眼睛看到的字段必须有值）

发现新种类 bug（如"工作台数字 ≠ 列表数"或"字段不该是 —"）应**先在断言库里加 check**，
再修代码，让回归能自动捕获，不能再让用户自己点 UI 发现。

不要在任何"待办接入就绪" / "占位" / "—" / "0" 处理上偷懒返回 mock 兜底——
用户看到 — 就是真 bug，断言库会抓。

## 目录结构

```
business-app/    Spring Boot 单体后端
ai-engine/       FastAPI AI 服务
frontend/        React 工作台
docs/adr/        架构决策记录（不可随意修改历史 ADR）
deploy/          （待加）部署脚本 / Ansible playbook
config/          （待加）每家医院的 mapping / 字典配置
```

## 当前进度（2026-05-18）

项目刚初始化，处于"骨架阶段"。后续优先做：
1. Mapping 引擎 DSL + 数据模型（CDR）
2. 智能体配置 + 简单 DAG 编排
3. 与外部 Skill 系统的异步调用对接
4. 第一个端到端业务场景：抗菌药物审方

## 不要做的事

- 不要建议引入 Kafka / Temporal / Kubernetes（私有化场景已论证过）
- 不要建议拆微服务（模块化单体足够）
- 不要建议用 JPA（已选 MyBatis）
- 不要建议 MySQL（已选 PG，且要兼容金仓）
- 不要为信创做"运行时检测自动切换"（编译期分流即可）
