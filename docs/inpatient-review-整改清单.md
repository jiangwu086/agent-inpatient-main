# 住院诊查 整改工程清单（照着就能改）

> 目标：把系统从「前置审方（单方事前审查）」整改为「住院诊查（事后全病程六步整体用药分析）」。
> 配套设计见 `inpatient-review-workflow-spec.md`（v2，含调研修正）。本清单只讲**怎么改、改哪、什么顺序、怎么验收**。
> 代码事实基于已读源码：`AgentRunner` / `AgentGroupService` / `AiEngineClient` / `CohortRunService` / `AgentExecutionStep`。

---

## 0. 总策略：复用现有链路，不另起炉灶

现有「Cohort（筛重点患者）→ wb_execution_batch → batch_item → AgentRunner 逐患者执行 → 落库审计」这条链路**完全可复用**。整改的本质只有两件事：

1. 新增一个 **「住院诊查」父 agent**（`category = inpatient_review`），它的单患者执行不再是「审方」或「通用 chat」，而是**跑一个六步 DAG**。
2. 新增一个 **DAG 执行器 `AgentGroupRunner`**，把死掉的 `AgentGroupService.run()`（`AgentGroupService.java:104` 抛异常处）真正点着。

这样：筛患者、批处理、batch_item 进度、agent_execution 审计 **全部白捡**，只新增「六步报告」这一张产物表 + 执行器 + 六步配置。

**调度路径（复用，零改造）**：
```
药师在 Cohort 页点「对这组跑 住院诊查」
  → CohortRunService.runAgent(cohortId, {agentId=住院诊查父agent})   ← 已有，不改
  → wb_execution_batch + items(pending)                              ← 已有，不改
  → AgentRunner.runBatchAsync → 逐患者 runForOnePatientWithExec      ← 改：加一个 category 分支
       └─ category=inpatient_review → AgentGroupRunner.runDag(...)   ← 新增
```

---

## 1. 数据库（Flyway，最新 V93，新脚本从 V94 起）

> 路径：`business-app/src/main/resources/db/migration/`。纯 SQL、PG 标准方言（兼容金仓）。**不要手改库**。

### `V94__inpatient_review_report.sql` —— 六步报告主表

```sql
-- 住院诊查报告：一个患者一次诊查 = 一行；六步产物各占一个 JSONB 列
CREATE TABLE inpatient_review_report (
  id              BIGINT      PRIMARY KEY,
  tenant_id       BIGINT      NOT NULL DEFAULT 1,
  patient_id      BIGINT      NOT NULL,
  encounter_id    BIGINT,
  agent_group_id  BIGINT      NOT NULL,
  execution_id    BIGINT,                         -- 关联 agent_execution.id（审计串联）
  batch_item_id   BIGINT,                         -- 关联 wb_execution_batch_item.id（进度回写）
  status          VARCHAR(32) NOT NULL DEFAULT 'running'
                  CHECK (status IN ('running','pending_review','approved','dismissed','failed')),
  current_step    SMALLINT    NOT NULL DEFAULT 0, -- 跑到第几步（0-6），失败时定位
  -- 六步结构化产物（分步落，step6 汇总）
  timeline_json        JSONB,   -- step1 信息梳理
  drug_findings_json   JSONB,   -- step2 单药合理性
  interactions_json    JSONB,   -- step3 联合用药/重复/重整
  effectiveness_json   JSONB,   -- step4 有效性评估（命门）
  adverse_signals_json JSONB,   -- step5 不良反应
  advice_doctor_json   JSONB,   -- step6 给医生
  advice_patient_json  JSONB,   -- step6 给患者
  -- 人工复核（合规：药师终审才出口）
  reviewer_id     BIGINT,
  reviewer_name   VARCHAR(64),
  reviewed_at     TIMESTAMPTZ,
  reviewer_note   TEXT,
  error_message   TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at      TIMESTAMPTZ
);
CREATE INDEX idx_irr_patient ON inpatient_review_report(patient_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_irr_status  ON inpatient_review_report(status)     WHERE deleted_at IS NULL;
CREATE INDEX idx_irr_exec    ON inpatient_review_report(execution_id);

COMMENT ON TABLE inpatient_review_report IS '住院诊查六步整体用药分析报告';
```

> 设计取舍：六步产物用宽表 JSONB，不拆子表（查询永远整体取、每步 schema 还会变）。和现有 `prescription_review.ai_findings_json` 风格一致。

### `V95__inpatient_review_seed.sql` —— 配置数据（父 agent + 六子 agent + group + 节点/边）

> 见 §5 的完整 seed SQL（含六步 prompt）。**这一步是「配置驱动」，不写死在代码里**（符合 CLAUDE.md）。

### `V96__inpatient_review_links.sql` —— 复用已有产物表关联（P1，可后置）

```sql
ALTER TABLE discharge_education ADD COLUMN review_report_id BIGINT;   -- step6 患者教育落回已有表
ALTER TABLE monitoring_task     ADD COLUMN review_report_id BIGINT;   -- step5 ADR 信号生成监护任务
CREATE INDEX idx_de_review ON discharge_education(review_report_id);
CREATE INDEX idx_mt_review ON monitoring_task(review_report_id);
```

---

## 2. 后端 Java（cn.chocwell.inpatient.agent / workbench）

### 2.1【新增】实体 + Mapper —— 报告表

- `agent/entity/InpatientReviewReport.java`（或放 workbench 包，按团队约定）
  `@TableName("inpatient_review_report")`，字段对应 V94，七个 `*_json` 用 `String`（沿用 Step 的 `inputJson/outputJson` 都是 String 的约定）。
- `agent/mapper/InpatientReviewReportMapper.java` extends `BaseMapper<InpatientReviewReport>`。
  > JSONB 列的更新沿用 `AgentRunner` 里的写法：`jdbc.update("UPDATE ... SET xxx_json = CAST(? AS JSONB) WHERE id=?", json, id)`，避免 MyBatis 处理 jsonb 类型麻烦。

### 2.2【新增 · 核心】`agent/service/AgentGroupRunner.java` —— DAG 执行器

构造注入照 `AgentRunner` 抄：`JdbcTemplate jdbc, AiEngineClient aiEngine, IdGenerator idGen, AgentExecutionStepMapper stepMapper, InpatientReviewReportMapper reportMapper`。

**核心方法**：
```java
/** 单患者跑一个六步 DAG。execId 由上游 AgentRunner 已建好的 agent_execution.id 传入。
 *  返回报告 id。失败抛异常（上游负责 batch_item / agent_execution 标 failed）。 */
public long runDag(Long groupId, Long patientId, Long execId, Long batchItemId) {
    // 1) 建报告 status=running
    long reportId = idGen.nextId();
    reportMapper.insert(... status='running', current_step=0, execution_id=execId, batch_item_id=batchItemId ...);

    // 2) 加载 node + edge，线性拓扑排序（MVP 只支持单链 start→...→end）
    List<Node> order = topoSort(loadNodes(groupId), loadEdges(groupId));

    // 3) ctx：第一步原料 = 患者 360（见 2.4），后续步读 report 已填列
    Map<String,Object> ctx = new LinkedHashMap<>();
    ctx.put("patient360", PatientService.detail(patientId));  // 或内部取数，见 2.4

    int idx = 0;
    for (Node n : order) {
        idx++;
        long stepId = openStep(execId, n, idx);              // agent_execution_step status=running
        try {
            String input  = buildStepInput(n, ctx, reportId);    // 见 2.3
            JsonNode out  = callStepAgent(n.agentId, input);     // aiEngine.chat + schema 约束 + 解析
            persistStepDone(stepId, input, out);                 // step.outputJson + tokens + duration
            writeProductColumn(reportId, n.stepKey, out);        // 落 V94 对应 *_json 列
            jdbc.update("UPDATE inpatient_review_report SET current_step=?, updated_at=now() WHERE id=?", idx, reportId);
            ctx.put(n.stepKey, out);                             // 喂下一步
        } catch (Exception e) {
            failStep(stepId, e);
            jdbc.update("UPDATE inpatient_review_report SET status='failed', error_message=?, updated_at=now() WHERE id=?", e.getMessage(), reportId);
            throw new RuntimeException("step " + n.stepKey + " failed: " + e.getMessage(), e);
        }
    }
    // 4) 全部成功 → 等药师复核
    jdbc.update("UPDATE inpatient_review_report SET status='pending_review', updated_at=now() WHERE id=?", reportId);
    return reportId;
}
```

**`callStepAgent` 要点（防幻觉/schema 约束，见 spec §5/§8）**：
- 取该子 agent 的 `prompt_inline`（系统提示）+ `buildStepInput` 拼的 user 输入 → `aiEngine.chat(sys, user, maxTokens)`。
- `ReviewResult.rawJson()` 是 `/v1/chat` 的响应体 `{ok, content, model, usage}`；取 `content`，按子 agent 的 `output_schema` 解析成 JSON。
- 解析失败 → 重试 1 次（prompt 追加「只输出 JSON」）；再失败 → 该 step 标 failed（不静默兜底，spec 红线）。
- **第 4 步特殊**：verdict 只允许 `effective/ineffective/uncertain/insufficient_data`；解析到越界值或证据不足 → 归一化到 `uncertain`，绝不硬给 effective/ineffective。

**`writeProductColumn` 映射**：
```
ir_timeline   → timeline_json
ir_drug_rationality → drug_findings_json
ir_interaction → interactions_json
ir_effectiveness → effectiveness_json
ir_adverse → adverse_signals_json
ir_advice → advice_doctor_json + advice_patient_json（step6 输出含两段，分别落两列）
```

### 2.3 `buildStepInput`（步骤间数据传递 —— 解决「步骤孤立」缺口）

约定：每步从 `ctx` 取它声明要的前序产物（spec §4.2）。MVP 用固定约定，不发明表达式语言：
- step1：只用 `ctx.patient360`
- step2：`timeline_json` + 诊断
- step3：step2 的 drug list
- step4：`timeline_json`（含 drug_periods）+ 指标时间线 + 病程  ← **命门，必须把「用药区间↔指标变化」对齐好**
- step5：drug list + 异常 lab
- step6：step2~5 全部
把这些拼成一段中文 user prompt（参考 `AgentRunner.runChatForPatient` 的拼法），尾部要求 LLM 按 `output_schema` 输出 JSON。

### 2.4 患者 360 取数（step1 原料）

两条路二选一：
- **复用** `cdr/service/PatientService.detail(patientId)`（已返回诊断/病程/医嘱/检验/过敏/体征全集）——首选，别重复造。
- 若 `detail()` 返回 DTO 不方便喂 LLM，在 `AgentGroupRunner` 内按 `AgentRunner.runChatForPatient` 的 SQL 风格取精简版。
> **关键**：step1 是确定性取数+对齐，**不调 LLM**（spec §5 修正：第 1 步是代码计算，不是 AI 步）。把医嘱 `start_at/end_at` 与 `cdr_observation.observed_at/abnormal_flag` 对齐成 drug_periods + 指标时间线，喂给 step4。

### 2.5【修改】`AgentRunner.runForOnePatientWithExec`（加一个分支）

现状（`AgentRunner.java:172`）只分 `isRxReview` vs `chat`。加第三支：
```java
boolean isInpatientReview = "inpatient_review".equals(category);
if (isInpatientReview) {
    Long groupId = resolveGroupIdForAgent(agentId);   // 父agent → 绑定的 group（配置/约定）
    long reportId = agentGroupRunner.runDag(groupId, patientId, execId, /*batchItemId*/ null);
    created = 1;
    outJson = "{\"reportId\":" + reportId + "}";
} else if (isRxReview) { ... } else { ...chat... }
```
> `execId` 这里已经建好（方法开头 INSERT agent_execution）。把它传进 `runDag` 让 step 挂在同一个 execution 下，审计自然串联。
> 注入 `AgentGroupRunner agentGroupRunner` 到 `AgentRunner` 构造器。

### 2.6【修改】`AgentGroupService.run(Long id)`（点着死开关）

`AgentGroupService.java:102-105` 现在直接抛异常。改为：手动触发 = 对「该 group 绑定的演示 cohort / 指定患者」建一个 batch 走既有链路，或最小实现——直接对传入患者同步跑一次：
```java
@Transactional
public Map<String,Object> run(Long id) {
    AgentGroup g = groupMapper.selectById(id);
    if (g == null) throw new BusinessException(ErrorCode.NOT_FOUND);
    // MVP：要求带 patientId 参数（controller 加 @RequestParam Long patientId）
    long reportId = agentGroupRunner.runDagStandalone(id, patientId);  // 内部自建 agent_execution
    return Map.of("reportId", reportId, "status", "pending_review");
}
```
> 批量正式路径仍走 Cohort（§0）；`run()` 只作单患者手动调试/录视频用。

### 2.7【新增】报告读取 API（给前端 + qa 断言）

`workbench` 或 `agent` 包加 controller：
- `GET /api/inpatient-review/reports?patientId=&status=` 列表
- `GET /api/inpatient-review/reports/{id}` 详情（含六步 JSON + 关联 agent_execution_step）
- `POST /api/inpatient-review/reports/{id}/review` 药师复核（body: decision approved/dismissed, note）→ 改 status + reviewer_*（合规闭环，spec §8）

---

## 3. ai-engine（FastAPI）

MVP **不新增 endpoint**，复用现有 `POST /v1/chat`（`ai-engine/app/main.py`）。六步的「schema 约束」放在 business-app 侧：prompt 里写死输出 JSON 结构 + Java 侧解析校验。

P1 再考虑：为 step4 有效性单开 `POST /v1/inpatient/effectiveness`，用 Pydantic 强约束 verdict 枚举（spec：第 4 步最易翻车，值得单独硬约束）。届时照 `prescription_review.py` 的 Pydantic + 规则兜底模式写。

---

## 4. 六步 Prompt 草稿（放进 §5 的 seed SQL 的 prompt_inline）

> 都遵守 spec §5 的「查库 vs AI 推理」分工 + §8 防幻觉（标 source、拿不准弃权）。

- **step1 `ir_timeline`（确定性，理论上不调 LLM；若先用 LLM 兜底则 prompt 极简）**
  「把以下患者数据整理成时间线和用药区间。只做整理不做判断。输出 JSON：`{timeline:[{date,event,type}], drug_periods:[{drug,atc,start,end,still_active}], lab_series:[{code,label,points:[{date,value,abnormal_flag}]}]}`」
- **step2 `ir_drug_rationality`**
  「逐个评估每个药是否对症、是否超说明书、剂量是否合理。**有明确依据才下结论，拿不准标 uncertain 并说明**。输出 `findings:[{drug,issue,severity,evidence,source}]`，source 标『说明书/指南/LLM推断』」
- **step3 `ir_interaction`**
  「检查药物相互作用、配伍禁忌、重复用药，给药物重整建议。**相互作用/配伍属事实，无把握标 needs_kb_check 不要编**。输出 `{interactions:[...],duplicates:[...],reconciliation:[...]}`」
- **step4 `ir_effectiveness`（命门）**
  「结合用药区间与该区间内相关指标/症状的变化，判断每个药有没有效。verdict 仅限 `effective|ineffective|uncertain|insufficient_data`。**证据不足必须给 insufficient_data，禁止硬下有效/无效**。参考 TDM 思路（指标↔疗效）。输出 `assessments:[{drug,indication,verdict,evidence,confidence}]`」
- **step5 `ir_adverse`**
  「排查可能的药源性不良反应（异常指标反查药物）。**只给疑似 + 待药师判断，不下定论**。输出 `signals:[{drug,suspected_reaction,abnormal_finding,likelihood,source}]`」
- **step6 `ir_advice`**
  「综合前五步，输出两份建议。`{for_doctor:[{action:停药|换药|监测,drug,reason,source}], for_patient:[{drug,note}]}`，每条 source 溯源到来自哪步」

输出格式统一向 **CDS Hooks 卡片**靠（summary/indicator/source/suggestions/links，spec §5.2）。

---

## 5. 配置 seed（V95 内容示例，节选）

```sql
-- 1) 六个子 agent（每个一行 agent + 一行 agent_version 带 prompt_inline / output_schema）
--    id 用固定大号常量便于幂等；category 随意，关键是被 group 节点引用
-- 2) 一个父 agent：category='inpatient_review'，是 Cohort 触发入口
INSERT INTO agent (id, code, name, category, business_category, status, ...)
VALUES (319000000000000001, 'inpatient_review', '住院诊查', 'inpatient_review', 'inpatient_review', 'active', ...);
-- 3) 一个 agent_group code='inpatient_review'，6 节点线性 + 5 边
--    node.agent_id 指向六个子 agent；edge from→to 串成 step1→...→step6
-- 4) 父 agent ↔ group 绑定：约定 group.code == agent.category，或在 agent 配置里存 group_id
```
> 具体 INSERT 由实现时按现有 `agent/agent_version/agent_group/agent_group_node/agent_group_edge` 表结构补全。父 agent↔group 绑定方式（`resolveGroupIdForAgent`）二选一：约定同 code，或 agent 表加 `bound_group_id` 列。

---

## 6. 前端（P1，spec 之外，简述）

`frontend/` 加「住院诊查报告」页（co-located：`InpatientReview/index.tsx` + `api.ts` + `types.ts`）：
- 列表：按 cohort run 展示报告 + status。
- 详情：六步分 Tab/折叠，第 4 步有效性用「用药区间 + 指标趋势」可视化（最打动主任）。
- 复核：药师「通过/驳回 + 批注」按钮 → 调 §2.7 复核 API。
> 注意 memory 里的坑：Snowflake id 当 string 用、`.tsx` 双胞胎陷阱。

---

## 7. 改动顺序（按依赖，逐步可验证）

1. **V94 建表** → flyway migrate 过。
2. **InpatientReviewReport 实体 + Mapper**。
3. **AgentGroupRunner**（先硬编码六步顺序跑通，不依赖 group 配置也行，便于先验证执行器骨架）。
4. **AgentRunner 加 inpatient_review 分支** + 注入 AgentGroupRunner。
5. **V95 seed**（父 agent + 六子 agent + group + 节点边）→ `resolveGroupIdForAgent` 接通。
6. **端到端 demo**：挑 1 个真实重点患者 → 走 Cohort 跑「住院诊查」→ 出一份 `inpatient_review_report`（六列都不空、step4 出真实 verdict）。
7. **报告读取/复核 API**（§2.7）。
8. **AgentGroupService.run() 接通**（§2.6，调试入口）。
9. **前端报告页**（P1）。
10. **ai-engine step4 强约束 endpoint**（P1）。

---

## 8. 验收点（强制过 `./qa-full.sh`，并新增断言）

按 CLAUDE.md QA 闸门 + memory「QA 必须下沉到字段级」：
- **断言库新增**（`qa-checks/qa-data-assertions.py`）：
  - `inpatient_review_report` 的六个 `*_json` 列在 status=pending_review 时**不允许为空**。
  - step4 `effectiveness_json` 里每条 verdict ∈ 枚举，且证据不足时必须是 `insufficient_data`（不允许空/硬给 effective）。
  - 每条 advice 必须有 `source` 字段（防幻觉溯源，spec §8）。
- **页面扫**（`qa-checks/qa-detail-crawl.py`）：报告详情页六步内容、医生/患者建议**不允许出现 `—`/占位**（memory：用户看到 — 就是真 bug）。
- **合规**：status 必须经 `pending_review → approved` 才算「已反馈医生」，不允许 running 直接出口。

---

## 9. 风险 / 回滚

- **本土知识库依赖（spec §5bis）**：step2/3/5 的「查库」MVP 先全用 LLM 推理 + 标 source=LLM，**但要在报告里显式标注「未经知识库核验」**，不能让药师误以为是确定性结论。库接入是 P1 关键路径，单独立项。
- **告警疲劳坑（spec §5bis）**：六步别贪多输出，每步只报有临床意义的，宁缺毋滥。
- **回滚**：整改全是「新增」（新表、新执行器、新 category 分支、新 seed），**不改动审方既有逻辑**。出问题只需停用「住院诊查」父 agent（status=paused）即可回到原状，零数据迁移风险。
- **不引入新组件**：DAG 执行器是自研轻量状态机，不上 Temporal/Airflow（CLAUDE.md 锁）。六步走线性 DAG、任务隔离、步步可溯源（调研：顺序依赖链不要追求并行）。
```
