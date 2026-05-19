# 07 - 执行模型 (Run) · 4 种组合

> 智能体执行的统一抽象：1×1 / 1×N / N×1 / N×N
>
> 版本：v1 · 日期：2026-05-19

## 4 种组合矩阵

```
                  ┌─────────────────┬─────────────────┐
                  │  1 个智能体      │  N 个智能体      │
┌─────────────────┼─────────────────┼─────────────────┤
│ 1 个患者         │  ① 单点决策     │  ③ DAG 全流程    │
│                  │  (审方/查房)    │  (智能体组)      │
├─────────────────┼─────────────────┼─────────────────┤
│ N 个患者         │  ② 群组批量     │  ④ 大批量        │
│                  │  (监护/教育)    │  (晨间全院扫描)  │
└─────────────────┴─────────────────┴─────────────────┘
```

### ① 1 智能体 × 1 患者 ─ 最高频

- **场景**：审方 (#5)、药学查房 (#1)、ADR 评估 (#22)、单次会诊
- **触发**：事件 / 人工（在患者详情页"运行智能体"按钮）
- **执行**：同步 / 几秒到几十秒
- **产物**：1 个任务（药师 review） + 1 份报告 / 决策

### ② 1 智能体 × N 患者（群组批量） ─ 主任药师早晨

- **场景**：每日早晨跑"心内 ICU 在院"群组的"用药监护"(#2)
- **触发**：cron 定时 / 人工（在群组详情"执行智能体"按钮）
- **执行**：异步批量 / 几分钟到几十分钟
- **产物**：N 个任务（按风险排序）+ 1 份汇总报告

### ③ N 智能体 × 1 患者（智能体组 / DAG）─ 复杂病例

- **场景**：复杂患者跑"抗菌药物全流程"(查房 → 剂量调整 → TDM 模拟 → 出建议)
- **触发**：人工（患者详情页"运行智能体组"按钮）
- **执行**：DAG 串行/并行 / 几十秒到几分钟
- **产物**：每个 agent 各产 1 个任务/输出 + 1 份综合报告

### ④ N 智能体 × N 患者 ─ 大批量

- **场景**：周一早晨跑"全院在院" × "晨间扫描组"(查房 + ADR + 危急值响应)
- **触发**：cron / 人工（新建执行批次）
- **执行**：异步大批量 / 几十分钟到几小时
- **产物**：N×M 个任务 + 1 份大批量报告 + 多份子报告

---

## 统一 Entity 模型

```typescript
interface Run {
  id, code,

  // ─── 输入 ───
  // 患者端
  patientIds?: number[];      // 直接选的患者 (1 或 N)
  cohortId?: number;          // 或用群组 (N)
  // 智能体端
  agentIds?: number[];        // 直接选的智能体 (1 或 N)
  agentGroupId?: number;      // 或用智能体组 DAG (N)

  // ─── 配置 ───
  mode: 'sync' | 'async' | 'batch';
  trigger: 'manual' | 'event' | 'cron' | 'cohort_subscription';
  priority: 'high' | 'normal' | 'low';

  // ─── 状态 ───
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  progress: { done, total, failed };

  // ─── 产物 ───
  taskIds: number[];          // 产生的待办任务
  reportIds: number[];        // 产生的报告

  // ─── 元数据 ───
  triggeredBy: userId;
  startedAt, endedAt;
  durationMs;
}
```

**4 种组合都是同一个 Run entity**，只是 `patientIds | cohortId` 和 `agentIds | agentGroupId` 的取值差异。

---

## 统一入口 - RunWizard

### 通用 3 步向导

```
┌─────────────────────────────────────────────────────┐
│ Step 1 · 患者源                                     │
│   ○ 单个患者     [选择患者...]                       │
│   ○ 多个患者     [批量选择 / 从列表勾选]              │
│   ○ 患者群组     [选择群组 / 实时匹配]                │
├─────────────────────────────────────────────────────┤
│ Step 2 · 智能体                                     │
│   ○ 单个智能体   [选择智能体...]                     │
│   ○ 多个智能体   [勾选 2-N 个]                       │
│   ○ 智能体组     [选择 DAG 编排]                     │
├─────────────────────────────────────────────────────┤
│ Step 3 · 配置 + 确认                                │
│   - 执行模式：同步 / 异步                            │
│   - 优先级：高 / 正常 / 低                           │
│   - 通知：完成后通知                                 │
│   - 预览：4 患者 × 2 智能体 = 8 个任务               │
│   [取消]  [保存为模板]  [立即执行]                   │
└─────────────────────────────────────────────────────┘
```

### 4 种快捷入口（预设 Wizard 默认值）

| 入口位置 | 行为 | 自动锁定 |
|---------|------|---------|
| 患者详情 → "运行智能体" | 跳到 Wizard，**Step 1 锁定为该患者** | patientIds = [当前] |
| 智能体详情 → "批量执行" | Wizard 锁定 agentIds = [当前]，Step 1 让用户选患者 | agentIds = [当前] |
| 群组详情 → "执行智能体" | Wizard 锁定 cohortId = [当前]，Step 2 让用户选 agent | cohortId = [当前] |
| Dashboard → "新建批次" | 完全空白 Wizard | — |
| 患者列表多选 → "运行" | 锁定 patientIds = [选中的多个] | patientIds = [选中] |

---

## URL 设计

```
/runs                       执行历史列表（所有 Run 的总览）
/runs/new                   新建运行（通用 Wizard）
/runs/new?patient=1001      预选患者
/runs/new?agent=5           预选智能体
/runs/new?cohort=9001       预选群组
/runs/new?patients=1001,1002,1003   多个患者
/runs/new?agents=1,2,3              多个智能体
/runs/:id                   单次运行详情（进度 + 产物）
```

---

## 后端接口

```
POST /api/v1/runs
{
  "patientIds": [1001, 1002],         # 或 "cohortId": 9001
  "agentIds": [1, 5, 22],             # 或 "agentGroupId": 30001
  "mode": "async",
  "priority": "normal",
  "notifyOnComplete": true
}
→ { runId, taskIds, status: 'pending' }

GET /api/v1/runs/:id           # 进度 + 产物
GET /api/v1/runs/:id/tasks     # 产生的所有任务
GET /api/v1/runs/:id/reports   # 产生的所有报告
POST /api/v1/runs/:id/_cancel
```

---

## 实施

### Phase 1 · 这一回合
1. ✅ 写设计文档
2. ⏳ 建 RunWizard 组件 + `/runs/new` 路由
3. ⏳ 在 PatientDetail / AgentEditor / CohortList 加"运行"入口
4. ⏳ 建 /runs 列表页

### Phase 2 · 后续
5. 后端 Run 表 + 编排逻辑
6. Run 详情页（进度可视化）
7. 模板保存 / 复用
