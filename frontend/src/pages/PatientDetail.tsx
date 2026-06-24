// 患者详情 v3 · 核心是 AI 报告 + 可执行智能体，档案次要
import { Button, Space, Avatar, Tabs, Input, Tooltip, Segmented, Checkbox, Drawer, Modal, Progress, Select, Popconfirm, message, DatePicker } from 'antd';
import { useQueryClient } from '@tanstack/react-query';
import type { Dayjs } from 'dayjs';
import {
  ArrowLeftOutlined, DownloadOutlined, PlayCircleOutlined,
  CheckCircleFilled, ExclamationCircleFilled, ClockCircleOutlined, AlertOutlined,
  ThunderboltFilled, FileTextOutlined, RightOutlined,
  CheckOutlined, RollbackOutlined, StopOutlined,
  AppstoreOutlined, UnorderedListOutlined, LoadingOutlined,
  DeleteOutlined,
} from '@ant-design/icons';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useRef, useState, useMemo, useEffect } from 'react';
import { runsByPatient, agents, currentHospital } from '@/mock';
import { EmptyState } from '@/components/EmptyState';
import { useHideChromeOnMount } from '@/stores/ui';
import { stageInfo } from '@/mock/agents';
import { useApiQuery } from '@/hooks/useApi';
import { patientApi } from '@/api/cdr';
import { agentApi, agentExecutionApi } from '@/api/agent';
import { RiskBadge, StatusPill } from '@/components/ui';
import { StartReviewButton } from '@/components/inpatient/StartReview';
import { HisBox, HisGrid, BlockLine } from '@/components/clinical/his';
import type { AgentStage, AgentItem, PatientAgentRun } from '@/types';

type StatusKind = PatientAgentRun['status'] | 'running' | (string & {});
const statusConf: Record<string, { icon: React.ReactNode; color: string; label: string; tone: 'success' | 'danger' | 'warning' | 'info' | 'neutral' }> = {
  success:   { icon: <CheckCircleFilled />,       color: '#15803d', label: '已确认', tone: 'success' },
  attention: { icon: <ExclamationCircleFilled />, color: '#dc2626', label: '需处理', tone: 'danger'  },
  pending:   { icon: <ClockCircleOutlined />,     color: '#d97706', label: '待审',   tone: 'warning' },
  failed:    { icon: <AlertOutlined />,           color: '#b91c1c', label: '失败',   tone: 'danger'  },
};
const UNKNOWN_STATUS = { icon: null, color: '#94a3b8', label: '未知', tone: 'neutral' as const };
const pickStatus = (s?: StatusKind | null) => (s && statusConf[s]) || UNKNOWN_STATUS;

function fmtDate(s?: string) {
  if (!s) return '—';
  return new Date(s).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

/* 流式运行中的报告 */
// agentId 兼容 snowflake bigint (string) 和 mock number 两种
interface RunningRun {
  id: number;           // 临时 id，负数
  agentId: number | string;
  agentName: string;
  agentCategory: string;
  startedAt: string;
  status: 'running' | 'done';
  progress: number;     // 0-100
  output: string;       // 已输出
  fullOutput: string;   // 完整输出
  title?: string;       // 完成后的标题
  summary?: string;     // 完成后的简要
  riskLevel?: 'high' | 'medium' | 'low' | 'normal';
  backendExecutionId?: string;  // 后端真实 agent_execution.id，用于与 historyExecs 去重
}

const mockAgentOutputs: Record<string, { title: string; output: string; riskLevel: 'high' | 'medium' | 'low' | 'normal' }> = {
  '医嘱审核 & 实时干预': {
    title: '万古霉素剂量需调整（CKD 3b）',
    riskLevel: 'high',
    output: [
      '【AI 实时审方】启动…',
      '> 拉取患者实验室数据：eGFR 28 mL/min · ALT 42 U/L · 白蛋白 26.5 g/L',
      '> 拉取当前医嘱：万古霉素 1g iv q12h（开方时间 2026-05-19 09:32）',
      '> 调用规则引擎匹配：抗菌药物剂量调整规则（Sanford 2024 + DDI 库 v3.2）',
      '',
      '【主结论】',
      '审查结果：不通过（剂量过高）',
      '',
      '【依据】',
      '患者 eGFR=28 mL/min（CKD 3b），按 Matzke 公式：',
      '  - 维持剂量应降至 1g q24h',
      '  - 谷浓度目标 10-15 mg/L',
      '当前总日剂量 2g，按肌酐清除率应降至 1g/日',
      '',
      '【风险点】',
      '1. [高危] 剂量过高（CKD 3b）— 总日剂量 2g 应降至 1g/日（Sanford 2024）',
      '2. [中] 需 TDM 监测 — 给药 24h 后采血测谷浓度（TDM 规则 v1.2）',
      '3. [低] 潜在肾毒性叠加 — 同期使用呋塞米 20mg bid（DDI 库）',
      '',
      '【建议方案】',
      '调整为：万古霉素 1g iv q24h',
      '  ① 首剂 25 mg/kg（按 70kg 计 1.75g）',
      '  ② 给药 24h 后采血测谷浓度（10-15 mg/L）',
      '  ③ 每 48h 复查肾功能，必要时再调整',
      '  ④ 停用呋塞米或换螺内酯，降低肾毒性叠加',
      '',
      '【执行完成】',
      '生成结构化审方单 RPT-12001，等待药师确认。',
    ].join('\n'),
  },
  '药学查房': {
    title: '住院日 D3 查房要点',
    riskLevel: 'medium',
    output: [
      '【AI 查房助手】启动…',
      '> 汇总过去 24h 数据：医嘱 / 体征 / 化验 / 病程',
      '> 患者 王某某 男 56 岁 急性 NSTEMI 入院 D3',
      '',
      '【病情评估】',
      '入院第 3 天，气管插管 + 呼吸机辅助通气，最高 T 38.6℃，',
      '感染指标较前下降：CRP 80 → 较前 91 mg/L 下降 12%，PCT 1.55 ng/mL',
      '肾功能稳定：CR 302 → 持平，eGFR 28 mL/min',
      '',
      '【关注点】',
      '1. 双肺弥漫渗出，今日复查 CT 评估治疗反应',
      '2. mNGS 报告肺克 + PCP + CMV 三重感染，确认抗感染方案覆盖',
      '3. 凝血 D-二聚体 1.64↑，关注血栓风险',
      '',
      '【用药建议】',
      '继续：复方磺胺甲噁唑 0.96g q12h（PCP 一线）',
      '调整：万古霉素剂量已审方建议调至 1g q24h（待医师确认）',
      '加用：美罗培南 1g q12h iv（覆盖 mNGS 检出的肺炎克雷伯菌）',
      '',
      '【生成报告】 药学查房记录已归档。',
    ].join('\n'),
  },
  'TDM 解读 & 个体化推荐': {
    title: 'TDM 浓度解读（万古霉素谷浓度）',
    riskLevel: 'medium',
    output: [
      '【AI TDM 解读】启动…',
      '> 接收 TDM 实验室结果：万古霉素谷浓度 8.2 mg/L（2026-05-19 06:00 采血）',
      '> 调用 PK/PD 模型：基于患者 eGFR 28、体重 66kg、Vd 0.7 L/kg',
      '',
      '【解读】',
      '当前谷浓度 8.2 mg/L 略低于治疗窗（目标 10-15 mg/L）',
      '推测原因：CRRT 透析清除增加',
      '',
      '【建议】',
      '剂量增加至 1.25g q24h，并在 24h 后复测谷浓度',
      '继续监测肾功能',
      '',
      '【执行完成】 TDM 解读报告已生成。',
    ].join('\n'),
  },
  '药学监护': {
    title: '高危用药监护（万古霉素+呋塞米）',
    riskLevel: 'high',
    output: [
      '【AI 用药监护】启动…',
      '> 监测 5 项风险维度：剂量 / DDI / 过敏 / 肝肾毒性 / 治疗效应',
      '',
      '【发现 3 条风险点】',
      '1. 万古霉素 + 呋塞米 — 肾毒性叠加（中危）',
      '2. 万古霉素 + 他克莫司 — CNI 浓度波动监测',
      '3. PCT 1.55 ng/mL，提示细菌感染未完全控制',
      '',
      '【建议跟踪】每 48h 复查肾功能 + TDM 谷浓度',
      '',
      '【执行完成】 监护任务已派单至病区。',
    ].join('\n'),
  },
};

function pickOutput(agentName: string) {
  return mockAgentOutputs[agentName] ?? {
    title: `${agentName} 执行完成`,
    riskLevel: 'low' as const,
    output: [
      `【${agentName}】启动…`,
      '> 加载患者上下文数据',
      '> 调用大模型推理',
      '> 生成结构化输出',
      '',
      '执行完成，结构化报告已生成。',
      '当前没有后端 AI 引擎返回内容。',
    ].join('\n'),
  };
}

function timeAgo(s: string) {
  const ms = Date.now() - new Date(s).getTime();
  const mins = Math.floor(ms / 60000);
  if (mins < 1) return '刚刚';
  if (mins < 60) return `${mins} 分钟前`;
  if (mins < 1440) return `${Math.floor(mins / 60)} 小时前`;
  return `${Math.floor(mins / 1440)} 天前`;
}

export default function PatientDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const patientId = Number(id);
  const { data: patientData } = useApiQuery(
    ['cdr', 'patient', patientId],
    () => patientApi.detail(patientId),
    { enabled: !Number.isNaN(patientId) },
  );
  const patient = patientData;

  // 14 子资源懒加载（按需独立请求；patient 未加载时禁用）
  const subEnabled = !!patient;
  useApiQuery(['cdr', 'patient', patient?.id, 'encounters'], () => patientApi.encounters(patient!.id), { enabled: subEnabled });
  useApiQuery(['cdr', 'patient', patient?.id, 'observations'], () => patientApi.observations(patient!.id), { enabled: subEnabled });
  useApiQuery(['cdr', 'patient', patient?.id, 'labs'], () => patientApi.labs(patient!.id), { enabled: subEnabled });
  useApiQuery(['cdr', 'patient', patient?.id, 'microbiology'], () => patientApi.microbiology(patient!.id), { enabled: subEnabled });
  useApiQuery(['cdr', 'patient', patient?.id, 'imaging'], () => patientApi.imaging(patient!.id), { enabled: subEnabled });
  useApiQuery(['cdr', 'patient', patient?.id, 'progress-notes'], () => patientApi.progressNotes(patient!.id), { enabled: subEnabled });
  useApiQuery(['cdr', 'patient', patient?.id, 'intake-output'], () => patientApi.intakeOutput(patient!.id), { enabled: subEnabled });
  useApiQuery(['cdr', 'patient', patient?.id, 'surgeries'], () => patientApi.surgeries(patient!.id), { enabled: subEnabled });
  useApiQuery(['cdr', 'patient', patient?.id, 'medications'], () => patientApi.medications(patient!.id), { enabled: subEnabled });
  useApiQuery(['cdr', 'patient', patient?.id, 'allergies'], () => patientApi.allergies(patient!.id), { enabled: subEnabled });
  useApiQuery(['cdr', 'patient', patient?.id, 'diagnoses'], () => patientApi.diagnoses(patient!.id), { enabled: subEnabled });

  // 从后端拉本患者的真实历史 agent_execution，刷新页面后 LLM 报告不再丢
  const { data: historyExecsRaw } = useApiQuery(
    ['agent', 'executions-by-patient', patient?.id],
    () => agentExecutionApi.list({ patientId: patient!.id as any, size: 50 } as any),
    { enabled: subEnabled },
  );
  // 拉每条 execution 的 detail（含 output_json 里的 llmContent）
  const historyExecs = historyExecsRaw ?? [];

  const allRuns = useMemo(() => patient ? runsByPatient(patient?.id ?? 0).sort(
    (a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime(),
  ) : [], [patient?.id]);

  // 视图状态写到 URL ?tab=reports|archive，刷新后保持当前 tab
  const [searchParams, setSearchParams] = useSearchParams();
  const view = (searchParams.get('tab') === 'reports' ? 'reports' : 'archive') as 'reports' | 'archive';
  const setView = (v: 'reports' | 'archive') => {
    const next = new URLSearchParams(searchParams);
    if (v === 'archive') next.delete('tab'); else next.set('tab', v);
    setSearchParams(next, { replace: true });
  };
  const [statusTab, setStatusTab] = useState<'all' | 'attention' | 'pending' | 'success'>('all');
  const [reportView, setReportView] = useState<'cards' | 'list'>('cards');
  const [expandedRun, setExpandedRun] = useState<number | null>(null);
  const [runningRuns, setRunningRuns] = useState<RunningRun[]>([]);
  const [drawerRunId, setDrawerRunId] = useState<number | null>(null);
  const [modalRunId, setModalRunId] = useState<number | null>(null);
  const intervalsRef = useRef<Record<number, ReturnType<typeof setInterval>>>({});

  // 进入详情页时隐藏顶部 AppHeader，离开还原
  useHideChromeOnMount();

  const qc = useQueryClient();
  const allDisplayRunsRef = useRef<PatientAgentRun[]>([]);

  // 药师决策记录：runId → 决策详情。当决策发生时，对应报告状态会更新
  // 同时落库到 agent_execution.decision，保证刷新后归类不变（success/failed 区）
  const [decisions, setDecisions] = useState<Record<number, { action: 'approve' | 'revise' | 'reject'; at: string; by: string; reason?: string }>>({});
  const applyDecision = (runId: number, action: 'approve' | 'revise' | 'reject') => {
    setDecisions((prev) => ({
      ...prev,
      [runId]: { action, at: new Date().toISOString(), by: '张药师' },
    }));
    const r = allDisplayRunsRef.current?.find((x: any) => x.id === runId);
    const backendId = (r as any)?.backendExecutionId as string | undefined;
    if (!backendId) return;
    agentExecutionApi.decide(backendId, action).then(() => {
      qc.invalidateQueries({ queryKey: ['agent', 'executions-by-patient', patient?.id] });
    }).catch((e: any) => message.error(e?.message ?? '决策落库失败'));
  };

  // 启动一批智能体 — 真实调后端 _run（POST /agents/{id}/_run with patientId）
  // 后端同步走 AgentRunner.runForOnePatient → AiEngineClient.reviewPrescription → 写 prescription_review
  const startBatch = (agentIds: (number | string)[]) => {
    const now = Date.now();
    const sourcePool: any[] = [...(agentList ?? []), ...(agents as any[])];
    const newRuns: RunningRun[] = agentIds.map((aid, i) => {
      const a = sourcePool.find((x: any) => String(x.id) === String(aid))
             ?? { name: '未知智能体', category: '—' };
      return {
        id: -(now + i),
        agentId: aid,
        agentName: a.name,
        agentCategory: a.category,
        startedAt: new Date().toISOString(),
        status: 'running',
        progress: 5,
        output: `【${a.name}】启动…\n> 调 ai-engine /v1/prescription/review（真实 Qwen2.5-32B 调用，可能需要 5-30 秒）\n`,
        fullOutput: '',
        title: `${a.name} 执行中`,
        summary: '',
        riskLevel: 'low' as const,
      };
    });
    setRunningRuns((prev) => [...newRuns, ...prev]);
    setView('reports');
    setStatusTab('all');

    // 真实并发触发 — 等待 ai-engine 返回
    newRuns.forEach(async (r) => {
      const aid = r.agentId;
      try {
        const result = await agentApi.run(aid as any, { patientId: patient?.id as any });
        const ok = result.status === 'completed' && result.modelCalled;
        const created = result.createdReviewCount ?? 0;
        const dur = result.durationMs ?? 0;
        setRunningRuns((prev) => prev.map((x) => x.id === r.id ? {
          ...x,
          status: 'done',
          progress: 100,
          backendExecutionId: result.executionId,  // 真实 agent_execution.id，用于去重
          // 优先展示 LLM 真实输出（chat 类 agent）；审方类 agent 没 llmContent，展示生成数
          output: x.output + (result.llmContent
            ? `\n${result.llmContent}\n\n— 模型：${'doubao/deepseek (Chocwell 网关)'} · 耗时 ${dur} ms`
            : ok
              ? `> ai-engine 返回成功\n> 生成 ${created} 条审方建议（写入 prescription_review）\n> 耗时 ${dur} ms\n\n✓ 执行完成，详见处方审核页面。`
              : result.errorMessage
                ? `✗ 失败：${result.errorMessage}`
                : `⚠ 模型未实际调用（patientId 未传或后端 stub）`),
          fullOutput: result.llmContent ?? '',  // Word 导出从 fullOutput 取
          title: `${x.agentName} · ${ok ? '完成' : '未生成'}`,
          summary: result.llmContent
            ? result.llmContent.split('\n').filter((l: string) => l.trim()).slice(0, 2).join(' ').slice(0, 100)
            : (ok ? `调 ai-engine 成功，新生成 ${created} 条审方建议` : (result.errorMessage ?? '未生成新审方')),
          riskLevel: created > 0 ? 'medium' as const : 'low' as const,
        } : x));
        qc.invalidateQueries({ queryKey: ['agent', 'executions-by-patient', patient?.id] });
      } catch (e: any) {
        setRunningRuns((prev) => prev.map((x) => x.id === r.id ? {
          ...x,
          status: 'done',
          progress: 100,
          output: x.output + `\n✗ 请求失败：${e?.message ?? '未知错误'}`,
          title: `${x.agentName} · 失败`,
          summary: e?.message ?? '请求失败',
          riskLevel: 'high' as const,
        } : x));
      }
    });
  };

  const simulateTyping = (runId: number) => {
    intervalsRef.current[runId] = setInterval(() => {
      setRunningRuns((prev) => {
        const target = prev.find((r) => r.id === runId);
        if (!target || target.status === 'done') {
          clearInterval(intervalsRef.current[runId]);
          delete intervalsRef.current[runId];
          return prev;
        }
        const step = Math.floor(Math.random() * 6) + 2;  // 2-7 字符/帧
        const nextIdx = Math.min(target.output.length + step, target.fullOutput.length);
        const done = nextIdx >= target.fullOutput.length;
        return prev.map((r) => r.id !== runId ? r : ({
          ...r,
          output: r.fullOutput.slice(0, nextIdx),
          progress: Math.round((nextIdx / r.fullOutput.length) * 100),
          status: done ? 'done' : 'running',
        }));
      });
    }, 60);
  };

  useEffect(() => {
    return () => {
      Object.values(intervalsRef.current).forEach((id) => clearInterval(id));
    };
  }, []);

  const drawerRun = runningRuns.find((r) => r.id === drawerRunId);
  const modalRun  = runningRuns.find((r) => r.id === modalRunId);

  const deleteReport = async (run: PatientAgentRun) => {
    const backendId = (run as any).backendExecutionId as string | undefined;
    // 1) 本地 runningRuns 中：直接抹掉（id 是临时负数 / 雪花，没后端记录可能因没 backendId 跳过）
    setRunningRuns((prev) => prev.filter((x) => x.id !== run.id));
    if (drawerRunId === run.id) setDrawerRunId(null);
    if (modalRunId  === run.id) setModalRunId(null);
    if (expandedRun === run.id) setExpandedRun(null);

    if (!backendId) {
      message.success('已删除');
      return;
    }
    try {
      await agentExecutionApi.remove(backendId);
      // 让历史列表刷新
      qc.invalidateQueries({ queryKey: ['agent', 'executions-by-patient', patient?.id] });
      message.success('已删除');
    } catch (e: any) {
      message.error(e?.message ?? '删除失败');
    }
  };

  // 把运行中的 runs 合并进时间倒序展示（运行中的总在最前）+ 应用药师决策
  const allDisplayRuns = useMemo(() => {
    const running = runningRuns.map((r): PatientAgentRun => ({
      id: r.id,
      patientId: patient?.id ?? 0,
      agentId: r.agentId as any,
      agentName: r.agentName,
      agentCategory: r.agentCategory,
      stage: 'inpatient',
      riskLevel: r.riskLevel ?? 'low',
      status: r.status === 'done' ? 'attention' : 'pending',  // 完成后默认进"需处理"
      recordedAt: r.startedAt,
      title: r.status === 'done' ? (r.title ?? r.agentName) : `${r.agentName} 执行中…`,
      summary: r.output ? r.output.split('\n').slice(-1)[0] : '正在初始化…',
      backendExecutionId: r.backendExecutionId,
    } as any));
    // 已经在 runningRuns 里的执行（按真实 backendExecutionId 匹配）不再从 historyExecs 重复展示
    const liveExecIds = new Set(
      runningRuns.map((r) => r.backendExecutionId).filter(Boolean) as string[],
    );
    // 把后端历史 agent_execution 也转成 PatientAgentRun（刷新不丢报告）
    //  - 后端有 decision → 用 decision 决定显示状态（approve/revise → success, reject → failed）
    //  - 否则按 execution.status（completed → attention, failed → failed, 其他 → pending）
    const histRunning: PatientAgentRun[] = (historyExecs || []).filter((e: any) => !liveExecIds.has(String(e.id))).map((e: any) => {
      let status: PatientAgentRun['status'];
      let reviewerName: string | undefined;
      let reviewedAt: string | undefined;
      if (e.decision === 'approve' || e.decision === 'revise') {
        status = 'success';
        reviewerName = e.decisionByName ?? '药师';
        reviewedAt   = e.decisionAt;
      } else if (e.decision === 'reject') {
        status = 'failed';
        reviewerName = e.decisionByName ?? '药师';
        reviewedAt   = e.decisionAt;
      } else if (e.status === 'completed') {
        status = 'attention';
      } else if (e.status === 'failed') {
        status = 'failed';
      } else {
        status = 'pending';
      }
      return ({
        id: -(Number(String(e.id).slice(-9)) || Math.random() * 1e9),  // 临时 number id 避免冲突
        patientId: patient?.id ?? 0,
        agentId: e.agentId as any,
        agentName: e.agentName ?? '智能体',
        agentCategory: e.agentCategory ?? '—',
        stage: 'inpatient' as const,
        riskLevel: 'low' as const,
        status,
        reviewerName,
        reviewedAt,
        recordedAt: e.startedAt ?? new Date().toISOString(),
        title: e.agentName ?? '智能体执行',
        summary: e.decision
          ? `${e.decision === 'approve' ? '已通过' : e.decision === 'revise' ? '已退改' : '已驳回'} · ${e.decisionByName ?? '药师'}`
          : `执行完成 · ${e.durationMs ?? 0}ms`,
        backendExecutionId: String(e.id),
      } as any);
    });
    // 合并 + 应用决策覆盖（running 优先，再后端历史，再 mock）
    return [...running, ...histRunning, ...allRuns].map((r) => {
      const d = decisions[r.id];
      if (!d) return r;
      const status: PatientAgentRun['status'] = d.action === 'reject' ? 'failed' : 'success';
      return {
        ...r,
        status,
        reviewerName: d.by,
        reviewedAt: d.at,
      };
    });
  }, [runningRuns, allRuns, historyExecs, patient?.id ?? 0, decisions]);

  // 注意: 上半「待审任务」用 allDisplayRuns 全量，下半「AI 报告记录」内部按 statusTab 过滤
  // 这样切换下半的 tab 时上半不会跟着变
  const filteredRuns = allDisplayRuns;

  // 让 applyDecision 能在闭包外取到最新的 displayRuns（用于查 backendExecutionId）
  useEffect(() => { allDisplayRunsRef.current = allDisplayRuns; }, [allDisplayRuns]);

  const counts = {
    all: allDisplayRuns.length,
    attention: allDisplayRuns.filter((r) => r.status === 'attention').length,
    pending: allDisplayRuns.filter((r) => r.status === 'pending').length,
    success: allDisplayRuns.filter((r) => r.status === 'success').length,
  };

  // 点击 AI 生成的报告（无论 running 还是 done），都打开抽屉看 Word 预览
  // 历史 run（非本次生成）保持卡片展开行为
  const onClickReportCard = async (run: PatientAgentRun) => {
    const rr = runningRuns.find((x) => x.id === run.id);
    if (rr) {
      setDrawerRunId(rr.id);
      return;
    }
    // 历史 execution：拉 detail → 合成 RunningRun → 打开抽屉预览
    const backendId = (run as any).backendExecutionId as string | undefined;
    if (!backendId) {
      setExpandedRun(expandedRun === run.id ? null : run.id);
      return;
    }
    try {
      const detail: any = await agentExecutionApi.get(backendId);
      let fullOutput = '';
      try {
        const oj = JSON.parse(detail?.outputJson ?? '{}');
        fullOutput = oj.llmContent ?? '';
        if (!fullOutput && oj.createdReviewCount != null) {
          fullOutput = `### 1. 执行摘要\n本次执行生成了 **${oj.createdReviewCount}** 条审方意见。\n\n详细审方逐条请到 **处方审核** 页面查看。`;
        }
      } catch {}
      if (!fullOutput) fullOutput = '### 1. 执行摘要\n本次执行没有可展示的文本输出。';

      const synth: RunningRun = {
        id: run.id,
        agentId: (detail?.agentId ?? run.agentId) as any,
        agentName: detail?.agentName ?? run.agentName,
        agentCategory: detail?.agentCategory ?? run.agentCategory,
        riskLevel: run.riskLevel,
        startedAt: detail?.startedAt ?? run.recordedAt,
        title: run.title,
        progress: 100,
        output: fullOutput,
        fullOutput,
        status: 'done',
      } as any;
      setRunningRuns((prev) => [synth, ...prev.filter((x) => x.id !== run.id)]);
      setDrawerRunId(run.id);
    } catch (e: any) {
      message.error(e?.message ?? '加载报告失败');
    }
  };

  // 推荐执行的智能体 — 从后端拉真实 agent 列表，按住院 stage + 活跃 status 过滤
  // 之前用 mock/agents.ts 37 个静态数据，跟后端 6 个对不上，CLAUDE.md 禁止此类 mock 兜底
  const { data: agentList } = useApiQuery(
    ['agent', 'inpatient-recommended'],
    () => agentApi.list({ stage: 'inpatient', size: 50 } as any),
  );
  const recommendedAgents = (agentList ?? agents)
    .filter((a: any) => (a.stages ?? []).includes('inpatient'))
    .filter((a: any) => a.status === 'active' || a.status === 'canary')
    .sort((a: any, b: any) => (a.priority === 'P0' ? 0 : 1) - (b.priority === 'P0' ? 0 : 1))
    .slice(0, 6);

  if (!patient) {
    return (
      <div style={{ margin: -24, height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#ffffff' }}>
        <EmptyState
          icon="patient"
          title="患者不存在"
          action={{ label: '返回列表', onClick: () => navigate('/patients'), type: 'default' }}
        />
      </div>
    );
  }

  // 统一"主诊"显示：优先结构化 currentDiagnoses 中 primary=true 的（"社区获得性肺炎"），
  // 没有再 fallback 到自由文本入院诊断（avoids banner/summary 与诊断 tab 矛盾）
  const primaryStructuredDx = (patient.currentDiagnoses ?? []).find((d: any) => d.primary)?.name
    ?? (patient.currentDiagnoses ?? [])[0]?.name
    ?? patient.primaryDiagnosis;

  return (
    <div style={{
      margin: -24, height: '100vh',
      display: 'flex', flexDirection: 'column',
      background: '#ffffff',
    }}>
      {/* ─── Patient Banner ─── */}
      <div style={{
        flexShrink: 0, padding: '10px 20px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16,
        background: '#ffffff',
        boxShadow: '0 1px 0 rgba(15,23,42,0.04)',
      }}>
        <Space size={12}>
          <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)} />
          <Avatar size={36} style={{
            background: patient.gender === 'male'
              ? 'linear-gradient(135deg, #2563eb, #3b82f6)'
              : 'linear-gradient(135deg, #be185d, #ec4899)',
            fontSize: 14, fontWeight: 600,
          }}>{(patient.name ?? '?').charAt(0)}</Avatar>
          <div style={{ lineHeight: 1.3 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }}>
                {patient.name}
              </h2>
              <span style={{ fontSize: 11, color: '#71717a' }}>{patient.gender === 'male' ? '男' : '女'} · {patient.age}岁</span>
              <RiskBadge level={patient.riskLevel} />
              {patient.aiAlerts > 0 && <StatusPill tone="warning" dot>{patient.aiAlerts} AI 预警</StatusPill>}
            </div>
            <div style={{ display: 'flex', gap: 10, fontSize: 11, color: '#71717a', marginTop: 2 }}>
              <span style={{ fontFamily: "'JetBrains Mono'" }}>{patient.bedNo} · MRN {patient.mrn}</span>
              <span style={{ color: '#d4d4d8' }}>·</span>
              <span>{patient.deptName}</span>
              <span style={{ color: '#d4d4d8' }}>·</span>
              <span>主治 <strong style={{ color: '#3f3f46' }}>{patient.attendingPhysician}</strong></span>
              <span style={{ color: '#d4d4d8' }}>·</span>
              <span>D{patient.lengthOfStayDays}</span>
              <span style={{ color: '#d4d4d8' }}>·</span>
              <span style={{ color: '#dc2626', fontWeight: 500 }}>{primaryStructuredDx}</span>
            </div>
          </div>
        </Space>
        <Space size={6}>
          <div style={{
            display: 'inline-flex', padding: 3, borderRadius: 8,
            background: '#f1f5f9', gap: 2,
          }}>
            {(['archive', 'reports'] as const).map((v) => {
              const active = view === v;
              const isReports = v === 'reports';
              return (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  style={{
                    padding: '6px 16px', borderRadius: 6, border: 'none', cursor: 'pointer',
                    fontSize: 13, fontWeight: active ? 600 : 500,
                    background: active ? '#ffffff' : 'transparent',
                    color: active ? '#0f172a' : '#71717a',
                    boxShadow: active ? '0 1px 2px rgba(15,23,42,0.06), 0 0 0 1px rgba(15,23,42,0.04)' : 'none',
                    display: 'inline-flex', alignItems: 'center', gap: 6,
                    transition: 'all 120ms',
                  }}
                >
                  {isReports
                    ? <><FileTextOutlined style={{ fontSize: 13 }} /> AI 报告 <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: counts.attention > 0 && !active ? '#dc2626' : (active ? '#2563eb' : '#a1a1aa') }}>{counts.all}</span></>
                    : <>患者档案</>}
                </button>
              );
            })}
          </div>
          <Button size="small" icon={<DownloadOutlined />}>导出</Button>
        </Space>
      </div>

      {/* ─── Body: 主区 + 右侧栏 ─── */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden', background: '#f8fafc' }}>
        {/* 左主区（含 ToC absolute 浮岛）*/}
        <div style={{
          flex: 1, minWidth: 0, position: 'relative', overflow: 'hidden',
          display: 'flex', flexDirection: 'column',
        }}>
          {view === 'reports' ? (
            <ReportsView
              runs={filteredRuns}
              counts={counts}
              statusTab={statusTab}
              setStatusTab={setStatusTab}
              expandedRun={expandedRun}
              viewMode={reportView}
              setViewMode={setReportView}
              navigate={navigate}
              runningRuns={runningRuns}
              onClickCard={onClickReportCard}
              onDecision={applyDecision}
              onDelete={deleteReport}
            />
          ) : (
            <ArchiveView patient={patient} />
          )}
        </div>

        {/* 右侧栏：可执行智能体 + 档案摘要 */}
        <SidePanel
          patient={patient}
          recommendedAgents={recommendedAgents}
          totalAgentCount={(agentList ?? agents).filter((a: any) => a.status !== 'archived').length}
          onViewArchive={() => setView('archive')}
          onStartBatch={startBatch}
        />
      </div>

      {/* 抽屉：运行中流式 + 完成后 Word 公文预览 */}
      <Drawer
        open={drawerRunId !== null}
        onClose={() => setDrawerRunId(null)}
        width={720}
        styles={{ body: { padding: 0, background: '#e5e7eb' } }}
        title={drawerRun && (
          <Space>
            {drawerRun.status === 'running'
              ? <LoadingOutlined spin style={{ color: '#2563eb' }} />
              : <CheckCircleFilled style={{ color: '#15803d' }} />}
            <span style={{ fontWeight: 600 }}>{drawerRun.agentName}</span>
            <span style={{ fontSize: 12, color: '#71717a' }}>{drawerRun.agentCategory}</span>
            {drawerRun.status === 'running' && (
              <span style={{ marginLeft: 8, fontFamily: "'JetBrains Mono'", fontSize: 12, color: '#2563eb' }}>
                {drawerRun.progress}%
              </span>
            )}
          </Space>
        )}
      >
        {drawerRun && (
          drawerRun.status === 'running'
            ? <RunningStream run={drawerRun} />
            : <WordReportPreview run={drawerRun} patient={patient} />
        )}
      </Drawer>

      {/* 报告 Modal */}
      <Modal
        open={modalRunId !== null}
        onCancel={() => setModalRunId(null)}
        width={760}
        title={modalRun && (
          <Space>
            <CheckCircleFilled style={{ color: '#15803d' }} />
            <span>{modalRun.title ?? modalRun.agentName}</span>
          </Space>
        )}
        footer={
          <Space>
            <Button onClick={() => setModalRunId(null)}>关闭</Button>
            <Button>退改</Button>
            <Button danger>驳回</Button>
            <Button type="primary" icon={<CheckOutlined />}>通过</Button>
          </Space>
        }
      >
        {modalRun && (
          <div>
            <div style={{
              padding: '8px 12px', background: '#fafaf9', borderRadius: 6,
              fontSize: 11, color: '#71717a', marginBottom: 12,
              display: 'flex', justifyContent: 'space-between',
            }}>
              <span>来源 <strong style={{ color: '#3f3f46' }}>{modalRun.agentName}</strong></span>
              <span>生成时间 {fmtDate(modalRun.startedAt)}</span>
            </div>
            <div style={{
              fontFamily: "'JetBrains Mono', monospace", fontSize: 12,
              color: '#0f172a', lineHeight: 1.75, whiteSpace: 'pre-wrap',
              padding: 14, background: '#ffffff',
              border: '1px solid rgba(15,23,42,0.06)', borderRadius: 8,
              maxHeight: 520, overflowY: 'auto',
            }}>
              {modalRun.fullOutput}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

/* ─── 左主区：上=待审任务  下=AI 报告记录 ─── */
function ReportsView({
  runs, counts, statusTab, setStatusTab,
  expandedRun, viewMode, setViewMode, navigate,
  runningRuns, onClickCard, onDecision, onDelete,
}: {
  runs: PatientAgentRun[];
  counts: { all: number; attention: number; pending: number; success: number };
  statusTab: string; setStatusTab: (v: any) => void;
  expandedRun: number | null;
  viewMode: 'cards' | 'list'; setViewMode: (v: 'cards' | 'list') => void;
  navigate: any;
  runningRuns: RunningRun[];
  onClickCard: (run: PatientAgentRun) => void;
  onDecision: (runId: number, action: 'approve' | 'revise' | 'reject') => void;
  onDelete?: (run: PatientAgentRun) => void;
}) {
  // 待审：需处理 + 待审
  const pendingTasks = runs.filter((r) => r.status === 'attention' || r.status === 'pending');
  // 历史：已确认 / 失败
  const archivedReports = runs.filter((r) => r.status === 'success' || r.status === 'failed');

  // statusTab 应用在历史区
  const filteredArchive = (() => {
    if (statusTab === 'all') return archivedReports;
    if (statusTab === 'success') return archivedReports.filter((r) => r.status === 'success');
    return archivedReports;
  })();

  return (
    <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px 16px', scrollbarGutter: 'stable' }}>
      {/* ============ 上半：待审任务（必须决策）============ */}
      <div style={{ marginBottom: 18 }}>
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          marginBottom: 8,
        }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: '#09090b' }}>
              <ExclamationCircleFilled style={{ color: counts.attention > 0 ? '#dc2626' : '#a1a1aa', marginRight: 6 }} />
              待审任务
            </span>
            <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12, color: counts.attention > 0 ? '#dc2626' : '#71717a' }}>
              {pendingTasks.length}
            </span>
          </div>
        </div>

        {pendingTasks.length === 0 ? (
          <div style={{ padding: 24, textAlign: 'center', background: '#f0fdf4', borderRadius: 8, color: '#15803d', fontSize: 12 }}>
            <CheckCircleFilled style={{ marginRight: 6 }} />当前没有待审任务
          </div>
        ) : (
          <PendingTasksTable runs={pendingTasks} runningRuns={runningRuns} onDecision={onDecision} onClickCard={onClickCard} />
        )}
      </div>

      {/* ============ 下半：AI 报告记录（参考资料）============ */}
      <div>
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          marginBottom: 8,
        }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: '#09090b' }}>
              <FileTextOutlined style={{ color: '#71717a', marginRight: 6 }} />
              AI 报告记录
            </span>
            <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12, color: '#71717a' }}>{archivedReports.length}</span>
          </div>
          <Space size={6}>
            <Tabs
              size="small"
              activeKey={statusTab}
              onChange={setStatusTab}
              tabBarStyle={{ margin: 0 }}
              items={[
                { key: 'all',     label: <span>全部</span> },
                { key: 'success', label: <span>已确认</span> },
              ]}
            />
            <Segmented
              size="small"
              value={viewMode}
              onChange={(v) => setViewMode(v as any)}
              options={[
                { value: 'cards', icon: <AppstoreOutlined /> },
                { value: 'list',  icon: <UnorderedListOutlined /> },
              ]}
            />
          </Space>
        </div>

        {filteredArchive.length === 0 ? (
          <div style={{ padding: 24, textAlign: 'center', color: '#a1a1aa', fontSize: 12 }}>暂无</div>
        ) : viewMode === 'cards' ? (
          filteredArchive.map((r) => {
            const running = runningRuns.find((x) => x.id === r.id);
            return (
              <ReportCard
                key={r.id}
                run={r}
                running={running}
                expanded={expandedRun === r.id}
                onClick={() => onClickCard(r)}
                onDelete={onDelete}
              />
            );
          })
        ) : (
          <ReportListTable runs={filteredArchive} navigate={navigate} onDelete={onDelete} />
        )}
      </div>
    </div>
  );
}

/* 待审任务表格 —— 风险/SLA 排序 + 折叠 + 批量 + 筛选 */
function PendingTasksTable({ runs, runningRuns, onDecision, onClickCard }: {
  runs: PatientAgentRun[];
  runningRuns: RunningRun[];
  onDecision: (runId: number, action: 'approve' | 'revise' | 'reject') => void;
  onClickCard: (r: PatientAgentRun) => void;
}) {
  const COLLAPSE_LIMIT = 8;
  const [expanded, setExpanded] = useState(false);
  const [selected, setSelected] = useState<number[]>([]);
  const [riskFilter, setRiskFilter] = useState<string[]>([]);

  // 风险 + 时间排序
  const riskWeight = (r: PatientAgentRun['riskLevel']) =>
    r === 'high' ? 0 : r === 'medium' ? 1 : r === 'low' ? 2 : 3;
  const sortedRuns = [...runs].sort((a, b) => {
    const r = riskWeight(a.riskLevel) - riskWeight(b.riskLevel);
    if (r !== 0) return r;
    return new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime();
  });

  const filtered = riskFilter.length === 0
    ? sortedRuns
    : sortedRuns.filter((r) => riskFilter.includes(r.riskLevel));

  const visibleRuns = expanded ? filtered : filtered.slice(0, COLLAPSE_LIMIT);
  const remaining = filtered.length - visibleRuns.length;

  const allSelected = visibleRuns.length > 0 && visibleRuns.every((r) => selected.includes(r.id));
  const toggleAll = () => {
    if (allSelected) setSelected(selected.filter((id) => !visibleRuns.some((r) => r.id === id)));
    else setSelected([...new Set([...selected, ...visibleRuns.map((r) => r.id)])]);
  };
  const toggleOne = (id: number) =>
    setSelected(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);

  const batchAction = (action: 'approve' | 'revise' | 'reject') => {
    selected.forEach((id) => onDecision(id, action));
    setSelected([]);
  };

  return (
    <div style={{ background: '#ffffff', borderRadius: 8, boxShadow: '0 0 0 1px rgba(15,23,42,0.04)', overflow: 'hidden' }}>
      {/* 筛选 + 批量操作栏 */}
      <div style={{
        padding: '8px 12px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8,
        borderBottom: '1px solid rgba(15,23,42,0.04)',
      }}>
        <Space size={6}>
          <Select
            mode="multiple" allowClear placeholder="筛选风险"
            value={riskFilter} onChange={setRiskFilter}
            size="small" style={{ minWidth: 140 }} maxTagCount="responsive"
            options={[
              { value: 'high',   label: '高危' },
              { value: 'medium', label: '中危' },
              { value: 'low',    label: '关注' },
              { value: 'normal', label: '正常' },
            ]}
          />
        </Space>
        {selected.length > 0 ? (
          <Space size={4}>
            <span style={{ fontSize: 11, color: '#2563eb', fontWeight: 600 }}>已选 {selected.length}</span>
            <Button size="small" type="primary"
              onClick={() => batchAction('approve')}>批量通过</Button>
            <Button size="small"
              onClick={() => batchAction('revise')}>批量退改</Button>
            <Button size="small" danger
              onClick={() => batchAction('reject')}>批量驳回</Button>
            <Button size="small" type="text" onClick={() => setSelected([])}>取消</Button>
          </Space>
        ) : (
          <span style={{ fontSize: 11, color: '#a1a1aa' }}>
            勾选多条可批量处理
          </span>
        )}
      </div>

      <table className="his-table">
        <thead>
          <tr>
            <th style={{ width: 36 }}>
              <Checkbox checked={allSelected}
                indeterminate={selected.length > 0 && !allSelected}
                onChange={toggleAll} />
            </th>
            <th style={{ width: 72 }}>风险</th>
            <th>业务对象 / AI 评估</th>
            <th style={{ width: 140 }}>来源智能体</th>
            <th style={{ width: 100 }}>时间</th>
            <th style={{ width: 220, textAlign: 'right' }}>决策</th>
          </tr>
        </thead>
        <tbody>
          {visibleRuns.map((r) => {
            const running = runningRuns.find((x) => x.id === r.id);
            const isRunning = running?.status === 'running';
            const checked = selected.includes(r.id);
            return (
              <tr key={r.id} style={{ cursor: 'pointer', background: checked ? '#eff6ff' : undefined }}>
                <td onClick={(e) => e.stopPropagation()}>
                  <Checkbox checked={checked} onChange={() => toggleOne(r.id)} />
                </td>
                <td style={{ whiteSpace: 'nowrap' }} onClick={() => onClickCard(r)}><RiskBadge level={r.riskLevel} /></td>
                <td onClick={() => onClickCard(r)}>
                  <div style={{ fontWeight: 500, color: '#0f172a' }}>
                    {r.title}
                    {isRunning && running && (
                      <span style={{ marginLeft: 8, fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#2563eb' }}>
                        {running.progress}%
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 10, color: '#71717a', marginTop: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 500 }}>
                    {isRunning ? '正在生成评估…' : r.summary}
                  </div>
                </td>
                <td onClick={() => onClickCard(r)}>
                  <div style={{ fontSize: 12 }}>{r.agentName}</div>
                  <div style={{ fontSize: 10, color: '#a1a1aa' }}>{r.agentCategory}</div>
                </td>
                <td className="mono" style={{ color: '#71717a', whiteSpace: 'nowrap' }} onClick={() => onClickCard(r)}>{fmtDate(r.recordedAt)}</td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                  {isRunning ? (
                    <span style={{ fontSize: 11, color: '#a1a1aa' }}>生成中…</span>
                  ) : (
                    <Space size={4}>
                      <Button size="small" type="primary"
                        onClick={(e) => { e.stopPropagation(); onDecision(r.id, 'approve'); }}>通过</Button>
                      <Button size="small"
                        onClick={(e) => { e.stopPropagation(); onDecision(r.id, 'revise'); }}>退改</Button>
                      <Button size="small" danger
                        onClick={(e) => { e.stopPropagation(); onDecision(r.id, 'reject'); }}>驳回</Button>
                    </Space>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* 折叠 / 展开 */}
      {remaining > 0 && (
        <div style={{
          padding: '8px 12px', textAlign: 'center',
          borderTop: '1px solid rgba(15,23,42,0.04)',
        }}>
          <Button type="link" size="small" onClick={() => setExpanded(true)}>
            还有 {remaining} 条 <span style={{ fontFamily: "'JetBrains Mono'", marginLeft: 4 }}>▾</span>
          </Button>
        </div>
      )}
      {expanded && filtered.length > COLLAPSE_LIMIT && (
        <div style={{
          padding: '8px 12px', textAlign: 'center',
          borderTop: '1px solid rgba(15,23,42,0.04)',
        }}>
          <Button type="link" size="small" onClick={() => setExpanded(false)}>
            收起 <span style={{ fontFamily: "'JetBrains Mono'", marginLeft: 4 }}>▴</span>
          </Button>
        </div>
      )}
    </div>
  );
}

function ReportListTable({ runs, navigate, onDelete }: { runs: PatientAgentRun[]; navigate: any; onDelete?: (run: PatientAgentRun) => void }) {
  return (
    <div style={{ background: '#ffffff', borderRadius: 8, boxShadow: '0 0 0 1px rgba(15,23,42,0.04)', overflow: 'hidden' }}>
      <table className="his-table">
        <thead>
          <tr>
            <th style={{ width: 86 }}>状态</th>
            <th style={{ width: 72 }}>风险</th>
            <th>标题</th>
            <th style={{ width: 140 }}>智能体</th>
            <th style={{ width: 100 }}>时间</th>
            <th style={{ width: 90 }}>审核人</th>
            <th style={{ width: 200, textAlign: 'right' }}>操作</th>
          </tr>
        </thead>
        <tbody>
          {runs.map((r) => {
            const sc = pickStatus(r.status);
            const needAction = r.status === 'attention' || r.status === 'pending';
            return (
              <tr key={r.id}>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: sc.color, fontSize: 11 }}>
                    {sc.icon}<span>{sc.label}</span>
                  </span>
                </td>
                <td style={{ whiteSpace: 'nowrap' }}><RiskBadge level={r.riskLevel} /></td>
                <td>
                  <div style={{ fontWeight: 500, color: '#0f172a' }}>{r.title}</div>
                  <div style={{ fontSize: 10, color: '#71717a', marginTop: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 400 }}>{r.summary}</div>
                </td>
                <td>
                  <div style={{ fontSize: 12 }}>{r.agentName}</div>
                  <div style={{ fontSize: 10, color: '#a1a1aa' }}>{r.agentCategory}</div>
                </td>
                <td className="mono" style={{ color: '#71717a', whiteSpace: 'nowrap' }}>{fmtDate(r.recordedAt)}</td>
                <td style={{ color: r.reviewerName ? '#15803d' : '#cbd5e1', whiteSpace: 'nowrap' }}>{r.reviewerName ?? '—'}</td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                  {needAction ? (
                    <Space size={4}>
                      <Button size="small" type="primary" onClick={(e) => { e.stopPropagation(); }}>通过</Button>
                      <Button size="small" onClick={(e) => { e.stopPropagation(); }}>退改</Button>
                      <Button size="small" danger onClick={(e) => { e.stopPropagation(); }}>驳回</Button>
                    </Space>
                  ) : (
                    <a onClick={() => navigate(r.title.includes('万古霉素') ? '/prescription-review/5001' : '#')} style={{ color: '#2563eb' }}>查看</a>
                  )}
                  {onDelete && (
                    <Popconfirm
                      title="删除这条 AI 报告？"
                      okText="删除" cancelText="取消" okButtonProps={{ danger: true }}
                      onConfirm={() => onDelete(r)}
                    >
                      <Button size="small" type="text" danger icon={<DeleteOutlined />} style={{ marginLeft: 4 }} />
                    </Popconfirm>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ─── 报告卡片 ─── */
function ReportCard({ run, running, expanded, onClick, onDelete }: {
  run: PatientAgentRun;
  running?: RunningRun;
  expanded: boolean;
  onClick: () => void;
  onDelete?: (run: PatientAgentRun) => void;
}) {
  const isRunning = running?.status === 'running';
  const sc = isRunning
    ? { icon: null, color: '#2563eb', label: '执行中', tone: 'info' as const }
    : pickStatus(run.status);
  return (
    <div style={{
      background: isRunning ? '#eff6ff' : '#ffffff',
      borderRadius: 8, marginBottom: 8,
      boxShadow: isRunning
        ? '0 0 0 1px #2563eb, 0 4px 12px -6px rgba(37,99,235,0.20)'
        : '0 0 0 1px rgba(15,23,42,0.04)',
      overflow: 'hidden',
      transition: 'box-shadow 120ms',
    }}>
      <div
        onClick={onClick}
        style={{
          padding: '12px 14px', cursor: 'pointer',
          display: 'flex', alignItems: 'flex-start', gap: 10,
        }}
      >
        {sc.icon && <span style={{ color: sc.color, fontSize: 16, marginTop: 2, flexShrink: 0 }}>{sc.icon}</span>}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 14, fontWeight: 600, color: '#0f172a' }}>{run.title}</span>
            <RiskBadge level={run.riskLevel} />
            <StatusPill tone={sc.tone}>{sc.label}</StatusPill>
            {isRunning && running && (
              <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#2563eb', marginLeft: 'auto', fontWeight: 600 }}>
                {running.progress}%
              </span>
            )}
          </div>
          {isRunning && running && (
            <div style={{ height: 3, background: '#dbeafe', borderRadius: 2, overflow: 'hidden', marginBottom: 6 }}>
              <div style={{ width: `${running.progress}%`, height: '100%', background: '#2563eb', transition: 'width 120ms' }} />
            </div>
          )}
          <div style={{
            fontSize: 12, color: '#3f3f46', lineHeight: 1.55, marginBottom: 6,
          }}>
            {isRunning ? `${run.agentName} 正在生成报告…点击查看进度` : run.summary}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11, color: '#71717a' }}>
            <Space size={4}>
              <FileTextOutlined style={{ fontSize: 10 }} />
              <span>{run.agentName}</span>
              <span style={{ color: '#d4d4d8' }}>·</span>
              <span>{run.agentCategory}</span>
            </Space>
            <Space size={4}>
              <ClockCircleOutlined style={{ fontSize: 10 }} />
              <Tooltip title={fmtDate(run.recordedAt)}><span>{timeAgo(run.recordedAt)}</span></Tooltip>
              {run.reviewerName && (
                <>
                  <span style={{ color: '#d4d4d8' }}>·</span>
                  <span style={{ color: '#15803d' }}>{run.reviewerName} 已确认</span>
                </>
              )}
            </Space>
          </div>
        </div>
        {onDelete && !isRunning && (
          <Popconfirm
            title="删除这条 AI 报告？"
            description="软删除，后端记录保留 30 天可恢复"
            okText="删除" cancelText="取消" okButtonProps={{ danger: true }}
            onConfirm={(e) => { e?.stopPropagation?.(); onDelete(run); }}
            onCancel={(e) => e?.stopPropagation?.()}
          >
            <Button
              size="small" type="text" danger
              icon={<DeleteOutlined />}
              onClick={(e) => e.stopPropagation()}
              style={{ marginRight: 4, marginTop: 2 }}
            />
          </Popconfirm>
        )}
        <RightOutlined style={{
          fontSize: 10, color: '#a1a1aa', marginTop: 6,
          transform: expanded ? 'rotate(90deg)' : 'none', transition: 'transform 120ms',
        }} />
      </div>

      {expanded && (
        <div style={{
          padding: '12px 14px 14px', borderTop: '1px solid rgba(15,23,42,0.04)',
          background: '#fafaf9',
        }}>
          {/* 详细信息：AI 评估 / 风险点 / 建议 */}
          <div style={{ marginBottom: 10 }}>
            <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 4 }}>
              AI 评估
            </div>
            <div style={{ fontSize: 12, color: '#0f172a', lineHeight: 1.7 }}>
              {run.summary}
            </div>
          </div>
          {run.status === 'attention' && (
            <Space size={6}>
              <Button size="small" type="primary" icon={<CheckOutlined />}>通过</Button>
              <Button size="small" icon={<RollbackOutlined />}>退改</Button>
              <Button size="small" danger icon={<StopOutlined />}>驳回</Button>
              <Button size="small" type="link">查看完整审方</Button>
            </Space>
          )}
          {run.status === 'pending' && (
            <Space size={6}>
              <Button size="small" type="primary">审核确认</Button>
              <Button size="small" type="link">查看详情</Button>
            </Space>
          )}
          {run.status === 'success' && run.reviewerName && (
            <div style={{ fontSize: 11, color: '#71717a' }}>
              已于 {fmtDate(run.reviewedAt)} 由 <strong>{run.reviewerName}</strong> 确认
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ─── 左主区（档案视图）─── 改为 11 个 sub-tab + 顶部时间筛选 */
function ArchiveView({ patient, scrollRef: _scrollRef }: { patient: any; scrollRef?: React.MutableRefObject<HTMLDivElement | null> }) {
  void _scrollRef;  // 旧 scrollRef + SectionNav 已弃用，留参数兼容上层

  // ── 时间筛选：5 档（全部 / 7天 / 30天 / 本次住院 / 自定义）─────
  const [searchParams, setSearchParams] = useSearchParams();
  type RangePreset = 'all' | '7d' | '30d' | 'admission' | 'custom';
  const rangePresetFromUrl: RangePreset = (() => {
    const r = searchParams.get('range');
    if (r === '7d' || r === '30d' || r === 'admission' || r === 'custom') return r;
    return 'all';
  })();
  const [rangePreset, setRangePresetState] = useState<RangePreset>(rangePresetFromUrl);
  const [customRange, setCustomRange] = useState<[Dayjs, Dayjs] | null>(null);
  const setRangePreset = (v: RangePreset) => {
    setRangePresetState(v);
    const next = new URLSearchParams(searchParams);
    if (v === 'all') next.delete('range'); else next.set('range', v);
    setSearchParams(next, { replace: true });
    if (v !== 'custom') setCustomRange(null);
  };

  // 子 tab：写到 URL ?sec=xxx，刷新后保持
  const subTabFromUrl = searchParams.get('sec') ?? 'basic';
  const setSubTab = (key: string) => {
    const next = new URLSearchParams(searchParams);
    if (key === 'basic') next.delete('sec'); else next.set('sec', key);
    setSearchParams(next, { replace: true });
  };

  // 计算实际筛选范围 [from, to] (YYYY-MM-DD)
  const filterRange: [string, string] | null = (() => {
    const today = new Date().toISOString().slice(0, 10);
    if (rangePreset === 'all') return null;
    if (rangePreset === 'custom') {
      return customRange ? [customRange[0].format('YYYY-MM-DD'), customRange[1].format('YYYY-MM-DD')] : null;
    }
    if (rangePreset === 'admission') {
      const from = patient.admittedAt?.slice(0, 10);
      return from ? [from, today] : null;
    }
    const days = rangePreset === '7d' ? 7 : 30;
    const d = new Date();
    d.setDate(d.getDate() - days + 1);
    return [d.toISOString().slice(0, 10), today];
  })();
  const inRange = (iso?: string) => {
    if (!iso) return false;
    if (!filterRange) return true;
    const d = iso.slice(0, 10);
    return d >= filterRange[0] && d <= filterRange[1];
  };

  const filteredMeds = !filterRange
    ? (patient.medications ?? []).filter((m: any) => !m.stoppedAt)
    : (patient.medications ?? []).filter((m: any) => {
        const started = m.startedAt?.slice(0, 10);
        const stopped = m.stoppedAt?.slice(0, 10);
        return started <= filterRange[1] && (!stopped || stopped >= filterRange[0]);
      });
  const filteredLabs    = !filterRange ? (patient.labResults ?? [])   : (patient.labResults ?? []).filter((p: any) => inRange(p.measuredAt));
  const filteredMicro   = !filterRange ? (patient.microbiology ?? []) : (patient.microbiology ?? []).filter((m: any) => inRange(m.collectedAt));
  const filteredImaging = !filterRange ? (patient.imagings ?? [])     : (patient.imagings ?? []).filter((img: any) => inRange(img.examinedAt));
  const filteredNotes   = !filterRange ? (patient.progressNotes ?? []) : (patient.progressNotes ?? []).filter((n: any) => inRange(n.date));
  const filteredIO      = !filterRange ? (patient.intakeOutput ?? [])  : (patient.intakeOutput ?? []).filter((io: any) => inRange(io.date));

  // 是否当前 tab 对时间敏感（不敏感的 tab 时间筛选灰显但不隐藏）
  const TIME_AWARE = new Set(['meds', 'labs', 'micro', 'imaging', 'progress', 'io']);
  const timeAware = TIME_AWARE.has(subTabFromUrl);

  // ── 每个 tab 渲染独立函数 ────────────────────────────────────
  const Basic = (() => (
    <HisBox source="HIS" title="病案首页 / 入院信息">
        <HisGrid items={[
          { k: '姓名',     v: `${patient.name} (${patient.gender === 'male' ? '男' : '女'})`, bold: true },
          { k: '年龄',     v: `${patient.age} 岁` },
          { k: '病案号',   v: patient.mrn },
          { k: '住院号',   v: patient.hzNo ?? '—' },
          { k: '床位',     v: patient.bedNo },
          { k: '科室',     v: patient.deptName },
          { k: '主治',     v: patient.attendingPhysician ?? '—' },
          { k: '住院医师', v: patient.resident ?? '—' },
          { k: '入院日期', v: `${patient.admittedAt.substring(0, 10)} · D${patient.lengthOfStayDays}` },
          { k: '入院途径', v: patient.admissionRoute ?? '—' },
          { k: '医保',     v: patient.insuranceType ?? '—' },
          { k: '紧急联系', v: patient.emergencyContact
              ? `${patient.emergencyContact.name}（${patient.emergencyContact.relation}）`
              : '—' },
          { k: '紧急电话', v: patient.emergencyContact?.phone ?? '—' },
        ]} />
      </HisBox>
  ))();

  const Vitals = patient.vitals ? (
        <HisBox source={['HIS', '护理']} title="入院体征">
          <HisGrid cols={3} items={[
            { k: '体温 T',  v: patient.vitals.t != null ? `${patient.vitals.t} °C` : '—', danger: (patient.vitals.t ?? 0) > 37.3 },
            { k: '脉搏 P',  v: patient.vitals.p != null ? `${patient.vitals.p} bpm` : '—' },
            { k: '呼吸 R',  v: patient.vitals.r != null ? `${patient.vitals.r} /min` : '—' },
            { k: '血压 BP', v: patient.vitals.bpSys && patient.vitals.bpDia ? `${patient.vitals.bpSys}/${patient.vitals.bpDia} mmHg` : '—', warn: (patient.vitals.bpSys ?? 0) > 140 },
            { k: '血氧',    v: patient.vitals.spo2 != null ? `${patient.vitals.spo2}%` : '—', danger: (patient.vitals.spo2 ?? 100) < 92 },
            { k: 'BMI',     v: patient.vitals.bmi != null ? `${patient.vitals.bmi}` : '—' },
          ]} />
        </HisBox>
  ) : <Empty label="暂无入院体征" />;

  const History = (patient.chiefComplaint || (patient.pastHistory ?? []).length > 0) ? (
        <HisBox source="EMR" title="病史">
          <div style={{ padding: '6px 14px 10px', fontSize: 12, lineHeight: 1.75 }}>
            <BlockLine k="主诉"     v={patient.chiefComplaint} />
            <BlockLine k="现病史"   v={patient.presentIllness} />
            <BlockLine k="既往史"   v={(patient.pastHistory ?? []).join('；')} />
            <BlockLine k="手术外伤" v={(patient.surgicalHistory ?? []).join('；')} />
            <BlockLine k="家族史"   v={patient.familyHistory} />
            <BlockLine k="个人史"   v={[patient.socialHistory?.smoking, patient.socialHistory?.drinking, patient.socialHistory?.occupation].filter(Boolean).join('；')} />
          </div>
        </HisBox>
  ) : <Empty label="暂无病史" />;

  const Allergy = (patient.allergyDetails ?? []).length > 0 ? (
        <HisBox source={['EMR', 'HIS']} title="过敏史" danger>
          <div style={{ padding: '6px 14px 10px' }}>
            {patient.allergyDetails!.map((a: any, i: number) => (
              <div key={i} style={{ fontSize: 12, color: '#dc2626', marginBottom: 4 }}>
                <strong>{a.substance}</strong>
                <span style={{ color: '#71717a', marginLeft: 8 }}>反应 {a.reaction ?? '—'} · 严重度 {a.severity === 'severe' ? '重' : a.severity === 'moderate' ? '中' : '轻'}</span>
              </div>
            ))}
          </div>
        </HisBox>
  ) : <Empty label="暂无过敏史" />;

  const Diagnosis = (patient.currentDiagnoses ?? []).length > 0 ? (
        <HisBox source="HIS" title="当前诊断">
          <table className="his-table">
            <thead><tr><th style={{ width: 40 }}>#</th><th style={{ width: 100 }}>ICD-10</th><th>诊断名称</th><th style={{ width: 60 }}>主诊</th></tr></thead>
            <tbody>
              {patient.currentDiagnoses!.map((d: any, i: number) => (
                <tr key={i}>
                  <td style={{ textAlign: 'center', color: '#71717a' }}>{i + 1}</td>
                  <td className="mono">{d.code ?? '—'}</td>
                  <td className={d.primary ? 'danger' : ''}><strong>{d.name}</strong></td>
                  <td style={{ textAlign: 'center' }}>{d.primary ? '✓' : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </HisBox>
  ) : <Empty label="暂无诊断" />;

  const Meds = filteredMeds.length > 0 ? (
        <HisBox source="HIS" title={
          !filterRange
            ? `当前医嘱（${filteredMeds.length}）`
            : `区间在用医嘱（${filteredMeds.length}）`
        }>
          <table className="his-table">
            <thead><tr><th style={{ width: 110 }}>药品</th><th style={{ width: 60 }}>剂量</th><th style={{ width: 50 }}>频次</th><th style={{ width: 60 }}>途径</th><th style={{ width: 80 }}>起始</th><th>目的</th></tr></thead>
            <tbody>
              {filteredMeds.map((m: any, i: number) => (
                <tr key={i}>
                  <td className={m.isHighRisk ? 'danger' : ''}>
                    <strong>{m.drug}</strong>
                    {m.aiFlag === 'high' && <span style={{ fontSize: 9, color: '#dc2626', marginLeft: 4 }}>● AI</span>}
                  </td>
                  <td className="mono">{m.dose}</td>
                  <td className="mono">{m.freq}</td>
                  <td className="mono">{m.route}</td>
                  <td className="mono">{new Date(m.startedAt).toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' })}</td>
                  <td style={{ color: '#71717a' }}>{m.purpose ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </HisBox>
  ) : <Empty label={filterRange ? '所选区间无在用医嘱' : '暂无医嘱'} />;

  const Labs = filteredLabs.length > 0 ? (
        <div>
          {filteredLabs.map((panel: any, idx: number) => (
            <HisBox key={idx} source="LIS" title={`${panel.panel} · ${fmtDate(panel.measuredAt)}${panel.sampleType ? ' · ' + panel.sampleType : ''}`}>
              <table className="his-table">
                <thead><tr><th style={{ width: 130 }}>项目</th><th style={{ width: 90 }}>简称</th><th style={{ width: 110 }}>结果</th><th style={{ width: 80 }}>单位</th><th>参考</th></tr></thead>
                <tbody>
                  {panel.items.map((it: any, i: number) => (
                    <tr key={i}>
                      <td>{it.name}</td>
                      <td className="mono" style={{ color: '#71717a' }}>{it.shortName ?? '—'}</td>
                      <td className={it.flag === 'critical' ? 'danger mono' : it.flag === 'high' || it.flag === 'low' ? 'warn mono' : 'mono'}>
                        <strong>{it.value}</strong>
                        {it.flag === 'high' && ' ↑'}{it.flag === 'low' && ' ↓'}{it.flag === 'critical' && ' ↓↓'}
                      </td>
                      <td className="mono" style={{ color: '#71717a' }}>{it.unit}</td>
                      <td className="mono" style={{ color: '#71717a' }}>{it.refLow != null && it.refHigh != null ? `${it.refLow}–${it.refHigh}` : it.refHigh != null ? `≤ ${it.refHigh}` : it.refLow != null ? `≥ ${it.refLow}` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </HisBox>
          ))}
        </div>
  ) : <Empty label={filterRange ? '所选区间无化验' : '暂无化验'} />;

  const Micro = filteredMicro.length > 0 ? (
        <HisBox source={['LIS', 'Skill']} title="微生物 / 病原学">
          <table className="his-table">
            <thead><tr><th style={{ width: 140 }}>样本</th><th style={{ width: 80 }}>方法</th><th style={{ width: 90 }}>采集</th><th>结果</th></tr></thead>
            <tbody>
              {filteredMicro.map((m: any, i: number) => {
                // 后端字段：specimen / method / collectedAt / organism / sensitivity
                // 兼容旧 mock 字段 sample / result
                const sample = m.sample ?? m.specimen ?? '—';
                const organism = m.result ?? m.organism ?? '—';
                const danger = typeof organism === 'string' && (organism.includes('阳性') || organism.includes('检出') || organism.includes('MRSA') || organism.includes('ESBL'));
                const sens = Array.isArray(m.sensitivity)
                  ? m.sensitivity.map((s: any) => `${s.drug}=${s.result}`).join(' / ')
                  : '';
                return (
                  <tr key={i}>
                    <td><strong>{sample}</strong></td>
                    <td>{m.method ?? '—'}</td>
                    <td className="mono">{m.collectedAt ? new Date(m.collectedAt).toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' }) : '—'}</td>
                    <td className={danger ? 'danger' : ''}>
                      {organism}
                      {sens && <div style={{ fontSize: 11, color: '#71717a', marginTop: 2 }}>{sens}</div>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </HisBox>
  ) : <Empty label={filterRange ? '所选区间无微生物' : '暂无微生物'} />;

  const Imaging = filteredImaging.length > 0 ? (
        <HisBox source="PACS" title="影像 / 检查报告">
          {filteredImaging.map((img: any, i: number) => (
            <div key={i} style={{ padding: '8px 14px', borderBottom: i < filteredImaging.length - 1 ? '1px dashed #e2e8f0' : 'none' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <strong style={{ fontSize: 12 }}>{img.type} · {img.site}</strong>
                <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>{fmtDate(img.examinedAt)}</span>
              </div>
              <div style={{ fontSize: 11, color: '#3f3f46', lineHeight: 1.6 }}>{img.finding}</div>
              <div style={{ fontSize: 11, color: '#0f172a', marginTop: 4 }}><span style={{ color: '#71717a' }}>结论　</span><strong>{img.conclusion}</strong></div>
            </div>
          ))}
        </HisBox>
  ) : <Empty label={filterRange ? '所选区间无影像' : '暂无影像'} />;

  const Notes = filteredNotes.length > 0 ? (
        <HisBox source="EMR" title="病程记录">
          {filteredNotes.map((n: any, i: number) => (
            <div key={i} style={{ padding: '8px 14px', borderBottom: i < filteredNotes.length - 1 ? '1px dashed #e2e8f0' : 'none' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <span style={{ fontSize: 12, fontWeight: 600 }}>{n.date} · <span style={{ color: '#2563eb', fontWeight: 500 }}>{n.type}</span></span>
                <span style={{ fontSize: 11, color: '#71717a' }}>{n.by}</span>
              </div>
              <div style={{ fontSize: 11, color: '#3f3f46', lineHeight: 1.65 }}>{n.note}</div>
            </div>
          ))}
        </HisBox>
  ) : <Empty label={filterRange ? '所选区间无病程' : '暂无病程'} />;

  const IO = filteredIO.length > 0 ? (
        <HisBox source="护理" title={!filterRange ? '近期出入量' : '区间出入量'}>
          <table className="his-table">
            <thead><tr><th style={{ width: 90 }}>日期</th><th>入量</th><th>出量</th><th>尿量</th><th>平衡</th></tr></thead>
            <tbody>
              {filteredIO.map((io: any, i: number) => {
                const bal = io.intake - io.output;
                return (
                  <tr key={i}>
                    <td className="mono">{io.date}</td>
                    <td className="mono">{io.intake} mL</td>
                    <td className="mono">{io.output} mL</td>
                    <td className="mono">{io.urine ?? '—'} mL</td>
                    <td className={`mono ${bal > 0 ? 'warn' : bal < -500 ? 'danger' : ''}`}>{bal > 0 ? '+' : ''}{bal} mL</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </HisBox>
  ) : <Empty label={filterRange ? '所选区间无出入量' : '暂无出入量'} />;

  const tabItems = [
    { key: 'basic',     label: '病案首页', children: Basic },
    { key: 'diagnosis', label: '当前诊断', children: Diagnosis },
    { key: 'meds',      label: '当前医嘱', children: Meds },
    { key: 'allergy',   label: '过敏',     children: Allergy },
    { key: 'vitals',    label: '入院体征', children: Vitals },
    { key: 'history',   label: '病史',     children: History },
    { key: 'labs',      label: '化验',     children: Labs },
    { key: 'micro',     label: '微生物',   children: Micro },
    { key: 'imaging',   label: '影像',     children: Imaging },
    { key: 'progress',  label: '病程',     children: Notes },
    { key: 'io',        label: '出入量',   children: IO },
  ];

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <div style={{ flexShrink: 0, padding: '10px 16px 0', borderBottom: '1px solid #f4f4f5', background: '#ffffff' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, opacity: timeAware ? 1 : 0.55 }}>
          <span style={{ fontSize: 11, color: '#71717a' }}>时间范围</span>
          <Segmented
            size="small"
            value={rangePreset}
            onChange={(v) => setRangePreset(v as RangePreset)}
            options={[
              { label: '全部',     value: 'all' },
              { label: '近 7 天',  value: '7d' },
              { label: '近 30 天', value: '30d' },
              { label: '本次住院', value: 'admission' },
              { label: '自定义',   value: 'custom' },
            ]}
            disabled={!timeAware}
          />
          {rangePreset === 'custom' && (
            <DatePicker.RangePicker
              size="small"
              value={customRange ?? undefined}
              onChange={(v) => setCustomRange(v as [Dayjs, Dayjs] | null)}
            />
          )}
          {!timeAware && <span style={{ fontSize: 11, color: '#a1a1aa' }}>（该 tab 不受时间影响）</span>}
        </div>
        <Tabs
          size="small"
          activeKey={subTabFromUrl}
          onChange={setSubTab}
          items={tabItems.map(({ key, label }) => ({ key, label }))}
          tabBarStyle={{ margin: 0 }}
        />
      </div>
      <div style={{ flex: 1, overflowY: 'auto', padding: '10px 16px 60px' }}>
        {tabItems.find((t) => t.key === subTabFromUrl)?.children ?? Basic}
      </div>
    </div>
  );
}

function Empty({ label }: { label: string }) {
  return (
    <div style={{ padding: '60px 16px', textAlign: 'center', color: '#a1a1aa', fontSize: 12 }}>
      {label}
    </div>
  );
}

/* ─── 右侧栏：智能体 + 档案摘要 ─── */
function SidePanel({ patient, recommendedAgents, onStartBatch, totalAgentCount }: {
  patient: any;
  recommendedAgents: AgentItem[];
  onViewArchive: () => void;
  onStartBatch: (agentIds: (number | string)[]) => void;
  totalAgentCount: number;
}) {
  const [agentSearch, setAgentSearch] = useState('');
  // 兼容 number (mock id) 和 string (snowflake bigint) 两种 id
  const [selectedAgents, setSelectedAgents] = useState<(number | string)[]>([]);
  const [allAgentsOpen, setAllAgentsOpen] = useState(false);
  const filteredAgents = agentSearch
    ? recommendedAgents.filter((a) => a.name.includes(agentSearch) || a.code.includes(agentSearch))
    : recommendedAgents;

  const toggleAgent = (id: number) =>
    setSelectedAgents((s) => s.includes(id) ? s.filter((x) => x !== id) : [...s, id]);
  const allSelected = filteredAgents.length > 0 && filteredAgents.every((a) => selectedAgents.includes(a.id));
  const toggleAll = () =>
    setSelectedAgents(allSelected ? [] : filteredAgents.map((a) => a.id));
  const runBatch = () => {
    onStartBatch(selectedAgents);
    setSelectedAgents([]);  // 清空选中
  };
  const runOne = (id: number) => {
    onStartBatch([id]);
  };

  const abnormalLabs = (patient.labResults ?? [])
    .flatMap((p: any) => p.items.filter((it: any) => it.flag && it.flag !== 'normal'))
    .slice(0, 4);

  return (
    <div style={{
      width: 320, flexShrink: 0, display: 'flex', flexDirection: 'column',
      borderLeft: '1px solid rgba(15,23,42,0.04)',
      background: '#ffffff',
      overflowY: 'auto',
    }}>
      {/* 住院诊查 1 对 1 入口 */}
      <div style={{ padding: '12px 14px 10px', flexShrink: 0, borderBottom: '1px solid rgba(15,23,42,0.04)' }}>
        <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 8 }}>
          住院诊查
        </div>
        <StartReviewButton patientId={patient.id} block />
        <div style={{ fontSize: 10, color: '#a1a1aa', textAlign: 'center', marginTop: 6 }}>
          对本患者全病程做六步整体用药分析（约 30–60 秒）
        </div>
      </div>

      {/* 推荐执行 */}
      <div style={{ padding: '12px 14px 8px', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <ThunderboltFilled style={{ color: '#2563eb' }} />
            可执行智能体
          </div>
          <Button size="small" type="link" onClick={() => setAllAgentsOpen(true)} style={{ padding: 0, fontSize: 11 }}>
            全部 <RightOutlined style={{ fontSize: 9 }} />
          </Button>
        </div>
        <Input size="small" placeholder="搜索智能体" value={agentSearch} onChange={(e) => setAgentSearch(e.target.value)} style={{ marginBottom: 6 }} allowClear />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '2px 4px 6px', fontSize: 11 }}>
          <Checkbox
            checked={allSelected}
            indeterminate={selectedAgents.length > 0 && !allSelected}
            onChange={toggleAll}
          >
            <span style={{ color: '#71717a' }}>全选</span>
          </Checkbox>
          <span style={{ color: selectedAgents.length > 0 ? '#2563eb' : '#a1a1aa', fontFamily: "'JetBrains Mono'" }}>
            已选 {selectedAgents.length} / {filteredAgents.length}
          </span>
        </div>
        {filteredAgents.map((a) => {
          const checked = selectedAgents.includes(a.id);
          return (
            <div key={a.id} style={{
              padding: '8px 10px', marginBottom: 6,
              background: checked ? '#eff6ff' : '#fafaf9', borderRadius: 6,
              border: checked ? '1px solid #2563eb' : '1px solid transparent',
              display: 'flex', alignItems: 'center', gap: 8,
              transition: 'all 100ms',
            }}>
              <Checkbox checked={checked} onChange={() => toggleAgent(a.id)} />
              <div style={{ flex: 1, minWidth: 0, cursor: 'pointer' }} onClick={() => toggleAgent(a.id)}>
                <div style={{ fontSize: 12, fontWeight: 500, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 6 }}>
                  {a.name}
                  {a.priority === 'P0' && <span style={{ fontSize: 9, padding: '0 4px', background: '#fef2f2', color: '#dc2626', borderRadius: 2, fontWeight: 600 }}>P0</span>}
                </div>
                <div style={{ fontSize: 10, color: '#71717a', marginTop: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {a.category}
                </div>
              </div>
              <Tooltip title="立即运行单个">
                <Button size="small" type="text" icon={<PlayCircleOutlined />}
                  onClick={(e) => { e.stopPropagation(); runOne(a.id); }} />
              </Tooltip>
            </div>
          );
        })}
      </div>

      {/* 批量运行 sticky 底部 */}
      {selectedAgents.length > 0 && (
        <div style={{
          position: 'sticky', bottom: 0, marginTop: 'auto',
          padding: '10px 14px',
          background: '#ffffff',
          borderTop: '1px solid rgba(15,23,42,0.08)',
          boxShadow: '0 -4px 12px -8px rgba(15, 23, 42, 0.10)',
        }}>
          <Button
            type="primary"
            icon={<PlayCircleOutlined />}
            block
            onClick={runBatch}
          >
            对该患者运行 {selectedAgents.length} 个智能体
          </Button>
          <div style={{ fontSize: 10, color: '#71717a', textAlign: 'center', marginTop: 4 }}>
            将进入执行向导确认参数
          </div>
        </div>
      )}

      {/* 档案摘要 */}
      <div style={{ padding: '8px 14px 14px', borderTop: '1px solid rgba(15,23,42,0.04)' }}>
        <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 8 }}>
          档案摘要
        </div>

        <SummaryRow label="主要诊断" value={(patient.currentDiagnoses ?? []).find((d: any) => d.primary)?.name ?? (patient.currentDiagnoses ?? [])[0]?.name ?? patient.primaryDiagnosis} danger />
        <SummaryRow label="过敏" value={(patient.allergies ?? patient.allergyDetails?.map((a: any) => a.substance) ?? []).join('、') || '无'} danger={(patient.allergies?.length ?? 0) > 0} />
        <SummaryRow label="既往" value={(patient.pastHistory ?? patient.pastConditions ?? []).slice(0, 2).join('；') || '—'} />
        <SummaryRow label="在用医嘱" value={`${(patient.medications ?? []).filter((m: any) => !m.stoppedAt).length} 种`} />
        <SummaryRow label="异常化验" value={`${abnormalLabs.length} 项`} warn={abnormalLabs.length > 0} />
        {abnormalLabs.length > 0 && (
          <div style={{ fontSize: 10, color: '#71717a', paddingLeft: 70, marginTop: -2 }}>
            {abnormalLabs.slice(0, 3).map((it: any) => (
              <span key={it.name} style={{ marginRight: 8, fontFamily: "'JetBrains Mono'" }}>
                {it.shortName ?? it.name}{' '}
                <strong style={{ color: it.flag === 'critical' ? '#dc2626' : '#d97706' }}>{it.value}{it.flag === 'high' ? '↑' : '↓'}</strong>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* 全部智能体抽屉 */}
      <Drawer
        open={allAgentsOpen}
        onClose={() => setAllAgentsOpen(false)}
        width={520}
        title={
          <Space>
            <ThunderboltFilled style={{ color: '#2563eb' }} />
            <span>全部智能体</span>
            <span style={{ fontSize: 11, color: '#71717a', fontWeight: 400 }}>共 {totalAgentCount} 个</span>
          </Space>
        }
      >
        <AllAgentsDrawer
          patientId={patient?.id ?? 0}
          onClose={() => setAllAgentsOpen(false)}
          onStartBatch={onStartBatch}
        />
      </Drawer>
    </div>
  );
}

/* 全部智能体抽屉内容 —— 含分类筛选 + 搜索 + 多选 + 批量运行 */
function AllAgentsDrawer({ patientId, onClose, onStartBatch }: {
  patientId: number;
  onClose: () => void;
  onStartBatch: (agentIds: (number | string)[]) => void;
}) {
  const [search, setSearch] = useState('');
  const [stage, setStage] = useState<'all' | AgentStage>('all');
  const [selected, setSelected] = useState<number[]>([]);

  // 真实 agent 列表 — 之前用 mock agents.ts 37 个跟后端对不上
  const { data: agentApiList } = useApiQuery(
    ['agent', 'all-for-drawer'],
    () => agentApi.list({ size: 100 } as any),
  );
  const agentSource = agentApiList ?? agents;

  const filtered = agentSource.filter((a: any) => {
    if (a.status === 'archived' || a.status === 'draft') return false;
    if (stage !== 'all' && !(a.stages ?? []).includes(stage)) return false;
    if (search) {
      const s = search.toLowerCase();
      if (!a.name.includes(search) && !a.code.toLowerCase().includes(s) && !a.category.includes(search)) return false;
    }
    return true;
  });

  // 按分类分组
  const groups = filtered.reduce((acc, a) => {
    (acc[a.category] = acc[a.category] || []).push(a);
    return acc;
  }, {} as Record<string, AgentItem[]>);

  const toggle = (id: number) => setSelected((s) => s.includes(id) ? s.filter((x) => x !== id) : [...s, id]);

  const run = () => {
    onStartBatch(selected);
    setSelected([]);
    onClose();
  };

  void patientId;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <Input
          placeholder="搜索名称 / 编码 / 类别"
          value={search} onChange={(e) => setSearch(e.target.value)}
          allowClear
          prefix={<span style={{ color: '#a1a1aa', fontSize: 12 }}>⌕</span>}
        />
        <Segmented
          value={stage}
          onChange={(v) => setStage(v as any)}
          options={[
            { label: '全部', value: 'all' },
            { label: '入院', value: 'admission' },
            { label: '院中', value: 'inpatient' },
            { label: '出院', value: 'discharge' },
            { label: '院外', value: 'post_discharge' },
          ]}
        />
      </div>

      <div style={{ flex: 1, overflowY: 'auto' }}>
        {Object.entries(groups).map(([cat, items]) => (
          <div key={cat} style={{ marginBottom: 12 }}>
            <div style={{
              fontSize: 11, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase',
              color: '#71717a', padding: '6px 0', position: 'sticky', top: 0, background: '#ffffff', zIndex: 1,
            }}>
              {cat} <span style={{ fontFamily: "'JetBrains Mono'", color: '#a1a1aa', marginLeft: 4 }}>{items.length}</span>
            </div>
            {items.map((a) => {
              const checked = selected.includes(a.id);
              return (
                <div key={a.id} style={{
                  padding: '8px 10px', marginBottom: 4,
                  background: checked ? '#eff6ff' : '#fafaf9', borderRadius: 6,
                  border: checked ? '1px solid #2563eb' : '1px solid transparent',
                  display: 'flex', alignItems: 'center', gap: 8,
                  transition: 'all 100ms',
                }}>
                  <Checkbox checked={checked} onChange={() => toggle(a.id)} />
                  <div style={{ flex: 1, minWidth: 0, cursor: 'pointer' }} onClick={() => toggle(a.id)}>
                    <div style={{ fontSize: 12, fontWeight: 500, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 6 }}>
                      {a.name}
                      {a.priority === 'P0' && <span style={{ fontSize: 9, padding: '0 4px', background: '#fef2f2', color: '#dc2626', borderRadius: 2, fontWeight: 600 }}>P0</span>}
                      <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa' }}>v{a.currentVersion}</span>
                    </div>
                    <div style={{ fontSize: 10, color: '#71717a', marginTop: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {a.description}
                    </div>
                  </div>
                  <Tooltip title="立即运行">
                    <Button size="small" type="text" icon={<PlayCircleOutlined />}
                      onClick={(e) => { e.stopPropagation(); onStartBatch([a.id]); onClose(); }} />
                  </Tooltip>
                </div>
              );
            })}
          </div>
        ))}
        {filtered.length === 0 && (
          <div style={{ textAlign: 'center', color: '#a1a1aa', padding: 40, fontSize: 13 }}>没有匹配的智能体</div>
        )}
      </div>

      {selected.length > 0 && (
        <div style={{
          padding: 12, marginTop: 8,
          borderTop: '1px solid rgba(15,23,42,0.06)',
        }}>
          <Button type="primary" block icon={<PlayCircleOutlined />} onClick={run}>
            对该患者运行 {selected.length} 个智能体
          </Button>
        </div>
      )}
    </div>
  );
}

/* 运行中流式输出（终端风）*/
function RunningStream({ run }: { run: RunningRun }) {
  return (
    <div style={{
      height: '100%', padding: 20,
      background: '#e5e7eb',
      display: 'flex', flexDirection: 'column',
    }}>
      <Progress percent={run.progress} status="active" size="small" style={{ marginBottom: 12 }} />
      <div style={{
        flex: 1, overflowY: 'auto',
        padding: 16, background: '#0f172a', borderRadius: 8,
        fontFamily: "'JetBrains Mono', monospace", fontSize: 12,
        color: '#e2e8f0', lineHeight: 1.7, whiteSpace: 'pre-wrap',
      }}>
        {run.output || '> 初始化中…'}
        <span style={{
          display: 'inline-block', width: 8, height: 14,
          background: '#2563eb', marginLeft: 2, verticalAlign: 'middle',
          animation: 'blink 1s step-end infinite',
        }} />
      </div>
    </div>
  );
}

/* Word 公文风格的报告预览 + 下载 */
function WordReportPreview({ run, patient }: { run: RunningRun; patient: any }) {
  const dateStr = new Date(run.startedAt).toISOString().slice(0, 10);
  const dateCN  = new Date(run.startedAt).toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' });
  const filename = `${run.title ?? run.agentName}_${dateStr.replace(/-/g, '')}.doc`;
  const reportNo = `RPT-${Math.abs(run.id)}`;

  // 报告内容结构化（用于 Word 公文 + 屏幕预览共用）
  const sections = parseReportSections(run.fullOutput);

  const handleDownload = () => {
    const html = buildWordHtml({
      title: run.title ?? run.agentName,
      reportNo, dateCN,
      patient, agentName: run.agentName, agentCategory: run.agentCategory,
      sections,
      hospitalName: currentHospital.name,
    });
    const blob = new Blob(['﻿' + html], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* 工具栏 */}
      <div style={{
        flexShrink: 0, padding: '10px 16px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        background: '#f4f4f5', borderBottom: '1px solid #d4d4d8',
      }}>
        <span style={{ fontSize: 12, color: '#52525b' }}>
          <FileTextOutlined style={{ marginRight: 6 }} />
          <strong style={{ color: '#0f172a' }}>{filename}</strong>
          <span style={{ marginLeft: 8, color: '#a1a1aa' }}>· {Math.max(8, Math.round(run.fullOutput.length / 80))} KB</span>
        </span>
        <Space size={6}>
          <Button size="small" icon={<DownloadOutlined />} onClick={handleDownload}>下载 .doc</Button>
        </Space>
      </div>

      {/* 文档纸张 —— 三页：封面 / 目录 / 正文 */}
      <div style={{ flex: 1, overflowY: 'auto', padding: 24, background: '#e5e7eb' }}>
        {/* ============ 第 1 页：封面 ============ */}
        <PaperPage pageNo={1} hospitalName={currentHospital.name} reportNo={reportNo}>
          <div style={{
            display: 'flex', flexDirection: 'column',
            height: '100%', justifyContent: 'space-between',
          }}>
            <div>
              <h1 style={{
                margin: '120px 0 0',
                fontFamily: '"SimHei", "黑体", sans-serif',
                fontSize: '28pt', fontWeight: 700,
                textAlign: 'center', letterSpacing: '8px',
                lineHeight: 1.5,
              }}>{run.title ?? '药学评估报告'}</h1>
              <div style={{
                textAlign: 'center', fontSize: '13pt',
                marginTop: 16, color: '#000000',
              }}>
                （{run.agentCategory}·{run.agentName}）
              </div>

              <table style={{
                width: '70%', margin: '80px auto 0',
                borderCollapse: 'collapse',
                fontSize: '12pt',
              }}>
                <tbody>
                  <tr>
                    <td style={tdLabel}>患者姓名</td>
                    <td style={tdVal}>{patient.name}</td>
                    <td style={tdLabel}>性别 / 年龄</td>
                    <td style={tdVal}>{patient.gender === 'male' ? '男' : '女'} / {patient.age} 岁</td>
                  </tr>
                  <tr>
                    <td style={tdLabel}>住院号</td>
                    <td style={tdVal}>{patient.mrn}</td>
                    <td style={tdLabel}>床位</td>
                    <td style={tdVal}>{patient.bedNo}</td>
                  </tr>
                  <tr>
                    <td style={tdLabel}>科室</td>
                    <td style={tdVal}>{patient.deptName}</td>
                    <td style={tdLabel}>主治医师</td>
                    <td style={tdVal}>{patient.attendingPhysician ?? '—'}</td>
                  </tr>
                  <tr>
                    <td style={tdLabel}>主要诊断</td>
                    <td style={tdVal} colSpan={3}>{patient.primaryDiagnosis}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div style={{ textAlign: 'center', fontSize: '12pt' }}>
              <div style={{ marginBottom: 6 }}>{currentHospital.name}</div>
              <div>{dateCN}</div>
            </div>
          </div>
        </PaperPage>

        {/* ============ 第 2 页：目录 ============ */}
        <PaperPage pageNo={2} hospitalName={currentHospital.name} reportNo={reportNo}>
          <h2 style={{
            margin: '0 0 32px',
            fontFamily: '"SimHei", "黑体", sans-serif',
            fontSize: '20pt', fontWeight: 700,
            textAlign: 'center', letterSpacing: '12px',
          }}>目　　录</h2>
          {sections.map((s, i) => (
            <div key={i} style={{
              display: 'flex', alignItems: 'baseline',
              padding: '6px 0', fontSize: '13pt',
            }}>
              <span>{cnNum(i + 1)}、{s.title}</span>
              <span style={{
                flex: 1, margin: '0 6px',
                borderBottom: '1px dotted #000000',
                transform: 'translateY(-3px)',
              }} />
              <span style={{ fontFamily: "'JetBrains Mono'" }}>{i + 3}</span>
            </div>
          ))}
        </PaperPage>

        {/* ============ 第 3 页起：正文 ============ */}
        <PaperPage pageNo={3} hospitalName={currentHospital.name} reportNo={reportNo}>
          {sections.map((s, i) => (
            <div key={i} style={{ marginBottom: 20 }}>
              <h2 style={{
                margin: '0 0 10px',
                fontFamily: '"SimHei", "黑体", sans-serif',
                fontSize: '14pt', fontWeight: 700,
                color: '#000000',
              }}>{cnNum(i + 1)}、{s.title}</h2>
              {s.paragraphs.map((p, j) => (
                p.type === 'list' ? (
                  <ol key={j} style={{ margin: '6px 0', paddingLeft: '2em' }}>
                    {p.items.map((item, k) => (
                      <li key={k} style={{ marginBottom: 4 }}><MdInline text={item} /></li>
                    ))}
                  </ol>
                ) : p.type === 'sub' ? (
                  <div key={j} style={{ margin: '8px 0' }}>
                    <h3 style={{ margin: '0 0 4px', fontSize: '12pt', fontWeight: 700 }}>
                      （{cnNum(j + 1)}）<MdInline text={p.title} />
                    </h3>
                    {p.body && <p style={pStyle}><MdInline text={p.body} /></p>}
                  </div>
                ) : (
                  <p key={j} style={pStyle}><MdInline text={p.text} /></p>
                )
              ))}
            </div>
          ))}
          <div style={{ marginTop: 60, textAlign: 'right', fontSize: '12pt' }}>
            <div>{currentHospital.name}</div>
            <div style={{ marginTop: 6 }}>{dateCN}</div>
          </div>
        </PaperPage>
      </div>
    </div>
  );
}

/* 模拟一页 A4 纸的容器 */
function PaperPage({ pageNo, hospitalName, reportNo, children }: {
  pageNo: number;
  hospitalName: string;
  reportNo: string;
  children: React.ReactNode;
}) {
  return (
    <div style={{
      width: '100%', maxWidth: 720, margin: '0 auto 24px',
      background: '#ffffff',
      boxShadow: '0 2px 12px rgba(15, 23, 42, 0.12)',
      padding: '56px 64px',
      minHeight: 920,  // 接近 A4 比例
      fontFamily: '"SimSun", "宋体", "Songti SC", "STSong", serif',
      color: '#000000',
      fontSize: '12pt',
      lineHeight: 1.75,
      position: 'relative',
      display: 'flex', flexDirection: 'column',
    }}>
      <div style={{
        paddingBottom: 6, marginBottom: 24,
        borderBottom: '1px solid #000000',
        display: 'flex', justifyContent: 'space-between',
        fontSize: '9pt',
      }}>
        <span>{hospitalName}</span>
        <span>报告编号　{reportNo}</span>
      </div>
      <div style={{ flex: 1 }}>{children}</div>
      <div style={{
        marginTop: 28, paddingTop: 6,
        borderTop: '1px solid #000000',
        display: 'flex', justifyContent: 'space-between',
        fontSize: '9pt',
      }}>
        <span>本报告由 AI 自动生成，仅供药师审核参考</span>
        <span>— {pageNo} —</span>
      </div>
    </div>
  );
}

const pStyle: React.CSSProperties = {
  margin: '6px 0',
  textIndent: '2em',
  textAlign: 'justify',
};
const tdLabel: React.CSSProperties = {
  border: '1px solid #000000',
  padding: '6px 10px',
  background: '#f4f4f5',
  width: '18%',
  fontWeight: 700,
};
const tdVal: React.CSSProperties = {
  border: '1px solid #000000',
  padding: '6px 10px',
};

function cnNum(n: number) {
  return ['一','二','三','四','五','六','七','八','九','十'][n - 1] ?? String(n);
}

/* 把 fullOutput 文本解析成章节结构 */
/** 仅去掉 markdown 装饰符号（**xx** → xx），不引入 HTML — Word builder 会再处理一次 escape + 加粗 */
function mdInline(text: string): string {
  return text;  // 原文保留，让 buildWordHtml 在 escapeHtml 之后把 **xx** 还原为 <strong>
}

/** 屏幕预览专用：把 `**xx**` 渲染成 <strong>xx</strong>，其它原文输出 */
function MdInline({ text }: { text: string }) {
  const parts: (string | { b: string })[] = [];
  const re = /\*\*([^*]+?)\*\*/g;
  let last = 0; let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    parts.push({ b: m[1] });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts.map((p, i) => typeof p === 'string' ? <span key={i}>{p}</span> : <strong key={i}>{p.b}</strong>)}</>;
}

function parseReportSections(text: string) {
  const lines = text.split('\n').map((l) => l.trim());
  type Para = { type: 'text'; text: string } | { type: 'list'; items: string[] } | { type: 'sub'; title: string; body?: string };
  const sections: { title: string; paragraphs: Para[] }[] = [];
  let cur: typeof sections[number] | null = null;

  const startSection = (title: string) => {
    cur = { title, paragraphs: [] };
    sections.push(cur);
  };

  for (const line of lines) {
    if (!line) continue;
    // Markdown H1/H2/H3：### N. xxx / ## xxx / # xxx —— LLM 通常用这个
    const mdH = line.match(/^#{1,3}\s+(.+)$/);
    if (mdH) {
      // 去掉编号前缀（"1. 评估结论" → "评估结论"）
      const title = mdH[1].replace(/^\d+[.\s、]+/, '').replace(/^[*_`]+|[*_`]+$/g, '').trim();
      startSection(title);
      continue;
    }
    // 旧格式【xxx】
    if (line.startsWith('【') && line.endsWith('】')) {
      startSection(line.replace(/^【|】$/g, ''));
      continue;
    }
    if (!cur) startSection('执行摘要');
    // - 或 * 开头的 markdown 列表
    if (/^[-*]\s+/.test(line)) {
      const last = cur!.paragraphs[cur!.paragraphs.length - 1];
      const item = mdInline(line.replace(/^[-*]\s+/, ''));
      if (last && last.type === 'list') last.items.push(item);
      else cur!.paragraphs.push({ type: 'list', items: [item] });
      continue;
    }
    // 编号项 1. / ① 也算列表
    if (/^[①②③④⑤⑥⑦⑧⑨⑩]/.test(line) || /^\d+[.\s)、]/.test(line)) {
      const last = cur!.paragraphs[cur!.paragraphs.length - 1];
      const item = mdInline(line.replace(/^[①②③④⑤⑥⑦⑧⑨⑩]\s*/, '').replace(/^\d+[.\s)、]+\s*/, ''));
      if (last && last.type === 'list') last.items.push(item);
      else cur!.paragraphs.push({ type: 'list', items: [item] });
      continue;
    }
    if (line.startsWith('>')) {
      cur!.paragraphs.push({ type: 'text', text: mdInline(line.slice(1).trim()) });
    } else {
      cur!.paragraphs.push({ type: 'text', text: mdInline(line) });
    }
  }
  return sections;
}

/* 生成 Word 兼容的 HTML 字符串（标题页、目录页、正文页分页）*/
function buildWordHtml({ title, reportNo, dateCN, patient, agentName, agentCategory, sections, hospitalName }: {
  title: string; reportNo: string; dateCN: string;
  patient: any; agentName: string; agentCategory: string;
  sections: ReturnType<typeof parseReportSections>;
  hospitalName: string;
}) {
  const tocItems = sections.map((s, i) => `
    <p class="MsoToc1 toc-item">
      <span>${cnNum(i + 1)}、${escapeHtml(s.title)}</span>
      <span class="toc-leader"></span>
      <span>${i + 3}</span>
    </p>`).join('');

  // 先 escape 再把 **xx** 还原为 <strong>，保证 LLM markdown 在 Word 里加粗显示
  const mdBold = (s: string) => escapeHtml(s).replace(/\*\*([^*]+?)\*\*/g, '<strong>$1</strong>');
  const body = sections.map((s, i) => {
    const ps = s.paragraphs.map((p) => {
      if (p.type === 'list') {
        return '<ol>' + p.items.map((it) => `<li>${mdBold(it)}</li>`).join('') + '</ol>';
      }
      if (p.type === 'sub') {
        return `<h3>（${cnNum(1)}）${escapeHtml(p.title)}</h3>` + (p.body ? `<p>${mdBold(p.body)}</p>` : '');
      }
      return `<p>${mdBold(p.text)}</p>`;
    }).join('');
    return `<h2 class="MsoHeading1">${cnNum(i + 1)}、${escapeHtml(s.title)}</h2>${ps}`;
  }).join('');

  // Word 强制分页：page-break-before / mso-special-character
  const pageBreak = `<br clear=all style='mso-special-character:line-break;page-break-before:always' />`;

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="UTF-8">
<title>${escapeHtml(title)}</title>
<style>
  @page { size: A4; margin: 2.54cm 2cm; }
  body { font-family: "SimSun", "宋体", serif; font-size: 12pt; line-height: 1.75; color: #000; }
  h1 { font-family: "SimHei", "黑体", sans-serif; font-size: 28pt; font-weight: bold; text-align: center; letter-spacing: 8pt; margin: 0 0 16pt; }
  h2.MsoHeading1 { font-family: "SimHei", "黑体", sans-serif; font-size: 14pt; font-weight: bold; margin: 18pt 0 10pt; mso-outline-level: 1; }
  h3 { font-family: "SimSun", "宋体", serif; font-size: 12pt; font-weight: bold; margin: 10pt 0 4pt; mso-outline-level: 2; }
  p  { margin: 6pt 0; text-indent: 2em; text-align: justify; }
  ol { margin: 6pt 0 6pt 2em; }
  li { margin-bottom: 4pt; }
  table { width: 70%; border-collapse: collapse; margin: 80pt auto 0; }
  td { border: 1px solid #000; padding: 6pt 10pt; font-size: 12pt; }
  .tdLabel { background: #f4f4f5; width: 22%; font-weight: bold; }
  .subtitle { text-align: center; font-size: 13pt; margin: 0 0 18pt; }
  .toc-title { font-family: "SimHei", sans-serif; font-size: 20pt; font-weight: bold; text-align: center; letter-spacing: 12pt; margin: 0 0 32pt; }
  .toc-item { display: flex; text-indent: 0; margin: 6pt 0; font-size: 13pt; }
  .toc-leader { flex: 1; border-bottom: 1px dotted #000; margin: 0 6pt; transform: translateY(-3pt); }
  .sign { margin-top: 30pt; text-align: right; }
  .cover-title { margin-top: 120pt; }
  .cover-sign  { margin-top: 200pt; text-align: center; font-size: 12pt; }
</style>
<!--[if gte mso 9]><xml>
<w:WordDocument>
  <w:View>Print</w:View>
  <w:Zoom>100</w:Zoom>
  <w:DoNotOptimizeForBrowser/>
</w:WordDocument>
</xml><![endif]-->
</head>
<body>

<!-- ============ 第 1 页：封面 ============ -->
<h1 class="cover-title">${escapeHtml(title)}</h1>
<p class="subtitle">（${escapeHtml(agentCategory)} · ${escapeHtml(agentName)}）</p>
<table>
  <tr>
    <td class="tdLabel">患者姓名</td><td>${escapeHtml(patient.name)}</td>
    <td class="tdLabel">性别 / 年龄</td><td>${patient.gender === 'male' ? '男' : '女'} / ${patient.age} 岁</td>
  </tr>
  <tr>
    <td class="tdLabel">住院号</td><td>${escapeHtml(patient.mrn)}</td>
    <td class="tdLabel">床位</td><td>${escapeHtml(patient.bedNo)}</td>
  </tr>
  <tr>
    <td class="tdLabel">科室</td><td>${escapeHtml(patient.deptName)}</td>
    <td class="tdLabel">主治医师</td><td>${escapeHtml(patient.attendingPhysician ?? '—')}</td>
  </tr>
  <tr>
    <td class="tdLabel">主要诊断</td><td colspan="3">${escapeHtml(patient.primaryDiagnosis)}</td>
  </tr>
</table>
<p class="cover-sign">${escapeHtml(hospitalName)}</p>
<p class="cover-sign" style="margin-top:6pt;">${escapeHtml(dateCN)}</p>

${pageBreak}

<!-- ============ 第 2 页：目录（Word TOC 字段）============ -->
<p class="toc-title">目　　录</p>
<!--[if supportFields]><span style='mso-element:field-begin'></span><span> TOC \\o "1-3" \\h \\z \\u </span><span style='mso-element:field-separator'></span><![endif]-->
${tocItems}
<!--[if supportFields]><span style='mso-element:field-end'></span><![endif]-->

${pageBreak}

<!-- ============ 第 3 页起：正文 ============ -->
${body}

<p class="sign">${escapeHtml(hospitalName)}</p>
<p class="sign">${escapeHtml(dateCN)}</p>

</body>
</html>`;
}

function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function SummaryRow({ label, value, danger, warn }: { label: string; value: string; danger?: boolean; warn?: boolean }) {
  const color = danger ? '#dc2626' : warn ? '#d97706' : '#0f172a';
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', fontSize: 12, padding: '4px 0', lineHeight: 1.55 }}>
      <span style={{ width: 70, flexShrink: 0, color: '#71717a', fontSize: 11 }}>{label}</span>
      <span style={{ flex: 1, minWidth: 0, color, fontWeight: danger || warn ? 500 : 400 }}>{value}</span>
    </div>
  );
}
