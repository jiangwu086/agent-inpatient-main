# ADR-001: 技术栈选型

- 状态：Accepted
- 日期：2026-05-18

## 背景

面向 B 端三甲医院的院内 AI 系统，纯私有化部署，需支持信创适配。
团队 Java 后端为主，有 Python 能力。

## 决策

### 前端
- React 18 + TypeScript + Vite + Ant Design
- 状态管理：TanStack Query (server state) + Zustand (UI state)

### 业务后端
- Java 17 + Spring Boot 3（模块化单体）
- MyBatis-Plus + Flyway（保持 PG 标准方言，便于切金仓）
- 内置 Spring Cloud Gateway（不外置 APISIX）
- 自研轻量状态机做 Agent 编排（不用 Temporal）

### AI 后端
- Python 3.11 + FastAPI + Pydantic
- 独立进程，无状态，通过 HTTP 被业务后端调用
- 所有 LLM 调用走 OpenAI 兼容接口

### 数据
- PostgreSQL 16 + pgvector（信创替换：人大金仓 V9）
- Redis 7（缓存 + 分布式锁 + pub/sub）
- 事件总线 MVP 用 PG 事件表（不引入 Kafka）

### LLM
- vLLM + Qwen2.5-32B-Instruct（标准版，NVIDIA）
- MindIE + Qwen2.5-32B-Instruct（信创版，昇腾）

### 部署
- Docker Compose 单一交付形态（不上 K3s / K8s）
- Harbor 离线镜像仓库 + Ansible 一键脚本

## 故意排除

| 组件 | 不选原因 |
|------|---------|
| Kafka | 私有化场景吞吐量用不上，PG 事件表足够 |
| Temporal | 国内运维门槛高，自研状态机 1 周搞定 |
| Nacos / APISIX / Sentinel | 3 个服务私有化不需要 |
| SkyWalking / ELK | 私有化运维负担过重，用 Prometheus + Loki |
| Kubernetes | 医院 IT 维护不动，留给云端管理平台 |
| 微服务架构 | 模块化单体足够，3 个进程不需要 |
| JPA / Hibernate | MyBatis 更利于切金仓 |
| MongoDB / Oracle / MySQL | PG 一库覆盖业务 + JSON + 向量 + 全文 |

## 真正决定项目成败的 5 件事（与技术栈无关）

1. Mapping 引擎质量（决定每家医院实施工时）
2. Prompt / 智能体配置版本化（决定能否多家医院差异化运营）
3. 审计日志完整性（决定能否通过医院信息科验收）
4. 数据初始化 + 历史回灌方案（决定上线第一天有没有效果）
5. 交付物文档（决定能否签收、能否通过等保）
