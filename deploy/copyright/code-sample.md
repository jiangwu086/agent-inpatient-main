# 软件著作权登记 · 源代码样本说明

> 中国版权保护中心要求提交"前 30 页 + 后 30 页"源代码（每页不少于 50 行）。本文件说明如何按规则截取与排版本软件的源代码样本。

## 一、规则

1. 字号：宋体 / Courier New / 等宽字体 10.5pt；A4 纸双面打印。
2. 每页连续 50 行有效代码（不含 import / 空行 / 大段注释亦可计入）。
3. 整体源代码不足 60 页时全量提交；本软件总代码量约 80,000 行（含前端），远超 3,000 行，按"前 30 + 后 30"截取。
4. 页眉：软件名称（院内 AI 系统）+ 版本号（V0.1.0）+ 页码 / 总页数。
5. 提交份数：纸质 1 份 + 电子件（PDF）1 份。

## 二、前 30 页（核心入口模块）

按下列顺序拼接，约满 30 页：

| 段 | 路径 | 起止 | 说明 |
|---|------|------|------|
| 01 | `business-app/src/main/java/cn/chocwell/inpatient/BusinessAppApplication.java` | 全文 | 业务后端入口 |
| 02 | `business-app/src/main/java/cn/chocwell/inpatient/common/web/AuthInterceptor.java` | 全文 | JWT 鉴权拦截 |
| 03 | `business-app/src/main/java/cn/chocwell/inpatient/common/web/JwtService.java` | 全文 | JWT 签发解析 |
| 04 | `business-app/src/main/java/cn/chocwell/inpatient/common/web/RbacInterceptor.java` | 全文 | RBAC 权限拦截 |
| 05 | `business-app/src/main/java/cn/chocwell/inpatient/common/web/SecurityHeaderInterceptor.java` | 全文 | 全局安全响应头 |
| 06 | `business-app/src/main/java/cn/chocwell/inpatient/common/config/WebMvcConfig.java` | 全文 | Web 装配 + CORS |
| 07 | `business-app/src/main/java/cn/chocwell/inpatient/iam/service/AuthService.java` | 全文 | 登录 + 账号锁定 |
| 08 | `business-app/src/main/java/cn/chocwell/inpatient/iam/service/UserService.java` | 前 200 行 | 用户管理 |
| 09 | `business-app/src/main/java/cn/chocwell/inpatient/cdr/service/PatientService.java` | 前 200 行 | 患者 CDR |
| 10 | `business-app/src/main/java/cn/chocwell/inpatient/agent/engine/AgentRunner.java` | 全文 | Agent 状态机 |
| 11 | `business-app/src/main/java/cn/chocwell/inpatient/his/service/ConnectorPushService.java` | 前 200 行 | HIS 回写 |
| 12 | `frontend/src/App.tsx` | 全文 | 前端入口 |
| 13 | `frontend/src/router/index.tsx` | 全文 | 路由 |
| 14 | `frontend/src/api/client.ts` | 全文 | 接口封装 |
| 15 | `frontend/src/features/workbench/index.tsx` | 前 200 行 | 工作台主页 |

> 如样本不足 30 页，按上述顺序继续追加同模块下一个文件，直到满 30 页。

## 三、后 30 页（数据库迁移 + AI 引擎 + 部署）

| 段 | 路径 | 起止 | 说明 |
|---|------|------|------|
| 16 | `business-app/src/main/resources/db/migration/V1__init.sql` | 全文 | 初始化建表 |
| 17 | `business-app/src/main/resources/db/migration/V4__cdr.sql` | 全文 | CDR 主表 |
| 18 | `business-app/src/main/resources/db/migration/V33__sys_alert.sql` | 全文 | 告警表 |
| 19 | `business-app/src/main/resources/db/migration/V39__cockpit_materialized_views.sql` | 全文 | 驾驶舱物化视图 |
| 20 | `business-app/src/main/resources/db/migration/V44__adr_external_submission.sql` | 全文 | ADR 上报表 |
| 21 | `business-app/src/main/resources/db/migration/V46__his_business_rules_seed.sql` | 全文 | HIS 业务规则种子 |
| 22 | `ai-engine/app/main.py` | 全文 | AI 引擎入口 |
| 23 | `ai-engine/app/llm_client.py` | 全文 | LLM OpenAI 兼容客户端 |
| 24 | `ai-engine/app/schemas.py` | 全文 | Pydantic 模型 |
| 25 | `docker-compose.yml` | 全文 | 主部署编排 |
| 26 | `deploy/monitoring/docker-compose.monitoring.yml` | 全文 | 监控栈编排 |
| 27 | `deploy/monitoring/prometheus/prometheus.yml` | 全文 | Prometheus 配置 |
| 28 | `deploy/monitoring/prometheus/alerts.yml` | 全文 | 12 条告警规则 |
| 29 | `business-app/e2e/load-test.sh` | 全文 | 压测脚本 |
| 30 | `business-app/Dockerfile`、`ai-engine/Dockerfile`、`frontend/Dockerfile` | 全文 | 镜像构建 |

## 四、版权声明页（每页页眉模板）

```
院内 AI 系统 V0.1.0 · © 2026 著作权人名称 · 共 60 页 · 第 N 页
```

## 五、打包脚本

`deploy/copyright/build-code-sample.sh`（建议另行实现）按上述顺序拼接所有文件并输出 `code-sample.pdf` / `code-sample.txt`，每页 50 行。

> MVP 阶段先用 `pr -t -n -l 50` + `paps` 或 `enscript` 手工拼接，等首版正式登记前再固化脚本。
