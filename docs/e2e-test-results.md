# e2e 测试结果（按批次）

> 每个批次实施完后跑一遍端到端测试，结果落本档。


## B1 · IAM + 通用基础设施 · 2026-05-20T14:01:21Z

**PASS** · 19/19 通过

| 用例 | 结果 | 实际 |
|---|---|---|
| healthz status | ✓ PASS | `ok` |
| healthz 白名单 200 | ✓ PASS | `200` |
| 未登录拦截 401 | ✓ PASS | `401` |
| 错误密码返业务错误码 20003 | ✓ PASS | `20003` |
| admin 登录返 JWT | ✓ PASS | `<non-empty>` |
| 当前用户 username | ✓ PASS | `admin` |
| 权限包含 super_admin | ✓ PASS | `contains super_admin` |
| 用户分页 total | ✓ PASS | `<non-empty>` |
| 用户分页 page | ✓ PASS | `1` |
| 用户详情 id=1 | ✓ PASS | `1` |
| 用户详情 username | ✓ PASS | `admin` |
| 用户详情含 super_admin | ✓ PASS | `contains super_admin` |
| 角色列表非空 | ✓ PASS | `<non-empty>` |
| 权限列表 | ✓ PASS | `<non-empty>` |
| 科室树 | ✓ PASS | `<non-empty>` |
| Profile 当前 user id=1 | ✓ PASS | `1` |
| 审计日志 list | ✓ PASS | `<non-empty>` |
| 登出 code=0 | ✓ PASS | `0` |
| 旧 token 失效 | ✓ PASS | `10002` |


## B2 · CDR + 工作台 · 2026-05-20T14:01:22Z

**PASS** · 28/28 通过

| 用例 | 结果 | 实际 |
|---|---|---|
| patients 分页 code=0 | ✓ PASS | `0` |
| patients 分页 total | ✓ PASS | `<non-empty>` |
| patients page | ✓ PASS | `1` |
| patient detail code (0 或 404) | ✓ PASS | `contains 10004` |
| patient/1/encounters 返业务码 | ✓ PASS | `contains 0` |
| patient/1/vitals 返业务码 | ✓ PASS | `contains 0` |
| patient/1/labs 返业务码 | ✓ PASS | `contains 0` |
| patient/1/imaging 返业务码 | ✓ PASS | `contains 0` |
| patient/1/microbiology 返业务码 | ✓ PASS | `contains 0` |
| patient/1/progress-notes 返业务码 | ✓ PASS | `contains 0` |
| patient/1/intake-output 返业务码 | ✓ PASS | `contains 0` |
| patient/1/surgeries 返业务码 | ✓ PASS | `contains 0` |
| patient/1/medications 返业务码 | ✓ PASS | `contains 0` |
| patient/1/allergies 返业务码 | ✓ PASS | `contains 0` |
| patient/1/diagnoses 返业务码 | ✓ PASS | `contains 0` |
| encounters _current code | ✓ PASS | `contains 10004` |
| prescription-reviews list code=0 | ✓ PASS | `0` |
| _batch-approve 业务码 | ✓ PASS | `contains 0` |
| monitoring-tasks list code=0 | ✓ PASS | `0` |
| adr-reports list code=0 | ✓ PASS | `0` |
| discharge-education list code=0 | ✓ PASS | `0` |
| todo-tasks list code=0 | ✓ PASS | `0` |
| execution-batches code | ✓ PASS | `contains 0` |
| dashboard summary code=0 | ✓ PASS | `0` |
| 未登录访问 cdr/patients 401 | ✓ PASS | `401` |
| cdr_patient 镜像 4 列 | ✓ PASS | `source_id,source_system,sync_version,synced_at` |
| CDR 5 张新子表 | ✓ PASS | `5` |
| 工作台 3 张新表 | ✓ PASS | `3` |


## B4 · 数据接入 + 知识库 + V23-V25 补丁 · 2026-05-20T14:01:24Z

**PASS** · 28/28 通过

| 用例 | 结果 | 实际 |
|---|---|---|
| connectors list code=0 | ✓ PASS | `0` |
| connector detail code | ✓ PASS | `contains 10004` |
| connector events code | ✓ PASS | `contains 0` |
| connector new-state _test 业务码 | ✓ PASS | `contains 0` |
| mappings list code=0 | ✓ PASS | `0` |
| mapping detail code | ✓ PASS | `contains 10004` |
| mapping versions code | ✓ PASS | `contains 0` |
| dictionaries list code=0 | ✓ PASS | `0` |
| import-tasks list code=0 | ✓ PASS | `0` |
| data-quality summary code=0 | ✓ PASS | `0` |
| data-quality coverage code=0 | ✓ PASS | `0` |
| knowledge bases list code=0 | ✓ PASS | `0` |
| kb detail code | ✓ PASS | `contains 10004` |
| knowledge search code=0 | ✓ PASS | `0` |
| 未登录访问 connectors 401 | ✓ PASS | `401` |
| V23-V25 6 张新表 | ✓ PASS | `6` |
| 审方 UNIQUE 索引 | ✓ PASS | `1` |
| audit_data_access 月分区(>=2) | ✓ PASS | `2` |
| cdr_patient.merged_into_id | ✓ PASS | `1` |
| observation code 字典 20 条 | ✓ PASS | `20` |
| ATC 字典 18 条 | ✓ PASS | `18` |
| 万古 J01XA is_high_alert | ✓ PASS | `t` |
| encounter.attending_physician_id | ✓ PASS | `1` |
| patient_ext.pregnancy_status | ✓ PASS | `1` |
| observation 2 新关联列 | ✓ PASS | `2` |
| microbiology.resistance_mechanisms_json | ✓ PASS | `1` |
| patient.name_encrypted | ✓ PASS | `1` |
| 抗菌药审批 status CHECK 存在 | ✓ PASS | `contains 1` |


## B3 · 智能体 + Prompt + Skill · 2026-05-20T14:01:25Z

**PASS** · 18/18 通过

| 用例 | 结果 | 实际 |
|---|---|---|
| agents list code=0 | ✓ PASS | `0` |
| agent detail code | ✓ PASS | `contains 10004` |
| agent versions code | ✓ PASS | `contains 0` |
| agent triggers code | ✓ PASS | `contains 0` |
| agent skills code | ✓ PASS | `contains 0` |
| agent groups list code=0 | ✓ PASS | `0` |
| agent group detail code | ✓ PASS | `contains 10004` |
| executions list code=0 | ✓ PASS | `0` |
| patient agent runs code=0 | ✓ PASS | `0` |
| prompt templates list code=0 | ✓ PASS | `0` |
| prompt detail code | ✓ PASS | `contains 10004` |
| prompt test-cases code | ✓ PASS | `contains 0` |
| skills list code=0 | ✓ PASS | `0` |
| skill detail code | ✓ PASS | `contains 10004` |
| skill invocations code | ✓ PASS | `contains 0` |
| B3 8 张新表 | ✓ PASS | `8` |
| prompt_template_version status CHECK | ✓ PASS | `1` |
| 未登录访问 agents 401 | ✓ PASS | `401` |


## B5 · Cohort + Report · 2026-05-20T14:01:25Z

**PASS** · 14/14 通过

| 用例 | 结果 | 实际 |
|---|---|---|
| cohorts list code=0 | ✓ PASS | `0` |
| cohort detail code | ✓ PASS | `contains 10004` |
| cohort members code | ✓ PASS | `contains 10004` |
| cohort snapshots code | ✓ PASS | `contains 10004` |
| cohort runs code | ✓ PASS | `contains 10004` |
| reports list code=0 | ✓ PASS | `0` |
| report detail code | ✓ PASS | `contains 10004` |
| report sections code | ✓ PASS | `contains 0` |
| report audits code | ✓ PASS | `contains 0` |
| report refs code | ✓ PASS | `contains 0` |
| exec batch items code | ✓ PASS | `contains 10004` |
| B5 8 张新表 | ✓ PASS | `8` |
| cohort 7 新列 | ✓ PASS | `7` |
| rpt_report CHECK 约束 | ✓ PASS | `contains 2` |


## B6 · Settings + Message + Monitoring · 2026-05-20T14:01:30Z

**PASS** · 21/21 通过

| 用例 | 结果 | 实际 |
|---|---|---|
| settings/llm code=0 | ✓ PASS | `0` |
| settings/smtp code=0 | ✓ PASS | `0` |
| settings/sms code=0 | ✓ PASS | `0` |
| settings/password code=0 | ✓ PASS | `0` |
| settings/security code=0 | ✓ PASS | `0` |
| settings/system code=0 | ✓ PASS | `0` |
| llm endpoints code=0 | ✓ PASS | `0` |
| llm endpoints >= 3 | ✓ PASS | `contains 3` |
| sms templates code=0 | ✓ PASS | `0` |
| sso providers code=0 | ✓ PASS | `0` |
| backup history code=0 | ✓ PASS | `0` |
| alerts list code=0 | ✓ PASS | `0` |
| cluster code=0 | ✓ PASS | `0` |
| messages list code=0 | ✓ PASS | `0` |
| inbox unread count code=0 | ✓ PASS | `0` |
| monitoring snapshot code=0 | ✓ PASS | `0` |
| monitoring connector-rates code=0 | ✓ PASS | `0` |
| B6 10 张新表 | ✓ PASS | `10` |
| sys_config seed >=12 | ✓ PASS | `25` |
| 15 元/床日 seed | ✓ PASS | `15` |
| 默认 LLM qwen-72b | ✓ PASS | `qwen-72b` |


## B7 · 驾驶舱 + 外部镜像 · 2026-05-20T14:01:31Z

**PASS** · 15/15 通过

| 用例 | 结果 | 实际 |
|---|---|---|
| cockpit/director code=0 | ✓ PASS | `0` |
| cockpit/director data | ✓ PASS | `<non-empty>` |
| cockpit/hospital code=0 | ✓ PASS | `0` |
| cockpit/hospital data | ✓ PASS | `<non-empty>` |
| cockpit/operations code=0 | ✓ PASS | `0` |
| cockpit/operations data | ✓ PASS | `<non-empty>` |
| cockpit refresh code=0 | ✓ PASS | `0` |
| monitoring snapshot code=0 | ✓ PASS | `0` |
| dict/units code=0 | ✓ PASS | `0` |
| dict/observation-codes code=0 | ✓ PASS | `0` |
| dict/atc code=0 | ✓ PASS | `0` |
| 3 个物化视图 | ✓ PASS | `3` |
| 外部镜像 8 张表 | ✓ PASS | `8` |
| 单位字典 >=15 | ✓ PASS | `contains 18` |
| ward-status 内部 endpoint 业务码 | ✓ PASS | `contains 0` |


## B8 · HIS 集成（商业核心） · 2026-05-20T14:01:31Z

**PASS** · 16/16 通过

| 用例 | 结果 | 实际 |
|---|---|---|
| signoffs list code=0 | ✓ PASS | `0` |
| pending pharmacist 业务码 | ✓ PASS | `contains 0` |
| billing-charges list code=0 | ✓ PASS | `0` |
| billing stats code=0 | ✓ PASS | `0` |
| push-logs list code=0 | ✓ PASS | `0` |
| push-logs fail-top code=0 | ✓ PASS | `0` |
| progress-notes list code=0 | ✓ PASS | `0` |
| adr-submissions list code=0 | ✓ PASS | `0` |
| B8 6 张核心表 | ✓ PASS | `6` |
| signoff CHECK 约束 | ✓ PASS | `contains 3` |
| billing 一床一日 UNIQUE | ✓ PASS | `1` |
| 15 元/床日 业务规则 | ✓ PASS | `15` |
| 30 天封顶 90 元 | ✓ PASS | `90` |
| HIS 权限点 6 个 | ✓ PASS | `6` |
| super_admin 绑定 HIS 权限 6 个 | ✓ PASS | `6` |
| 未登录访问 billing 401 | ✓ PASS | `401` |


## L17 · 浏览器端到端烟囱 · 2026-05-21T00:30:00Z

脚本：`frontend/e2e/smoke.sh`（轻量方案，不引入 Playwright）。

执行：`docker exec inpatient-frontend sh /tmp/smoke.sh`（BASE=http://127.0.0.1，等价于宿主 http://localhost:18800）。

**PASS** · 25/25 通过 · 覆盖 SPA fallback / 静态资源 / nginx 反代 /api / 鉴权 / 10+ 核心业务端点。

| 用例 | 结果 | 实际 |
|---|---|---|
| T01 home http 200 | ✓ PASS | `200` |
| T02 home 含 `<div id="root">` | ✓ PASS | `contains` |
| T03 SPA fallback /login 200 | ✓ PASS | `200` |
| T04 SPA fallback /dashboard 200 | ✓ PASS | `200` |
| T05 nginx /healthz | ✓ PASS | `ok` |
| T06 main JS 200 | ✓ PASS | `200` |
| T07 main JS size > 1MB | ✓ PASS | `2761830` |
| T08 main CSS 200 | ✓ PASS | `200` |
| T09 login biz code=0 | ✓ PASS | `0` |
| T10 token len > 100 | ✓ PASS | `269` |
| T11 login 含 super_admin 权限 | ✓ PASS | `contains` |
| T12 bad-password biz=20003 | ✓ PASS | `20003` |
| T13 未登录 http 401 | ✓ PASS | `401` |
| T14 GET /cdr/patients (患者) | ✓ PASS | `0` |
| T15 GET /workbench/dashboard | ✓ PASS | `0` |
| T16 GET /workbench/prescription-reviews (审方) | ✓ PASS | `0` |
| T17 GET /agent/agents (智能体) | ✓ PASS | `0` |
| T18 GET /knowledge/bases (知识库) | ✓ PASS | `0` |
| T19 GET /cockpit/director (驾驶舱主任) | ✓ PASS | `0` |
| T20 GET /cockpit/hospital (院级) | ✓ PASS | `0` |
| T21 GET /connector/connectors (HIS 接入) | ✓ PASS | `0` |
| T22 GET /settings/llm (管理后台) | ✓ PASS | `0` |
| T23 GET /his/billing-charges (HIS 计费) | ✓ PASS | `0` |
| T24 GET /his/signoffs (HIS 签字) | ✓ PASS | `0` |
| T25 GET /monitoring/snapshot (监控) | ✓ PASS | `0` |

**关键验证**：
- nginx SPA fallback (`try_files ... /index.html`) 工作正常，刷新任意路由不 404
- nginx 反代 `/api/ → business-app:8080` 工作正常（容器网络 + 上游解析）
- 前端构建产物 hash 资源加载 200，主 bundle ≈ 2.7MB（合理范围）
- JWT 鉴权链路打通：登录拿 token → Bearer 请求 → 业务端点 code=0


## B1 · IAM + 通用基础设施 · 2026-05-20T23:10:12Z

**PASS** · 19/19 通过

| 用例 | 结果 | 实际 |
|---|---|---|
| healthz status | ✓ PASS | `ok` |
| healthz 白名单 200 | ✓ PASS | `200` |
| 未登录拦截 401 | ✓ PASS | `401` |
| 错误密码返业务错误码 20003 | ✓ PASS | `20003` |
| admin 登录返 JWT | ✓ PASS | `<non-empty>` |
| 当前用户 username | ✓ PASS | `admin` |
| 权限包含 super_admin | ✓ PASS | `contains super_admin` |
| 用户分页 total | ✓ PASS | `<non-empty>` |
| 用户分页 page | ✓ PASS | `1` |
| 用户详情 id=1 | ✓ PASS | `1` |
| 用户详情 username | ✓ PASS | `admin` |
| 用户详情含 super_admin | ✓ PASS | `contains super_admin` |
| 角色列表非空 | ✓ PASS | `<non-empty>` |
| 权限列表 | ✓ PASS | `<non-empty>` |
| 科室树 | ✓ PASS | `<non-empty>` |
| Profile 当前 user id=1 | ✓ PASS | `1` |
| 审计日志 list | ✓ PASS | `<non-empty>` |
| 登出 code=0 | ✓ PASS | `0` |
| 旧 token 失效 | ✓ PASS | `10002` |


## B2 · CDR + 工作台 · 2026-05-20T23:10:13Z

**PASS** · 28/28 通过

| 用例 | 结果 | 实际 |
|---|---|---|
| patients 分页 code=0 | ✓ PASS | `0` |
| patients 分页 total | ✓ PASS | `<non-empty>` |
| patients page | ✓ PASS | `1` |
| patient detail code (0 或 404) | ✓ PASS | `contains 10004` |
| patient/1/encounters 返业务码 | ✓ PASS | `contains 0` |
| patient/1/vitals 返业务码 | ✓ PASS | `contains 0` |
| patient/1/labs 返业务码 | ✓ PASS | `contains 0` |
| patient/1/imaging 返业务码 | ✓ PASS | `contains 0` |
| patient/1/microbiology 返业务码 | ✓ PASS | `contains 0` |
| patient/1/progress-notes 返业务码 | ✓ PASS | `contains 0` |
| patient/1/intake-output 返业务码 | ✓ PASS | `contains 0` |
| patient/1/surgeries 返业务码 | ✓ PASS | `contains 0` |
| patient/1/medications 返业务码 | ✓ PASS | `contains 0` |
| patient/1/allergies 返业务码 | ✓ PASS | `contains 0` |
| patient/1/diagnoses 返业务码 | ✓ PASS | `contains 0` |
| encounters _current code | ✓ PASS | `contains 10004` |
| prescription-reviews list code=0 | ✓ PASS | `0` |
| _batch-approve 业务码 | ✓ PASS | `contains 0` |
| monitoring-tasks list code=0 | ✓ PASS | `0` |
| adr-reports list code=0 | ✓ PASS | `0` |
| discharge-education list code=0 | ✓ PASS | `0` |
| todo-tasks list code=0 | ✓ PASS | `0` |
| execution-batches code | ✓ PASS | `contains 0` |
| dashboard summary code=0 | ✓ PASS | `0` |
| 未登录访问 cdr/patients 401 | ✓ PASS | `401` |
| cdr_patient 镜像 4 列 | ✓ PASS | `source_id,source_system,sync_version,synced_at` |
| CDR 5 张新子表 | ✓ PASS | `5` |
| 工作台 3 张新表 | ✓ PASS | `3` |


## B4 · 数据接入 + 知识库 + V23-V25 补丁 · 2026-05-20T23:10:15Z

**PASS** · 28/28 通过

| 用例 | 结果 | 实际 |
|---|---|---|
| connectors list code=0 | ✓ PASS | `0` |
| connector detail code | ✓ PASS | `contains 10004` |
| connector events code | ✓ PASS | `contains 0` |
| connector new-state _test 业务码 | ✓ PASS | `contains 0` |
| mappings list code=0 | ✓ PASS | `0` |
| mapping detail code | ✓ PASS | `contains 10004` |
| mapping versions code | ✓ PASS | `contains 0` |
| dictionaries list code=0 | ✓ PASS | `0` |
| import-tasks list code=0 | ✓ PASS | `0` |
| data-quality summary code=0 | ✓ PASS | `0` |
| data-quality coverage code=0 | ✓ PASS | `0` |
| knowledge bases list code=0 | ✓ PASS | `0` |
| kb detail code | ✓ PASS | `contains 10004` |
| knowledge search code=0 | ✓ PASS | `0` |
| 未登录访问 connectors 401 | ✓ PASS | `401` |
| V23-V25 6 张新表 | ✓ PASS | `6` |
| 审方 UNIQUE 索引 | ✓ PASS | `1` |
| audit_data_access 月分区(>=2) | ✓ PASS | `2` |
| cdr_patient.merged_into_id | ✓ PASS | `1` |
| observation code 字典 20 条 | ✓ PASS | `20` |
| ATC 字典 18 条 | ✓ PASS | `18` |
| 万古 J01XA is_high_alert | ✓ PASS | `t` |
| encounter.attending_physician_id | ✓ PASS | `1` |
| patient_ext.pregnancy_status | ✓ PASS | `1` |
| observation 2 新关联列 | ✓ PASS | `2` |
| microbiology.resistance_mechanisms_json | ✓ PASS | `1` |
| patient.name_encrypted | ✓ PASS | `1` |
| 抗菌药审批 status CHECK 存在 | ✓ PASS | `contains 1` |


## B3 · 智能体 + Prompt + Skill · 2026-05-20T23:10:15Z

**PASS** · 18/18 通过

| 用例 | 结果 | 实际 |
|---|---|---|
| agents list code=0 | ✓ PASS | `0` |
| agent detail code | ✓ PASS | `contains 10004` |
| agent versions code | ✓ PASS | `contains 0` |
| agent triggers code | ✓ PASS | `contains 0` |
| agent skills code | ✓ PASS | `contains 0` |
| agent groups list code=0 | ✓ PASS | `0` |
| agent group detail code | ✓ PASS | `contains 10004` |
| executions list code=0 | ✓ PASS | `0` |
| patient agent runs code=0 | ✓ PASS | `0` |
| prompt templates list code=0 | ✓ PASS | `0` |
| prompt detail code | ✓ PASS | `contains 10004` |
| prompt test-cases code | ✓ PASS | `contains 0` |
| skills list code=0 | ✓ PASS | `0` |
| skill detail code | ✓ PASS | `contains 10004` |
| skill invocations code | ✓ PASS | `contains 0` |
| B3 8 张新表 | ✓ PASS | `8` |
| prompt_template_version status CHECK | ✓ PASS | `1` |
| 未登录访问 agents 401 | ✓ PASS | `401` |


## B5 · Cohort + Report · 2026-05-20T23:10:16Z

**PASS** · 14/14 通过

| 用例 | 结果 | 实际 |
|---|---|---|
| cohorts list code=0 | ✓ PASS | `0` |
| cohort detail code | ✓ PASS | `contains 10004` |
| cohort members code | ✓ PASS | `contains 10004` |
| cohort snapshots code | ✓ PASS | `contains 10004` |
| cohort runs code | ✓ PASS | `contains 10004` |
| reports list code=0 | ✓ PASS | `0` |
| report detail code | ✓ PASS | `contains 10004` |
| report sections code | ✓ PASS | `contains 0` |
| report audits code | ✓ PASS | `contains 0` |
| report refs code | ✓ PASS | `contains 0` |
| exec batch items code | ✓ PASS | `contains 10004` |
| B5 8 张新表 | ✓ PASS | `8` |
| cohort 7 新列 | ✓ PASS | `7` |
| rpt_report CHECK 约束 | ✓ PASS | `contains 2` |


## B6 · Settings + Message + Monitoring · 2026-05-20T23:10:22Z

**PASS** · 21/21 通过

| 用例 | 结果 | 实际 |
|---|---|---|
| settings/llm code=0 | ✓ PASS | `0` |
| settings/smtp code=0 | ✓ PASS | `0` |
| settings/sms code=0 | ✓ PASS | `0` |
| settings/password code=0 | ✓ PASS | `0` |
| settings/security code=0 | ✓ PASS | `0` |
| settings/system code=0 | ✓ PASS | `0` |
| llm endpoints code=0 | ✓ PASS | `0` |
| llm endpoints >= 3 | ✓ PASS | `contains 3` |
| sms templates code=0 | ✓ PASS | `0` |
| sso providers code=0 | ✓ PASS | `0` |
| backup history code=0 | ✓ PASS | `0` |
| alerts list code=0 | ✓ PASS | `0` |
| cluster code=0 | ✓ PASS | `0` |
| messages list code=0 | ✓ PASS | `0` |
| inbox unread count code=0 | ✓ PASS | `0` |
| monitoring snapshot code=0 | ✓ PASS | `0` |
| monitoring connector-rates code=0 | ✓ PASS | `0` |
| B6 10 张新表 | ✓ PASS | `10` |
| sys_config seed >=12 | ✓ PASS | `25` |
| 15 元/床日 seed | ✓ PASS | `15` |
| 默认 LLM qwen-72b | ✓ PASS | `qwen-72b` |


## B7 · 驾驶舱 + 外部镜像 · 2026-05-20T23:10:23Z

**PASS** · 15/15 通过

| 用例 | 结果 | 实际 |
|---|---|---|
| cockpit/director code=0 | ✓ PASS | `0` |
| cockpit/director data | ✓ PASS | `<non-empty>` |
| cockpit/hospital code=0 | ✓ PASS | `0` |
| cockpit/hospital data | ✓ PASS | `<non-empty>` |
| cockpit/operations code=0 | ✓ PASS | `0` |
| cockpit/operations data | ✓ PASS | `<non-empty>` |
| cockpit refresh code=0 | ✓ PASS | `0` |
| monitoring snapshot code=0 | ✓ PASS | `0` |
| dict/units code=0 | ✓ PASS | `0` |
| dict/observation-codes code=0 | ✓ PASS | `0` |
| dict/atc code=0 | ✓ PASS | `0` |
| 3 个物化视图 | ✓ PASS | `3` |
| 外部镜像 8 张表 | ✓ PASS | `8` |
| 单位字典 >=15 | ✓ PASS | `contains 18` |
| ward-status 内部 endpoint 业务码 | ✓ PASS | `contains 0` |


## B8 · HIS 集成（商业核心） · 2026-05-20T23:10:23Z

**PASS** · 16/16 通过

| 用例 | 结果 | 实际 |
|---|---|---|
| signoffs list code=0 | ✓ PASS | `0` |
| pending pharmacist 业务码 | ✓ PASS | `contains 0` |
| billing-charges list code=0 | ✓ PASS | `0` |
| billing stats code=0 | ✓ PASS | `0` |
| push-logs list code=0 | ✓ PASS | `0` |
| push-logs fail-top code=0 | ✓ PASS | `0` |
| progress-notes list code=0 | ✓ PASS | `0` |
| adr-submissions list code=0 | ✓ PASS | `0` |
| B8 6 张核心表 | ✓ PASS | `6` |
| signoff CHECK 约束 | ✓ PASS | `contains 3` |
| billing 一床一日 UNIQUE | ✓ PASS | `1` |
| 15 元/床日 业务规则 | ✓ PASS | `15` |
| 30 天封顶 90 元 | ✓ PASS | `90` |
| HIS 权限点 6 个 | ✓ PASS | `6` |
| super_admin 绑定 HIS 权限 6 个 | ✓ PASS | `6` |
| 未登录访问 billing 401 | ✓ PASS | `401` |

