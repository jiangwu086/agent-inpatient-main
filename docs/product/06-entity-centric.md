# 06 - Entity-Centric 模块抽象（v3 终版）

> 推翻 v2 的 "8 大工作场景 / 21 个子菜单"。
>
> v3 回到**实体中心**：菜单按"实体类型"分，不按"功能切片"分。
> 版本：v3 · 日期：2026-05-19

---

## 为什么 v2 是错的

| v2 做法 | 实际效果 |
|---------|---------|
| "药学查房" 单独菜单 | 只是 #1 智能体的快捷入口，本质和 /agents/1 一样 |
| "药学会诊" 单独菜单 | #3/#4 智能体快捷入口 |
| "处方点评" 单独菜单 | #10/#13/#14 三个智能体的快捷入口 |

**问题**：把"智能体能力"复制到了菜单维度。智能体一旦增删，菜单就要改。**功能 != 模块**。

---

## v3 核心原则

> **菜单按"实体类型"分，不按"功能切片"分**

只有 4 种核心实体：

```
┌──────────────────────────────────────────────┐
│  患者 (Patient)                              │
│  ├─ 患者列表 / 详情                          │
│  └─ 详情页内部能跑任意智能体                  │
├──────────────────────────────────────────────┤
│  智能体 (Agent)                              │
│  ├─ 全部 37 个智能体清单                     │
│  ├─ 详情 / 编辑 / 灰度 / 执行历史            │
│  └─ 智能体组（编排）                         │
├──────────────────────────────────────────────┤
│  任务 (Task)  ← 智能体产生的待办              │
│  ├─ 审方 / 监护 / 会诊请求 / ADR 跟进 / ...  │
│  └─ 都是同一种 entity，type 字段区分          │
├──────────────────────────────────────────────┤
│  报告 (Report) ← 智能体生成的产物             │
│  ├─ 查房报告 / 会诊报告 / 点评报告 / ...    │
│  └─ 都是同一种 entity，type 字段区分          │
└──────────────────────────────────────────────┘
```

辅助实体：
- **群组 (Cohort)** — 患者集合
- **知识库 / Prompt / Skill** — 智能体的依赖

---

## v3 菜单结构（极简 8 项）

```
┌────────────────────────────────────────┐
│ 🏠 工作台                              │
│    今日待办 / 关键指标 / 我的患者快览    │
├────────────────────────────────────────┤
│ 👤 患者                                 │
│    列表 + 详情 (内含全智能体工作区)     │
├────────────────────────────────────────┤
│ 📋 任务                                 │
│    一个列表 · 类型 tag 区分:            │
│      [审方] [监护] [会诊] [ADR] [教育]  │
├────────────────────────────────────────┤
│ 📄 报告                                 │
│    一个列表 · 类型 tag 区分:            │
│      [查房] [会诊] [点评] [评价] ...    │
├────────────────────────────────────────┤
│ 🧠 智能体                               │
│    ├ 智能体清单 (37 个)                 │
│    ├ 智能体组 (DAG)                     │
│    └ Skill 库                          │
├────────────────────────────────────────┤
│ 👥 群组                                 │
├────────────────────────────────────────┤
│ 📚 知识库 / Prompt                      │
├────────────────────────────────────────┤
│ ⚙️ 管理后台                              │
│    数据接入 / 组织 / 审计 / 系统        │
└────────────────────────────────────────┘
```

**8 个一级菜单**。再多场景智能体都不会让菜单变长。

---

## 关键体验路径

### A · 我要审方
- 进**任务**，type=审方 → 见所有待审医嘱 → 点开决策
- 或：直接打开**患者详情**，看右栏「智能体工作区」的审方记录

### B · 我要做药学查房
- 进**任务**，type=查房 → 见今早 AI 已生成的查房草稿列表 → 逐个 review
- 或：进**患者**列表 → 点患者 → 在患者工作区跑"药学查房"

### C · 我要看某月医嘱点评
- 进**报告**，type=医嘱点评 → 列表里找该月报告 → 打开

### D · 我要给患者发起药学会诊
- 进**患者详情** → 在工作区"运行智能体" → 选 "药学会诊" → 提交任务

### E · 我要管理智能体配置
- 进**智能体** → 列表/详情/编辑

→ 所有 37 个智能体的入口都通过"患者 / 任务 / 报告 / 智能体"四个 entity 中心化访问。

---

## 任务 (Task) Entity 设计

```typescript
interface Task {
  id, type: 'prescription_review' | 'monitoring' | 'consultation' |
            'adr_followup' | 'discharge_education' | 'chronic_followup' |
            'medication_reconciliation' | 'pharmacy_round' | 'critical_value' | ...,
  patientId,
  agentId,               // 产生这个任务的智能体
  riskLevel,
  title, description,
  slaDueAt,
  status: 'pending' | 'in_progress' | 'completed' | 'dismissed',
  assignedTo,
  link,                  // 处理 URL（可能是 /prescription-review/:id, /patients/:id?action=consultation 等）
}
```

任务列表用 type filter 区分。点击任务进入相应的处理界面。

---

## 报告 (Report) Entity 设计

```typescript
interface Report {
  id, type: 'pharmacy_round' | 'consultation' | 'mtm' | 'discharge_education' |
            'prescription_audit' | 'medication_audit' | 'drug_evaluation' |
            'adr_signal' | 'chronic_followup' | 'drg_analysis' | ...,
  agentId,
  agentName,
  patientId?, cohortId?, drugId?,   // 报告的目标
  title, summary,
  contentJson,           // 结构化内容
  status: 'draft' | 'pending_review' | 'published' | 'archived',
  ...
}
```

---

## 移除的 v2 菜单项

```
✗ 药学查房 → /tasks?type=pharmacy_round + /patients/:id 工作区
✗ 药学会诊 → /tasks?type=consultation
✗ 用药方案优化 → /patients/:id 工作区 + /reports?type=mtm
✗ 用药重整 → /tasks?type=medication_reconciliation
✗ ADR 风险信号 → /reports?type=adr_signal
✗ 危急值响应 → /tasks?type=critical_value
✗ 慢病随访 → /tasks?type=chronic_followup
✗ 门诊咨询 → /tasks?type=outpatient_consult
✗ 药学门诊 → /tasks?type=pharmacy_clinic
✗ 处方点评 → /reports?type=prescription_audit
✗ 医嘱点评 → /reports?type=medication_audit
✗ 中药点评 → /reports?type=tcm_audit
✗ 前置审核规则 → /agents (智能体配置层)
✗ 药品综合评价 → /reports?type=drug_evaluation
✗ 新药引进 → /reports?type=new_drug
✗ 药品淘汰 → /reports?type=drug_phaseout
✗ 中药临床评价 → /reports?type=tcm_evaluation
✗ 集采管理 → /reports?type=centralized_procurement
✗ 基药医保 → /reports?type=essential_medication
✗ DRG/DIP 管控 → /reports?type=drg_control
✗ 药品有效期 → /reports?type=drug_expiry
```

**21 个分散菜单 → 2 个整合菜单**（任务 + 报告，用 type filter 切换视图）。

---

## 角色可见性（简化）

| 实体 | 一线药师 | 主任药师 | 实施 | 管理员 |
|------|:-:|:-:|:-:|:-:|
| 患者 | ✅ 本科室 | ✅ 全院 | 🟡 只读 | ✅ |
| 任务 | ✅ 我的 | ✅ 全部 | 🟡 | ✅ |
| 报告 | ✅ 我的 | ✅ 全部 | 🟡 | ✅ |
| 智能体 | 🟡 只读 | ✅ | 🟡 | ✅ |
| 群组 | ✅ | ✅ | ❌ | ✅ |
| 管理后台 | ❌ | ❌ | ✅ | ✅ |

---

## 实施

1. ✅ menu.ts 简化为 8 个一级菜单
2. ✅ 删除 21 个 SceneStub 路由
3. ⏳ 新建 /tasks 页面 - 统一任务中心，type filter
4. ✅ /reports 已存在 - 加强 type filter
5. ⏳ 强化 /patients/:id 患者工作区 - 加"运行智能体"action
