# 软件著作权登记 · 软件说明书

> 用于中国版权保护中心计算机软件著作权登记的"软件说明书"模板。提交时请按本目录三份文档打印装订并加盖公章。

## 一、基本信息

| 项目 | 内容 |
|------|------|
| 软件全称 | 院内 AI 系统（药师 AI 工作平台） |
| 软件简称 | agent-inpatient |
| 当前版本 | V0.1.0（首版） |
| 开发完成日期 | 2026-05-21 |
| 首次发表日期 | 2026-05-21（首家试点医院上线） |
| 著作权人 | （依据公司工商登记名称填写） |
| 开发方式 | 独立开发 |
| 软件分类 | 系统软件 → 业务应用软件 → 医疗信息化软件 |

## 二、功能简介

院内 AI 系统是面向 B 端医院药学部的智能化工作平台，覆盖临床药师日常审方、ADR 上报、合理用药监测、抗菌药物管理、患者用药教育、临床药学决策辅助等核心场景，按医院私有化部署，与院内 HIS / LIS / EMR / 医嘱审核系统对接，并对接国家药品不良反应监测系统、合理用药数据中心等外部业务平台。

核心功能模块：

1. **IAM 与统一权限**：用户 / 角色 / 科室 / 数据权限 / SSO 单点登录 / Token 黑名单 / 账号失败锁定。
2. **CDR 临床数据中心**：患者 360 视图、生命体征、检验、用药、微生物、手术、护理等结构化与时序数据接入与展示。
3. **Mapping 引擎**：HIS / LIS / EMR 字段与院内字典的可视化映射、版本化、灰度发布。
4. **智能体平台**：Agent 编排引擎（自研轻量状态机）、Prompt 配置版本化、Skill 工具库、技能调用审计。
5. **业务工作台**：处方审方、药物监护、ADR 上报、医嘱核对、待办任务、统计报表。
6. **驾驶舱**：合理用药、抗菌药物、麻精药品、医疗质量等运营指标的实时与离线分析（物化视图）。
7. **HIS 集成**：审方意见与药学服务费（15 元加收）回写、病程记录回写、SSO 票据、内部 webhook。
8. **知识库与队列管理**：药品说明书、临床指南、用药队列管理、信息提醒。
9. **配置中心 / 告警中心**：系统级配置、字典、Prometheus 告警接入、消息中心。

## 三、技术栈

| 层 | 选型 |
|----|------|
| 前端 | React 18 + TypeScript + Vite + Ant Design + TanStack Query + Zustand |
| 业务后端 | Java 17 + Spring Boot 3.4 + MyBatis-Plus + Flyway |
| AI 引擎 | Python 3.11 + FastAPI + Pydantic |
| 数据库 | PostgreSQL 16 + pgvector（信创替换：金仓 V9） |
| 缓存 | Redis 7 |
| 大模型 | vLLM + Qwen2.5（标准） / MindIE + Qwen2.5（信创昇腾） |
| 监控 | Prometheus + Grafana + node_exporter + postgres_exporter + redis_exporter |
| 部署 | Docker Compose + Harbor + Ansible 一键脚本 |

## 四、开发语言

- Java（业务后端，主要）
- Python（AI 引擎）
- TypeScript / TSX（前端）
- SQL（Flyway 数据库迁移）
- Shell（运维 / e2e 测试 / 压测脚本）
- YAML（容器编排与 Prometheus 配置）

## 五、运行环境

| 项目 | 要求 |
|------|------|
| 操作系统 | Linux x86_64（CentOS 7.9 / RHEL 8 / 麒麟 V10 / 统信 UOS V20，建议 4C16G 以上）。开发环境兼容 macOS 13+ / Windows 11（WSL2）。 |
| 容器 | Docker 24+，Docker Compose v2 |
| 浏览器 | Chrome 120+ / Edge 120+ / 360 极速浏览器 14+ |
| 网络 | 院内局域网；私有化部署，全栈不出院 |

## 六、程序量（源代码行数）

| 模块 | 文件数 | 代码行数（含注释与空行） |
|------|--------|------|
| 业务后端 Java（business-app/src） | 575 | 27,737 |
| 业务后端 XML / Mapper（MyBatis） | 35 | 3,118 |
| 数据库迁移脚本（Flyway SQL） | 46 | 3,624 |
| AI 引擎 Python（ai-engine/app） | 3 | 52 |
| 前端 TypeScript（frontend/src） | 14,793 | 46,302 |
| **合计** | **~15,452** | **80,833** |

> 统计命令（macOS / Linux）：
> ```bash
> find business-app/src -name '*.java' | xargs wc -l
> find business-app/src -name '*.xml'  | xargs wc -l
> find business-app/src -name '*.sql'  | xargs wc -l
> find ai-engine/app     -name '*.py'  | xargs wc -l
> find frontend/src -name '*.ts' -o -name '*.tsx' | xargs wc -l
> ```

## 七、原创性声明

本软件全部代码由著作权人独立设计与开发，未抄袭、未拷贝任何第三方商业软件源代码。所有第三方开源依赖（Spring Boot / React / Ant Design / MyBatis-Plus / Flyway / FastAPI / Prometheus / Grafana 等）均按其各自的开源协议（Apache-2.0 / MIT / BSD / AGPL 等）合法使用，不影响本软件的独立著作权。

## 八、文档目录

- `software-description.md`：本说明书
- `code-sample.md`：源代码样本（前 30 页 + 后 30 页）说明
- `user-document.md`：用户文档说明（指向 docs/ 与 user-manual-*）
