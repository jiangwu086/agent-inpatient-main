# agent-inpatient

院内 AI 系统 —— 面向 B 端医院的药师 AI 工作平台。

## 产品定位

通过智能体 / 智能体组对接院内 HIS / LIS / PACS / 电子病历 / 药库系统，
完成药师日常工作（审方、用药监护、出院教育、不良反应监测等）。

核心能力：
1. **院内数据结构化**：每家医院数据不一致 → 通过 Mapping 引擎统一到标准模型（FHIR 风格 + 卫健委 WS445）
2. **智能体 / 智能体组**：可视化配置 + DAG 编排，支持事件触发 / 群组批量 / 定时 / 人工四种模式
3. **患者群组（Cohort）**：按科室、ICD、入院时间、用药等多维筛选
4. **Skill 系统对接**：通过异步 API 调用外部 Skill 平台

## 部署形态

**纯私有化**，每家医院独立一套 Docker Compose 部署。支持信创适配（麒麟 + 鲲鹏 + 金仓 + 昇腾）。

## 服务

| 服务 | 技术栈 | 端口 | 职责 |
|------|--------|------|------|
| `business-app` | Java 17 + Spring Boot 3 | 8080 | 业务后端（用户/CDR/智能体/工作台） |
| `ai-engine`    | Python 3.11 + FastAPI    | 8000 | LLM 调用 / RAG / 病历抽取 |
| `frontend`     | React 18 + Vite + AntD   | 80   | 药师工作台 + 管理后台 |
| `postgres`     | PostgreSQL 16 + pgvector | 5432 | 业务库 + CDR + 向量 |
| `redis`        | Redis 7                  | 6379 | 缓存 + 分布式锁 |

## 快速启动

```bash
docker compose up -d
```

服务起来后：
- 前端：http://localhost
- 后端 API：http://localhost:8080
- AI 服务：http://localhost:8000/docs (Swagger)

## 文档

- [架构决策记录](docs/adr/) (ADR)
- [CLAUDE.md](CLAUDE.md) - 给 AI 助手的项目上下文
