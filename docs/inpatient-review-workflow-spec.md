# 住院诊查（事后全病程整体用药分析）实现方案

> 来源：2026-06-11 主任评审会议。结论 = 当前 demo 定位错了。
> 现在做的是「前置审方 / 事前干预」，主任要的是「住院诊查 / 事后、全病程、整体用药分析」。
> 二者不是同一个产品。本方案描述如何从现有引擎升级到六步诊查工作流。
>
> **v2 更新（2026-06-19）**：结合「成熟平台/大厂做法」深度调研，对工作流分工、知识库依赖、防幻觉/合规机制做了修正。修正点见各节 `【调研修正】` 标注，证据见末尾「附录：调研依据」。

---

## 行业背书（一句话先说）

我们的方向与行业龙头一致，不是拍脑袋：
- **国内最成熟的合理用药厂商美康（Medicom）就是把「住院药学监护 PASSPharmCare」与「前置审方 PASSPharmReview」做成两个独立模块**。证实主任的判断——审方 ≠ 住院诊查，本来就该拆。
- 其整体用药体系是「**事前提醒 → 事中拦截 → 事后分析**」三段式，我们要做的住院诊查正是「事后分析」这段。

---

## 0. 定位对齐（验收标准）

| | 前置审方（现状） | 住院诊查（目标） |
|---|---|---|
| 时机 | 事前 | 事后 / 出院前 |
| 粒度 | 单张医嘱/处方 | 一个重点患者的**全部药** |
| 逻辑 | 合规检查（禁忌/剂量） | 拉通全病程做**有效性 + 整体重整** |
| 产物 | 审方结论 1 条 | 给医生 + 给患者两份建议报告 |
| 耗时基线 | 秒级 | 人工 30–40 分钟/复杂患者 → AI 前置压缩 |

**六步工作流 = 验收标准**：
1. **信息梳理** — 诊断 + 病程 + 用药 + 检验检查，拉成一个时间线
2. **单药合理性** — 每个药：适应症/超说明书/配伍禁忌
3. **联合用药** — 药物相互作用 + 重复用药 → 药物重整
4. **既往用药有效性** — 结合病程变化 + 指标变化判断「这个药用了到底有没有效」（如抗菌药 3–5 天看发热/炎症指标）。**最难、最有区分度**。
5. **不良反应排查** — 有没有药起反作用 / 触发已知禁忌 / 指标异常疑似药源性
6. **输出建议** — 给医生（停药/换药/指标监测）+ 给患者（用药教育注意事项）

---

## 1. 现状盘点（已勘察代码）

**地基已有：**
- CDR 数据齐全：`PatientService.detail()` 一次返回 360 视图，六步要的诊断/病程/医嘱/检验/过敏/体征都有结构（`PatientDetailDto`）。
- DAG 模型已建：`AgentGroup` / `AgentGroupNode`（nodeType: agent/skill/condition/branch/merge/start/end）/ `AgentGroupEdge`（支持条件路由）。
- 执行落库已有：`AgentExecution`（按月分区）+ `AgentExecutionStep`（stepType/status/duration/tokens）。
- Cohort → 批处理链路已通：`CohortRunService.runAgent()` → `wb_execution_batch` → `AgentRunner.runBatchAsync()` 逐患者执行。
- ai-engine 通用 LLM 链路已通：`/v1/chat`（自由文本）、`/v1/prescription/review`（schema 约束）、`/v1/extract`。

**关键缺口（必须补）：**
1. **DAG 执行器没接入** —— `AgentGroupService.run()`（`AgentGroupService.java:104`）直接抛「智能体组真实 DAG 执行器尚未接入」。DAG 是死的。
2. **步骤间无数据传递** —— 现在是「单 agent → 单次 LLM → 写一张表」。`AgentExecutionStep` 是「最后才写」的审计记录，不支持「读上一步 output 喂下一步 input」。
3. **只有审方 1 个 prompt** —— 六步缺 5 个，有效性评估这种最难的完全没有。
4. **产物没地方存** —— 只有 `prescription_review` 一张表。用药重整 / 有效性评估 / 不良反应分析的结论无表可落。

> 结论：不是改 prompt 能解决的，要把「单 agent 异步批处理」升级成「六步 DAG 编排 + 每步产物落库」。架构无硬障碍，四条线（编排引擎 / schema / 建表 / prompt）要齐头并进。

---

## 2. 目标架构

```
Cohort（重点患者群）
  └─ runAgentGroup(groupId=inpatient_review)        ← 新：群组级触发
       └─ wb_execution_batch（已有）
            └─ 逐患者：AgentGroupRunner.runDag()     ← 新：DAG 执行器
                 ├─ step1 信息梳理   → review_timeline（产物）
                 ├─ step2 单药合理性 → review_drug_finding[]
                 ├─ step3 联合用药   → review_interaction[] + 重整建议
                 ├─ step4 有效性评估 → review_effectiveness[]
                 ├─ step5 不良反应   → review_adverse_signal[]
                 └─ step6 汇总建议   → inpatient_review_report（主表，含医生/患者两份）
```

每步 = 一个 `Agent`（独立 prompt + version + schema），用 `AgentGroupEdge` 串成线性 DAG（step1→…→step6）。step N 的 `outputJson` 写入 `AgentExecutionStep.outputJson`，同时落对应产物表；step N+1 从主表 / step context 读前序结构化结论作为入参。

> 之所以拆成 6 个 agent 而不是 1 个大 prompt：①每步可独立调优/换模型；②有效性评估这种重活可以单独迭代；③人工审核可以停在任意 step；④符合 CLAUDE.md「配置驱动」。

---

## 3. 数据模型（Flyway，从 V94 起）

> 当前最新 V93。**不要手改库**，全走迁移脚本。

### V94 — 诊查报告主表
```sql
-- inpatient_review_report：一个患者一次诊查 = 一行
CREATE TABLE inpatient_review_report (
  id              BIGINT PRIMARY KEY,           -- snowflake
  patient_id      BIGINT NOT NULL,
  encounter_id    BIGINT,                       -- 本次住院
  agent_group_id  BIGINT NOT NULL,
  execution_id    BIGINT,                       -- 关联 agent_execution
  status          VARCHAR(32) NOT NULL DEFAULT 'running',
                  -- running / pending_review / approved / dismissed / failed
  -- 六步汇总产物（结构化 JSON，分步落，最后 step6 汇总）
  timeline_json        JSONB,   -- step1
  drug_findings_json   JSONB,   -- step2
  interactions_json    JSONB,   -- step3（含重整建议）
  effectiveness_json   JSONB,   -- step4
  adverse_signals_json JSONB,   -- step5
  advice_doctor_json   JSONB,   -- step6 给医生
  advice_patient_json  JSONB,   -- step6 给患者
  -- 人工审核（药师确认后才反馈医生）
  reviewer_id     BIGINT,
  reviewed_at     TIMESTAMPTZ,
  reviewer_note   TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_irr_patient ON inpatient_review_report(patient_id);
CREATE INDEX idx_irr_status  ON inpatient_review_report(status);
```

> 设计取舍：六步产物先用宽表 JSONB 列，不拆子表。理由：①查询永远是「按报告整体取」，无跨报告聚合需求；②每步 schema 还会变，JSONB 免迁移；③和现有 `prescription_review.ai_findings_json` 风格一致。
> 如果后续要「按 drug 维度统计有效性命中率」，再把 effectiveness 拆 `review_effectiveness` 子表。先不做。

### V95 — 复用现有产物表的关联
- step6 给患者的用药教育 → 写已有 `discharge_education`（contentJson），加 `review_report_id` 外键。
- step5 命中的不良反应信号 → 可选生成 `monitoring_task`（task_type=adr_followup）/ `adr_report` 草稿，加 `review_report_id` 关联。
- 不新建重复表，复用工作台已有容器，让结论直接进现有 UI。

---

## 4. 编排引擎（核心工程）

### 4.1 DAG 执行器
新增 `AgentGroupRunner`（参考现有 `AgentRunner` 单患者执行模式）：

```
runDag(groupId, patientId, batchItem):
  nodes, edges = load(groupId)
  order = topologicalSort(nodes, edges)        # 线性即可，但按拓扑实现以备分支
  report = createReport(patientId, groupId)    # V94 主表，status=running
  ctx = { patient: PatientService.detail(patientId) }   # step1 的原料
  for node in order:
     if node.type == 'condition'/'branch': evalRoute(...)   # MVP 可只支持线性
     step = openExecutionStep(execution, node)              # status=running
     input = buildInput(node, ctx, report)                  # 见 4.2
     output = callAgent(node.agentId, node.versionId, input) # 走 AiEngineClient
     persistStepOutput(step, output)                        # AgentExecutionStep.outputJson
     writeProductColumn(report, node, output)               # 落 V94 对应 JSONB 列
     ctx[node.stepKey] = output                             # 喂下一步
  report.status = 'pending_review'                          # 等药师确认
```

落点：
- 在 `AgentGroupService.run()`（`:104` 那个抛异常处）改为真实调度，或新增 `runGroupBatch()` 走 Cohort 批处理。
- 单患者同步执行（沿用 `AgentRunner` 的同步模型，批次层异步）。MVP **不做** step 级并行。

### 4.2 步骤间数据传递（缺口 2 的解法）
- 约定每个 step agent 的 `AgentVersion.inputSchema` 显式声明它要哪些前序产物（如 step4 要 `timeline` + `drug_findings`）。
- `buildInput()` 从 `report` 主表的对应 JSONB 列 + `ctx.patient` 组装入参。
- 不发明复杂的「引用表达式」，MVP 用固定约定：step N 能读 report 上所有已填列。

### 4.3 失败 / 恢复
- 任一 step 失败 → `report.status=failed`，`AgentExecutionStep` 记 errorMessage，批次 item 标 failed，**不**回滚已完成步骤（产物列保留，便于人工看到走到哪）。
- MVP 不做自动重试；提供「从失败 step 重跑」的手动入口（后续）。

---

## 5. 六步工作流（查库 vs AI 推理）

> 【调研修正 · 最重要】**不要把六步都当成「让 LLM 推理」。** 行业共识（美康 + Micromedex + 多篇同行评审研究）是：
> **确定性事实（配伍/相互作用/禁忌/重复用药）走规则引擎 + 知识库；LLM 只做检索增强、情境推理、文字综合，且必须标出处、拿不准要弃权。**
> LLM 当作「叠在确定性知识库之上的检索/综合层」，不允许凭空生成临床事实。

每步的「引擎类型」决定了它怎么实现、能不能信：

| step | 引擎类型 | agent/服务 | 输入 | 输出 schema 要点 | 说明 |
|---|---|---|---|---|---|
| 1 信息梳理 | **代码/取数**（无 LLM） | `ir_timeline` | 患者 360 | `{timeline:[{date,event,type}], drug_periods:[{drug,start,end,atc}]}` | 纯把医嘱起止+病程+检验对齐成时间线。**这步是确定性计算，别让 LLM 干**，它是后面的原料底座 |
| 2 单药合理性 | **规则库为主** + LLM 兜补 | `ir_drug_rationality` | timeline + 诊断 | `findings:[{drug,issue,severity,evidence,source}]` | 适应症/超说明书/剂量/禁忌 **优先查合理用药知识库**；库覆盖不到的灰色地带才用 LLM，且标「来源=LLM 推断」 |
| 3 联合用药 | **规则库**（强制） | `ir_interaction` | drug list | `{interactions:[{drugA,drugB,mechanism,severity,source}], duplicates:[...], reconciliation:[建议]}` | 相互作用/配伍禁忌/重复用药 **必须查知识库，不许 LLM 张嘴**。这是事实，错了出医疗事故 |
| 4 **有效性** | **LLM 推理**（核心难点） | `ir_effectiveness` | drug_periods + 指标时间线 + 病程 | `assessments:[{drug,indication,verdict:effective/ineffective/**uncertain/insufficient_data**,evidence,confidence}]` | 见下方专门说明。**必须允许「拿不准」「数据不足」，禁止硬给结论** |
| 5 不良反应 | LLM 推理 + 规则库校验 | `ir_adverse` | drug + 异常指标 | `signals:[{drug,suspected_reaction,abnormal_finding,likelihood,source}]` | 异常 lab 反查药源性；已知 ADR 查库确认，未知关联走 LLM 但标「疑似/待药师判断」 |
| 6 汇总建议 | LLM 综合 | `ir_advice` | step2–5 全部 | `{for_doctor:[{action,drug,reason,source}], for_patient:[{drug,note}]}` | 把前五步结构化结论综合成两份建议；每条建议带 source 溯源到是哪步、哪条规则/哪段证据 |

> 所有输出 schema 统一加 `source` 字段（溯源）和 `confidence`/`severity`。输出格式建议直接照 **CDS Hooks 卡片标准**（见 §5.2），国际通用、现成。

### 5.1 第 4 步「有效性评估」—— demo 命门 + AI 最容易翻车处

主任验收就盯这一步：抗菌药用了 3–5 天，病程里发热退没退、炎症指标降没降。
- **数据够**：`cdr_observation`（`observed_at`+`abnormal_flag`）+ `cdr_medication_request`（`start_at/end_at`），难在 step1 要把「用药区间 ↔ 该区间内相关指标/症状趋势」对齐了喂进来。
- **方法学可借鉴 TDM（治疗药物监测）专家共识**：业界判断药效有成熟范式（指标/浓度 ↔ 疗效挂钩），第 4 步 prompt 应参考，而不是让 LLM 自由发挥。
- 【调研修正 · 必看】真实研究显示：**AI 用药审查的错误里约 86% 是「临床情境推理」错（不是缺知识），换更大模型/加知识库都解决不了**；某 LLM 用药审查灵敏度 100% 但特异度仅 83%，只有 46.9% 的患者全部问题判对。有效性评估正是最吃情境推理的活。
  → **设计上必须保守**：verdict 强制保留 `uncertain` / `insufficient_data` 两个出口，**宁可输出「建议药师关注」也不硬下「该药无效」**。把「拿不准就弃权/上报」写进 prompt 和 schema，而不是寄望模型更大就更准。

### 5.2 输出格式：照搬 CDS Hooks 卡片

每条建议 = 一张卡：`summary`（一句话）+ `indicator`（info/warning/critical）+ `source`（来源/规则号/证据）+ `suggestions`（可执行动作）+ `links`（溯源）。
这是 HL7 国际标准，满足 CLAUDE.md「LLM 输出必须 schema 约束」，且未来对接外部系统不返工。

### 5.3 数据补强（CDR connector，可并行做）
- 既往用药历史（跨本次住院，过去 N 个月）—— 用药重整需要。
- 既往诊断转归（cured/improved/same/worsened）—— 有效性评估参考。

---

## 5bis. 知识库依赖（新增 · 不能漏的工作量）

> 【调研修正】§5 里 step 2/3/5 的「查库」要有库可查。这是新增的一条硬依赖，**别等开发到一半才发现 AI 判断没有事实底座**。

- 国内厂商（美康 MCDEX）都是**自建本土合理用药知识库**：中文药品说明书 + 国内用药规范 + 权威文献。**不直接采购 First Databank / Micromedex / Lexicomp**（贵、且不对中文说明书）。
- 我们的选择（按工作量从小到大）：
  1. **接国内现成库**（如有商务渠道）—— 最快，但要授权/费用。
  2. **自建最小可用库** —— 先覆盖本院 Top 用药的相互作用/配伍/禁忌，够 demo + 首批科室。
  3. 海外库作补充参考，不作依赖项。
- 【调研修正 · 头号坑】**厂商规则库一开始全是误报，必须大砍**：某院把规则从 30.9 万条砍到 2.8 万条（−91%），药物配伍从 24.6 万砍到 1236 条。原因是没临床意义的告警把医生烦到不理你（「告警疲劳」，这类产品头号死因）。
  → 规则**不是越多越好**，要药学专家筛、宁缺毋滥；拦截类规则上线前先书面知会临床科室。
  → 规则维护要做成闭环：药品信息同步 → 规则创建 → 多级审核 → 归档/启用。

---

## 6. 落地优先级

**P0（产品形态成立）**
- [ ] V94 主表迁移
- [ ] `AgentGroupRunner` 线性 DAG 执行器 + 步骤间数据传递（4.1 / 4.2）
- [ ] 六步 agent 的 6 份 version（inputSchema / outputSchema），prompt 可先粗
- [ ] `AgentGroupService.run()` 接通真实调度
- [ ] 一个端到端 demo：选 1 个真实重点患者 → 跑六步 → 出报告

**P1（数据 + 质量）**
- [ ] 六步 prompt 调优，**重点 step4 有效性**
- [ ] CDR 补既往用药史 + 诊断转归
- [ ] 报告进工作台 UI（药师审核 → 确认 → 反馈医生）
- [ ] step6 患者建议接入 `discharge_education`

**P2（体验）**
- [ ] step 级人工审核暂停点 / 失败 step 重跑
- [ ] 批量出院患者「一键诊查」

---

## 7. 给主任复核的最短路径（对应会议待办「重录视频」）

会议待办是「优化方案 → 重录视频给主任复核」。要让视频站得住，最少要做到：
P0 全做 + step4 有效性出真实结论（哪怕其他步 prompt 还粗）。
因为主任的验收眼睛盯的就是「AI 能不能判断既往用药有没有效」——这是住院诊查区别于审方的灵魂。

---

## 8. 合规与防幻觉机制（调研强化 · 硬性）

> 【调研修正】这些不是「锦上添花」，是医疗合规刚需 + 产品不翻车的底线。

- **强制 human-in-the-loop（两级）**：系统先筛 → 药师人工复核才能反馈医生。国家《医疗机构处方审核规范》明文规定**药师是处方审核第一责任人**，AI 只前置，不替药师拍板。报告 `status` 必须经 `pending_review → approved` 才出口。
- **LLM 必有残余幻觉，按住假定 ~1.5%**：SOTA 模型在医疗文本上仍有约 1.5% 句级幻觉，其中近半「可能影响诊疗」。**任何 LLM 生成的用药结论禁止裸放给临床**，一律走人工复核 + 溯源。
- **审计日志按「四类幻觉」分类落库**：fabrication（凭空捏造）/ negation（否定错误）/ causality（因果错误）/ contextual（情境错误）+ omission（遗漏）。医疗合规审计刚需，也便于回归。
- **临床验收标准**：关键步（尤其 step4）的评测，每条 AI 输出至少两名临床医师独立标注、分歧由资深医师仲裁。

## 9. 待确认 / 风险

- **HIS 数据权限**：会议提到院内 HIS 招标已含「AI 临床决策支持」模块，但不含智慧药学，不冲突；前提是 HIS 开放底层数据库读权限。脱敏数据先训练，最终部署进院内与 CDR 交互。属商务/部署前提，不阻塞本方案的本地开发。
- **本土知识库依赖**：§5bis 的库要落实（自建最小可用库 or 接现成库），否则 step2/3/5 的「查库」无底座。这是新增的关键路径，**要尽早定**。
- **不引入新组件**：仍用自研状态机，不上 Temporal/Airflow（CLAUDE.md 已锁）。DAG 执行器是轻量自研。
- **编排拓扑提示**：调研里「多智能体 90.6% vs 单智能体 16.6%」的优势是**并行独立任务**场景；我们六步是**顺序依赖链**，并行收益有限、反而有误差传播风险。所以六步仍按线性 DAG 串，重点不是并行，而是**每步任务隔离 + 结构化交接 + 步步可溯源**。
- **QA 闸门**：交付前过 `./qa-full.sh`；六步报告字段（尤其 step4 结论、医生/患者建议）不允许出现 `—` / 占位，应在断言库加对应 check；新增 check：每条建议必须有 `source` 溯源、step4 verdict 不允许在数据不足时硬给 effective/ineffective。

---

## 附录：调研依据（2026-06-19 深度调研，逐条 3 票对抗式核验）

| 结论 | 来源 |
|---|---|
| 美康把住院药学监护 PASSPharmCare 与前置审方 PASSPharmReview 做成独立模块；「事前/事中/事后」三段式 | medicom.com.cn / mcdex.cn（官网+IPO 披露） |
| 知识来源是自建本土库（中文说明书+规范+文献），不直接采购 FDB/Micromedex/Lexicomp | medicom.com.cn / merative.com（Micromedex） |
| 必须「系统预审 → 药师二次人工复核」；国家规范定药师第一责任人 | 《医药导报》2023;42(5) + NHC《处方审核规范》 |
| 厂商规则库误报严重，某院 30.9 万→2.8 万条、配伍 24.6 万→1236 条 | 《医药导报》2023;42(5) |
| 多步推理用「轻 orchestrator + 单工具 worker」优于巨型 prompt（并行任务场景） | Mount Sinai, npj Health Systems 2025（medRxiv 2025.08.22.25334049） |
| LLM 应作检索+引用层叠在确定性知识库之上，不直接生成临床事实 | merative.com（Micromedex AI 搜索，2025-09） |
| 输出用 CDS Hooks 卡片（summary/indicator/source/suggestions/links） | HL7 CDS Hooks 1.0（cds-hooks.hl7.org） |
| SOTA LLM 仍有 ~1.47% 幻觉 / 3.45% 遗漏，近半为重大 | npj Digital Medicine 2025（PMC12075489） |
| 主导失败模式是情境推理（~86%），扩模型/知识库解决不了；特异度 83%、全对率 46.9% | arXiv 2512.21127（NHS 初级保健，2.1M 抽样） |
| 四类幻觉分类法 + ≥2 临床医师评审 + 资深仲裁 | npj Digital Medicine 2025（PMC12075489） |
| 有效性评估可参考 TDM（治疗药物监测）专家共识方法学 | TDM 中国专家共识（tdmchina.org 等） |

**局限**：本轮临床/药学线一手料集中在美康一家；卫宁健康、东华医为、医渡科技、惠每、大数医达、嘉和美康等点名厂商**尚未覆盖**（可补一轮）。工程线证据均为 Nature/医院同行评审研究，较扎实。
