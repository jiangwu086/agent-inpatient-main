// 工作台 v6 · 三栏 Inbox · 可拖动 · 右栏完整报告
import { Button, Select, Input, Tooltip, DatePicker, Popover, Tabs, message, Drawer, Spin } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useLocation, useNavigate } from 'react-router-dom';
import { useState, useMemo, useRef, useEffect, type CSSProperties } from 'react';
import { DirectorDashboard } from './DirectorDashboard';
import {
  ArrowRightOutlined, CheckCircleFilled, FileTextOutlined, MonitorOutlined,
  ApartmentOutlined, MedicineBoxOutlined, ReadOutlined, ThunderboltFilled,
  WarningFilled, CheckOutlined, RollbackOutlined, StopOutlined,
  SearchOutlined, CalendarOutlined, ReloadOutlined,
} from '@ant-design/icons';
// todoTasks 仅作为 TaskType 类型来源（避免 mock 数据被当成兜底显示给用户）
import { todoTasks as mockTodoTasks, currentUser } from '@/mock';
// mockDetailedPatientStub：仅作为右栏渲染时的 shape stub（patientHasData=false 时整块用 EmptyState 覆盖）
import { detailedPatient as mockDetailedPatientStub } from '@/mock/patient-detail';
import { EmptyState } from '@/components/EmptyState';
import { useApiQuery } from '@/hooks/useApi';
import { taskApi, dashboardApi, prescriptionApi } from '@/api/workbench';
import { patientApi } from '@/api/cdr';
import { messagesApi } from '@/api/message';
import { RiskBadge } from '@/components/ui';
import { useCurrentRole } from '@/stores/role';
import { useUiStore } from '@/stores/ui';
import { useAuthStore } from '@/stores/auth';
import { DateTimeline } from '@/components/clinical/his';
import type { MessageItem, TodoTask } from '@/types';

type TaskType = (typeof mockTodoTasks)[number]['type'];
type TaskListView = 'active' | 'done' | 'archived' | 'all';
type PpiFinding = { level?: string; severity?: string; title?: string; detail?: string; recommendation?: string; evidence?: string; evidenceSources?: EvidenceSource[] };
type EvidenceSource = {
  source_type?: string;
  basisType?: string;
  category?: string;
  sourceName?: string;
  title?: string;
  doc_title?: string;
  doc_version?: string;
  quote?: string;
  quote_text?: string;
  status?: string;
  file?: string;
  section?: string;
  retrieval_score?: number | string;
  retrievalScore?: number | string;
  page_no?: number | string;
  pageNo?: number | string;
  paragraph_id?: string;
  paragraphId?: string;
  quote_hash?: string;
  quoteHash?: string;
  source_chunk_id?: string;
  sourceChunkId?: string;
};
type EvidenceDisplay = { label: string; quote: string; status?: string; file?: string; score?: string; meta?: string };

const sameId = (left: string | number | null | undefined, right: string | number | null | undefined) => (
  left != null && right != null && String(left) === String(right)
);

const sleep = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

const typeConf: Record<TaskType, { label: string; color: string }> = {
  prescription_review:  { label: '审方',     color: '#2563eb' },
  monitoring:           { label: '监护',     color: '#2563eb' },
  consultation:         { label: '会诊',     color: '#7c3aed' },
  mdt:                  { label: 'MDT',      color: '#7c3aed' },
  reconciliation:       { label: '用药重整', color: '#0369a1' },
  individualized:       { label: '方案优化', color: '#0369a1' },
  adr_followup:         { label: 'ADR',      color: '#dc2626' },
  critical_value:       { label: '危急值',   color: '#dc2626' },
  discharge_education:  { label: '出院教育', color: '#d97706' },
  chronic_followup:     { label: '慢病随访', color: '#16a34a' },
  outpatient_consult:   { label: '门诊咨询', color: '#16a34a' },
  pharmacy_clinic:      { label: '药学门诊', color: '#16a34a' },
  report_review:        { label: '审报告',   color: '#0369a1' },
};

// 匹配模式（药师 ↔ 患者）的视觉编码
const originConf: Record<string, { kind: string; color: string; bg: string }> = {
  ward:           { kind: '病区',     color: '#2563eb', bg: 'rgba(37,99,235,0.10)' },
  dept:           { kind: '科室',     color: '#2563eb', bg: 'rgba(37,99,235,0.10)' },
  physician:      { kind: '医师组',   color: '#16a34a', bg: 'rgba(22,163,74,0.10)' },
  cohort:         { kind: '群组',     color: '#7c3aed', bg: 'rgba(124,58,237,0.10)' },
  drug_specialty: { kind: '药品专管', color: '#d97706', bg: 'rgba(217,119,6,0.10)' },
  dispatch:       { kind: '派单',     color: '#dc2626', bg: 'rgba(220,38,38,0.10)' },
};

// 当前药师的所有归属：暂未对接后端，留空数组直到归属服务上线
const myMemberships: ReadonlyArray<{ type: string; label: string; count: number | string }> = [];

const buckets = [
  { key: 'all',       label: '全部',     icon: <ThunderboltFilled />,   types: null as TaskType[] | null },
  { key: 'review',    label: '审方',     icon: <MedicineBoxOutlined />, types: ['prescription_review'] as TaskType[] },
  { key: 'monitor',   label: '用药监护', icon: <MonitorOutlined />,     types: ['monitoring', 'critical_value', 'adr_followup'] as TaskType[] },
  { key: 'ward',      label: '查房会诊', icon: <ApartmentOutlined />,   types: ['consultation', 'mdt'] as TaskType[] },
  { key: 'discharge', label: '出院相关', icon: <FileTextOutlined />,    types: ['discharge_education', 'reconciliation'] as TaskType[] },
  { key: 'report',    label: '审报告',   icon: <ReadOutlined />,        types: ['report_review'] as TaskType[] },
];

function slaText(due?: string) {
  if (!due) return null;
  const mins = Math.floor((new Date(due).getTime() - Date.now()) / 60000);
  if (mins <= 0) return { text: '已超时', tone: 'overdue' as const, mins };
  if (mins < 120) return { text: `${Math.floor(mins / 60)}h${mins % 60}m`, tone: 'urgent' as const, mins };
  return { text: `${Math.floor(mins / 60)}h${mins % 60}m`, tone: 'normal' as const, mins };
}

function parseJson<T>(raw: unknown, fallback: T): T {
  if (!raw) return fallback;
  if (typeof raw === 'object') return raw as T;
  try {
    return JSON.parse(String(raw)) as T;
  } catch {
    return fallback;
  }
}

function hasMeaningfulJson(raw: unknown) {
  const value = parseJson<unknown>(raw, null);
  if (!value) return false;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'object') return Object.keys(value as Record<string, unknown>).length > 0;
  if (typeof value === 'string') return value.trim().length > 0 && value.trim() !== '{}';
  return true;
}

function flattenEvidence(value: unknown): EvidenceSource[] {
  if (!value) return [];
  if (Array.isArray(value)) return value.flatMap(flattenEvidence);
  if (typeof value === 'object') return [value as EvidenceSource];
  if (typeof value === 'string') {
    const raw = value.trim();
    if (!raw || raw === '—') return [];
    try {
      return flattenEvidence(JSON.parse(raw));
    } catch {
      return [{ doc_title: 'PPI-Single', quote_text: raw }];
    }
  }
  return [];
}

function hasUsableEvidenceSource(source: EvidenceSource) {
  const quote = String(source.quote_text ?? source.quote ?? '').trim();
  const title = String(source.title ?? source.section ?? source.doc_title ?? source.sourceName ?? '').trim();
  const chunk = String(source.source_chunk_id ?? source.quote_hash ?? source.paragraph_id ?? '').trim();
  if (quote || chunk) return true;
  if (!title || title === '—') return false;
  return !(
    source.source_type === 'kb' &&
    !source.doc_title &&
    !source.sourceName &&
    !source.title &&
    !source.section
  );
}

function usableEvidenceSources(raw?: unknown) {
  return flattenEvidence(raw).filter(hasUsableEvidenceSource);
}

function evidenceLabel(source: EvidenceSource) {
  if (source.category) return source.category;
  if (source.basisType === 'drug_label') return '药品说明书';
  if (source.basisType === 'guideline') return '指南依据';
  if (source.basisType === 'literature') return '文献依据';
  if (source.basisType === 'patient_snapshot') return '本患者资料';
  if (source.basisType === 'service_record') return '药师服务登记';
  if (source.basisType === 'doctor_adoption') return '医生采纳登记';
  if (source.basisType === 'fee_policy') return '收费政策依据';
  if (source.basisType === 'his_writeback') return 'HIS 回写登记';
  if (source.source_type === 'kb') return source.doc_title?.includes('PPI') ? 'PPI 规则依据' : (source.doc_title || '知识库依据');
  if (source.source_type === 'table_cell') return '本患者资料';
  return source.sourceName || source.doc_title || source.source_type || '证据来源';
}

function evidenceStatusText(status?: string, basisType?: string) {
  if (status === 'not_linked') {
    if (basisType === 'drug_label') return '待绑定说明书';
    if (basisType === 'guideline' || basisType === 'literature') return '待绑定文献';
    return '待绑定';
  }
  if (status === 'pending_or_missing') {
    if (basisType === 'service_record') return '待药师确认';
    if (basisType === 'doctor_adoption') return '待医生处理';
    if (basisType === 'fee_policy') return '待生成收费候选';
    if (basisType === 'his_writeback') return '待回写 HIS';
    if (basisType === 'skill_output') return '待 AI 点评';
    return '待生成';
  }
  const map: Record<string, string> = {
    recorded: '已登记',
    not_available: '未形成',
  };
  return status ? (map[status] ?? status) : '';
}

function evidenceStatusStyle(status?: string): CSSProperties {
  if (status === 'recorded') return { color: '#15803d', background: '#dcfce7', border: '1px solid #bbf7d0' };
  if (status === 'not_linked' || status === 'pending_or_missing' || status === 'not_available') {
    return { color: '#b45309', background: '#fffbeb', border: '1px solid #fde68a' };
  }
  return { color: '#2563eb', background: '#eff6ff', border: '1px solid #bfdbfe' };
}

function evidenceQuote(source: EvidenceSource) {
  return String(source.quote_text ?? source.quote ?? source.title ?? '').trim();
}

function evidenceMeta(source: EvidenceSource) {
  const pageNo = source.page_no ?? source.pageNo;
  const score = source.retrieval_score ?? source.retrievalScore;
  const quoteHash = source.quote_hash ?? source.quoteHash;
  const pieces = [
    source.sourceName || source.doc_title,
    source.section,
    pageNo != null && String(pageNo).trim() ? `第 ${pageNo} 页` : '',
    score != null && String(score).trim() ? `匹配度 ${score}` : '',
    quoteHash ? `哈希 ${String(quoteHash).replace(/^sha256:/, '').slice(0, 12)}...` : '',
  ].filter(Boolean);
  return pieces.join(' · ');
}

function evidenceDisplays(raw?: unknown): EvidenceDisplay[] {
  const seen = new Set<string>();
  const out: EvidenceDisplay[] = [];
  for (const source of usableEvidenceSources(raw)) {
      const quote = evidenceQuote(source);
      if (!quote) continue;
      const key = `${evidenceLabel(source)}:${quote}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        label: evidenceLabel(source),
        quote,
        status: source.status,
        file: source.file,
        score: source.retrieval_score == null ? undefined : String(source.retrieval_score),
        meta: evidenceMeta(source),
      });
      if (out.length >= 4) break;
  }
  return out;
}

function EvidenceList({ raw, compact = false }: { raw?: unknown; compact?: boolean }) {
  const items = evidenceDisplays(raw);
  if (items.length === 0) return <span style={{ color: '#71717a' }}>尚未形成可核验依据</span>;
  return (
    <div style={{ display: 'grid', gap: compact ? 4 : 6 }}>
      {items.map((item, idx) => (
        <div key={`${item.label}-${idx}`} style={{ lineHeight: compact ? 1.45 : 1.65 }}>
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            padding: '1px 6px',
            marginRight: 6,
            borderRadius: 4,
            border: '1px solid #bfdbfe',
            background: '#eff6ff',
            color: '#2563eb',
            fontSize: 11,
            fontWeight: 600,
          }}>
            {item.label}
          </span>
          {item.status && (
            <span style={{
              ...evidenceStatusStyle(item.status),
              display: 'inline-flex',
              alignItems: 'center',
              padding: '1px 6px',
              marginRight: 6,
              borderRadius: 4,
              fontSize: 10,
              fontWeight: 600,
            }}>
              {evidenceStatusText(item.status)}
            </span>
          )}
          <span style={{ color: '#3f3f46' }}>{item.quote.replace(/\s+/g, ' ').trim()}</span>
          {item.file && <span style={{ color: '#94a3b8', marginLeft: 6 }}>({item.file})</span>}
          {item.meta && (
            <div style={{ color: '#64748b', fontSize: compact ? 11 : 12, marginTop: 2 }}>
              {item.meta}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function workflowLabel(status?: string) {
  const map: Record<string, string> = {
    triggered: '已主动提醒',
    skill_running: 'Skill 运行中',
    skill_completed: 'Skill 已完成',
    skill_failed: 'Skill 失败',
    service_recorded: '服务记录已签署',
    fee_ready: '收费候选已生成',
    his_written: '已写回 HIS',
    evidence_archived: '证据包已归档',
  };
  return status ? (map[status] ?? status) : '已主动提醒';
}

function displayValue(value: unknown, fallback = '尚未生成') {
  if (value == null || value === '') return fallback;
  if (Array.isArray(value)) return value.length > 0 ? value.join('；') : fallback;
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function formatWorkflowTime(value: unknown) {
  if (!value) return '尚未生成';
  const d = new Date(String(value));
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function medicationStatusInfo(status?: string, endedAt?: string, deletedAt?: string) {
  const s = String(status ?? '').toLowerCase();
  if (deletedAt) {
    return { kind: 'deleted', label: '医嘱已删除', color: '#991b1b', bg: '#fee2e2', border: '#fecaca' };
  }
  if (s === 'cancelled') {
    return { kind: 'cancelled', label: '医嘱已撤销', color: '#991b1b', bg: '#fee2e2', border: '#fecaca' };
  }
  if (s === 'completed' || endedAt) {
    return { kind: 'completed', label: '医嘱已停用', color: '#9a3412', bg: '#ffedd5', border: '#fed7aa' };
  }
  if (s === 'on_hold') {
    return { kind: 'on_hold', label: '医嘱暂停', color: '#854d0e', bg: '#fef3c7', border: '#fde68a' };
  }
  if (s === 'active') {
    return { kind: 'active', label: '医嘱执行中', color: '#166534', bg: '#dcfce7', border: '#bbf7d0' };
  }
  return null;
}

function riskTone(level?: string) {
  if (level === 'high' || level === 'critical') return '#dc2626';
  if (level === 'medium') return '#d97706';
  if (level === 'low') return '#2563eb';
  return '#16a34a';
}

function findingRiskLabel(finding: PpiFinding) {
  const level = finding.level;
  if (level === 'high' || level === 'critical') return { text: '高', color: '#dc2626' };
  if (level === 'medium') return { text: '中', color: '#d97706' };
  if (level === 'low') return { text: '低', color: '#2563eb' };
  const title = `${finding.title ?? ''}${finding.detail ?? ''}`;
  if (title.includes('需复核') || title.includes('未匹配') || title.includes('不建议')) {
    return { text: '需复核', color: '#d97706' };
  }
  return { text: '正常', color: '#16a34a' };
}

function sseDataBlocks(chunk: string) {
  return chunk
    .split('\n')
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.slice(5).trimStart())
    .join('\n');
}

function numericCursorId(id: unknown) {
  const n = Number(String(id ?? '').replace(/^\D+/, ''));
  return Number.isFinite(n) ? n : 0;
}

function isFreshTimestamp(raw: unknown, since: number) {
  if (!raw) return false;
  const ts = new Date(String(raw)).getTime();
  return Number.isFinite(ts) && ts >= since;
}

function isOpenTodoStatus(status?: string) {
  return !['completed', 'dismissed', 'closed', 'handled', 'archived', 'approved', 'rejected', 'amendment_requested']
    .includes(String(status ?? 'pending'));
}

const terminalPpiWorkflowStatuses = new Set(['service_recorded', 'fee_ready', 'his_written', 'evidence_archived']);

function isTerminalPpiWorkflow(workflow?: { workflowStatus?: string; evidenceHash?: string; serviceRecordJson?: string } | null) {
  if (!workflow) return false;
  return terminalPpiWorkflowStatuses.has(String(workflow.workflowStatus ?? ''))
    || Boolean(workflow.evidenceHash)
    || hasMeaningfulJson(workflow.serviceRecordJson);
}

async function isActionablePrescriptionTask(task: TodoTask) {
  if (task.type !== 'prescription_review' || !isOpenTodoStatus(task.status)) return false;
  try {
    const detail = await prescriptionApi.ppiWorkflow(task.id);
    const status = String(detail.workflow?.workflowStatus ?? '');
    if (isTerminalPpiWorkflow(detail.workflow)) return false;
    return status === 'skill_completed' || status === 'skill_failed';
  } catch {
    return false;
  }
}

function latestOpenPrescriptionTask(tasks: TodoTask[]) {
  return tasks
    .filter((task) => task.type === 'prescription_review' && isOpenTodoStatus(task.status))
    .sort((a, b) => dayjs(b.createdAt).valueOf() - dayjs(a.createdAt).valueOf())[0];
}

async function latestActionablePrescriptionTask(tasks: TodoTask[]) {
  const candidates = tasks
    .filter((task) => task.type === 'prescription_review' && isOpenTodoStatus(task.status))
    .sort((a, b) => dayjs(b.createdAt).valueOf() - dayjs(a.createdAt).valueOf());
  for (const task of candidates) {
    if (await isActionablePrescriptionTask(task)) return task;
  }
  return undefined;
}

function pendingAlertPatientLine(task: TodoTask) {
  return [
    task.patientName || '患者',
    task.bedNo,
    task.deptName,
  ].filter(Boolean).join(' · ');
}

function pendingAlertAiConclusion(task: TodoTask) {
  const text = String(task.description ?? '').trim();
  if (text && text !== task.title) return text;
  return 'PPI-Single 已完成初筛，请药师确认结论。';
}

function buildPrescriptionTaskMessage(task: TodoTask): MessageItem {
  const patientLine = pendingAlertPatientLine(task);
  return {
    id: `task:${task.id}`,
    category: 'task',
    priority: task.riskLevel === 'high' ? 'high' : 'normal',
    status: 'unread',
    title: '药师审方提醒',
    summary: `${patientLine ? `${patientLine} · ` : ''}${task.title}`,
    body: pendingAlertAiConclusion(task),
    sender: { name: '院内审方系统' },
    sentAt: task.createdAt || new Date().toISOString(),
    related: [
      {
        type: 'prescription_review',
        id: task.id,
        label: 'PPI 审方待办',
        link: `/dashboard?task=${task.id}`,
      },
    ],
    actionLabel: '进入审方',
  };
}

function relatedPrescriptionReviewId(msg: MessageItem) {
  return msg.related?.find((r) => r.type === 'prescription_review')?.id;
}

function isAlertForOpenPrescriptionTask(msg: MessageItem, tasks: TodoTask[]) {
  const reviewId = relatedPrescriptionReviewId(msg);
  if (reviewId == null) return false;
  const task = tasks.find((t) => sameId(t.id, reviewId));
  return task?.type === 'prescription_review' && isOpenTodoStatus(task.status);
}

// 拖动条
function Resizer({ onDrag }: { onDrag: (dx: number) => void }) {
  const dragging = useRef(false);
  const startX = useRef(0);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!dragging.current) return;
      onDrag(e.clientX - startX.current);
      startX.current = e.clientX;
    };
    const onUp = () => { dragging.current = false; document.body.style.cursor = ''; document.body.style.userSelect = ''; };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
  }, [onDrag]);

  return (
    <div
      onMouseDown={(e) => {
        dragging.current = true; startX.current = e.clientX;
        document.body.style.cursor = 'col-resize'; document.body.style.userSelect = 'none';
      }}
      style={{
        width: 4, flexShrink: 0, cursor: 'col-resize',
        background: 'transparent', position: 'relative', zIndex: 10,
      }}
      className="col-resizer"
    />
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const role = useCurrentRole();

  // L3 工作台 - 后端待办与汇总
  const { data: todoPage, refetch: refetchTodoTasks } = useApiQuery(['workbench', 'todo-tasks'], () => taskApi.list({ size: 200 }));
  useApiQuery(['workbench', 'dashboard-summary'], () => dashboardApi.summary());
  const { data: quickCounts } = useApiQuery(['workbench', 'quick-counts'], () => dashboardApi.quickCounts());

  const todoTasks = todoPage?.items ?? [];

  // 角色变化时重置默认 bucket / filter
  const [bucketKey, setBucketKey] = useState(role.defaultBucket);
  const [riskFilter, setRiskFilter] = useState<string[]>(role.defaultRiskFilter ?? []);
  const [originFilter, setOriginFilter] = useState<string | null>(null);  // 归属来源过滤（单选）
  const [search, setSearch] = useState('');
  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs]>([dayjs().startOf('day'), dayjs().endOf('day')]);
  const [selectedId, setSelectedId] = useState<number | null>(todoTasks[0]?.id ?? null);
  const [retainedCompletedTask, setRetainedCompletedTask] = useState<TodoTask | null>(null);
  const [taskListView, setTaskListView] = useState<TaskListView>('active');

  // L4 患者档案 - 右栏跟左侧选中卡片联动（按选中任务的 patientMrn 拉档案）
  // 之前 hardcode 用 todoTasks[0]，导致点击其他卡片右侧不更新 — 用户截图反复出现。
  const selectedTaskForPatient = selectedId == null
    ? todoTasks[0]
    : (todoTasks.find((t) => sameId(t.id, selectedId))
      ?? (sameId(retainedCompletedTask?.id, selectedId) ? retainedCompletedTask : undefined)
      ?? todoTasks[0]);
  const selectedPatientMrn = selectedTaskForPatient?.patientMrn ?? null;
  const { data: detailedPatientData, refetch: refetchDetailedPatient } = useApiQuery(
    ['cdr', 'patient-by-mrn', selectedPatientMrn],
    async () => {
      if (!selectedPatientMrn) return null;
      const page = await patientApi.list({ q: selectedPatientMrn, page: 1, size: 1 });
      const first = page.items?.[0];
      return first ? await patientApi.detail(first.id) : null;
    },
    { enabled: selectedPatientMrn != null },
  );
  const patientHasData = detailedPatientData != null;
  const detailedPatient = detailedPatientData ?? mockDetailedPatientStub;
  const [leftW, setLeftW] = useState(132);
  const [centerW, setCenterW] = useState(246);

  // 右栏详情 tab + Header auto-hide
  const bodyScrollRef = useRef<HTMLDivElement>(null);
  const [detailTab, setDetailTab] = useState('core');
  const [activePpiStep, setActivePpiStep] = useState<string | null>(null);
  const chromeHidden = useUiStore((s) => s.chromeHidden);
  const setChromeHidden = useUiStore((s) => s.setChromeHidden);
  const authToken = useAuthStore((s) => s.token);
  const notifiedMessageIds = useRef<Set<string>>(new Set());
  const notifiedReviewIds = useRef<Set<string>>(new Set());
  const dismissedAlertIds = useRef<Set<string>>(new Set());
  const dismissedReviewIds = useRef<Set<string>>(new Set());
  const autoRetryPpiFailedRef = useRef<Set<number>>(new Set());
  const messageCursorRef = useRef<number | null>(null);
  const taskCursorRef = useRef<number | null>(null);
  const activeTaskQueryRef = useRef<string | null>(null);
  const explicitTaskNavigationRef = useRef<string | null>(null);
  const initialLatestTaskPromptedRef = useRef(false);
  const [pendingAlerts, setPendingAlerts] = useState<MessageItem[]>([]);
  const [pendingAlertIndex, setPendingAlertIndex] = useState(0);
  const [openingAlertId, setOpeningAlertId] = useState<string | null>(null);
  const [suppressAutoSelect, setSuppressAutoSelect] = useState(false);

  const rememberDismissedAlert = (msg: MessageItem) => {
    dismissedAlertIds.current.add(String(msg.id));
    const reviewId = relatedPrescriptionReviewId(msg);
    if (reviewId != null) dismissedReviewIds.current.add(String(reviewId));
  };

  // 患者档案：住院日 / 区间过滤
  const [selectedDay, setSelectedDay] = useState<'all' | number>('all');
  const [archiveDateRange, setArchiveDateRange] = useState<[Dayjs, Dayjs] | null>(null);

  // 住院日历：D1 = 入院日，...DN = 当前日
  // 跟着选中患者重算 — 之前 deps=[] 导致 admissionDate 永远是首次 mount 的患者
  const admissionDate = useMemo(() => new Date(detailedPatient.admittedAt), [detailedPatient.admittedAt]);
  const totalDays = Math.max(
    1,
    detailedPatient.lengthOfStayDays,
    dayjs().startOf('day').diff(dayjs(admissionDate).startOf('day'), 'day') + 1,
    ...(detailedPatient.medications ?? [])
      .map((m) => m.startedAt ? dayjs(m.startedAt).startOf('day').diff(dayjs(admissionDate).startOf('day'), 'day') + 1 : 1),
  );
  const days = useMemo(() => Array.from({ length: totalDays }, (_, i) => {
    const d = new Date(admissionDate);
    d.setDate(admissionDate.getDate() + i);
    const dateStr = d.toISOString().slice(0, 10);
    return { day: i + 1, date: dateStr, label: `${d.getMonth() + 1}/${d.getDate()}` };
  }), [admissionDate, totalDays]);

  // 当前过滤范围 [from, to]（YYYY-MM-DD 字符串）
  const archiveFilterRange: [string, string] | null = useMemo(() => {
    if (archiveDateRange) return [archiveDateRange[0].format('YYYY-MM-DD'), archiveDateRange[1].format('YYYY-MM-DD')];
    if (selectedDay !== 'all') {
      const d = days[selectedDay - 1]?.date;
      return d ? [d, d] : null;
    }
    return null;
  }, [archiveDateRange, selectedDay, days]);

  const inArchiveRange = (iso?: string) => {
    if (!iso || !archiveFilterRange) return false;
    const d = iso.slice(0, 10);
    return d >= archiveFilterRange[0] && d <= archiveFilterRange[1];
  };

  // 过滤后的时间序列数据
  const filteredArchiveMeds = useMemo(() => {
    if (!archiveFilterRange) return (detailedPatient.medications ?? []).filter((m) => !m.stoppedAt);
    return (detailedPatient.medications ?? []).filter((m) => {
      const started = m.startedAt?.slice(0, 10);
      const stopped = m.stoppedAt?.slice(0, 10);
      return started <= archiveFilterRange[1] && (!stopped || stopped >= archiveFilterRange[0]);
    });
  }, [archiveFilterRange]);
  const filteredArchiveLabs = useMemo(() => (
    !archiveFilterRange ? (detailedPatient.labResults ?? []) : (detailedPatient.labResults ?? []).filter((p) => inArchiveRange(p.measuredAt))
  ), [archiveFilterRange]);
  const filteredArchiveMicro = useMemo(() => (
    !archiveFilterRange ? (detailedPatient.microbiology ?? []) : (detailedPatient.microbiology ?? []).filter((m) => inArchiveRange(m.collectedAt))
  ), [archiveFilterRange]);
  const filteredArchiveImaging = useMemo(() => (
    !archiveFilterRange ? (detailedPatient.imagings ?? []) : (detailedPatient.imagings ?? []).filter((img) => inArchiveRange(img.examinedAt))
  ), [archiveFilterRange]);
  const filteredArchiveNotes = useMemo(() => (
    !archiveFilterRange ? (detailedPatient.progressNotes ?? []) : (detailedPatient.progressNotes ?? []).filter((n) => inArchiveRange(n.date))
  ), [archiveFilterRange]);
  const filteredArchiveIO = useMemo(() => (
    !archiveFilterRange ? (detailedPatient.intakeOutput ?? []) : (detailedPatient.intakeOutput ?? []).filter((io) => inArchiveRange(io.date))
  ), [archiveFilterRange]);

  useEffect(() => {
    activeTaskQueryRef.current = new URLSearchParams(location.search).get('task');
  }, [location.search]);

  useEffect(() => {
    setBucketKey(role.defaultBucket);
    setRiskFilter(role.defaultRiskFilter ?? []);
  }, [role.id]);

  useEffect(() => {
    bodyScrollRef.current?.scrollTo({ top: 0 });
  }, [detailTab, selectedId]);

  useEffect(() => {
    const taskId = new URLSearchParams(location.search).get('task');
    if (!taskId) return;
    const numericId = Number(taskId);
    let cancelled = false;
    void (async () => {
      const matched = todoTasks.find((t) => (
        String(t.id) === taskId || (Number.isFinite(numericId) && t.id === numericId)
      )) ?? await buildTodoTaskFromReview(taskId);
      if (!matched || cancelled) return;
      let target = matched;
      if (explicitTaskNavigationRef.current === taskId) {
        explicitTaskNavigationRef.current = null;
      } else {
        target = await latestActionablePrescriptionTask(todoTasks) ?? matched;
      }
      setBucketKey('review');
      setTaskListView('active');
      setSuppressAutoSelect(false);
      setRetainedCompletedTask(target);
      setSelectedId(target.id);
      setDetailTab('core');
      setActivePpiStep('skill');
      setSelectedDay('all');
      setArchiveDateRange(null);
      if (!sameId(target.id, matched.id)) {
        navigate(`/dashboard?task=${target.id}`, { replace: true });
        return;
      }

      if (target.type === 'prescription_review' && isOpenTodoStatus(target.status)) {
        let terminal = false;
        try {
          const detail = await prescriptionApi.ppiWorkflow(target.id);
          terminal = isTerminalPpiWorkflow(detail.workflow);
        } catch {
          terminal = false;
        }
        if (!terminal) {
          initialLatestTaskPromptedRef.current = true;
          setPendingAlerts((items) => items.filter((msg) => !sameId(relatedPrescriptionReviewId(msg), target.id)));
          return;
        }
      }
    })();
    return () => { cancelled = true; };
  }, [location.search, todoTasks]);

  useEffect(() => {
    setPendingAlertIndex((idx) => Math.min(idx, Math.max(pendingAlerts.length - 1, 0)));
  }, [pendingAlerts.length]);

  useEffect(() => {
    if (todoTasks.length === 0) return;
    setPendingAlerts((items) => items.filter((msg) => isAlertForOpenPrescriptionTask(msg, todoTasks)));
  }, [todoTasks]);

  useEffect(() => {
    if (retainedCompletedTask && selectedId !== retainedCompletedTask.id) {
      setRetainedCompletedTask(null);
    }
  }, [retainedCompletedTask, selectedId]);

  useEffect(() => {
    if (!authToken || initialLatestTaskPromptedRef.current || todoTasks.length === 0) return;
    const taskId = new URLSearchParams(location.search).get('task');
    if (taskId) return;
    let cancelled = false;
    void (async () => {
      const latest = await latestActionablePrescriptionTask(todoTasks);
      if (latest) {
        if (cancelled) return;
        initialLatestTaskPromptedRef.current = true;
        setBucketKey('review');
        setTaskListView('active');
        setSuppressAutoSelect(false);
        setRetainedCompletedTask(latest);
        setSelectedId(latest.id);
        setDetailTab('core');
        setActivePpiStep('skill');
        setSelectedDay('all');
        setArchiveDateRange(null);
        navigate('/dashboard', { replace: true });
        const msg = buildPrescriptionTaskMessage(latest);
        notifiedMessageIds.current.add(String(msg.id));
        notifiedReviewIds.current.add(String(latest.id));
        setPendingAlerts((items) => items.some((x) => x.id === msg.id) ? items : [msg, ...items].slice(0, 5));
        return;
      }
      initialLatestTaskPromptedRef.current = true;
    })();
    return () => { cancelled = true; };
  }, [authToken, todoTasks, location.search, navigate]);

  useEffect(() => {
    if (!authToken) return;
    const controller = new AbortController();
    let retryTimer: number | undefined;
    let pollTimer: number | undefined;
    let taskPollTimer: number | undefined;
    let closed = false;
    const startedAt = Date.now() - 2 * 60 * 60_000;

    const handleMessage = async (msg: MessageItem) => {
      if (activeTaskQueryRef.current) return;
      const id = String(msg?.id ?? '');
      if (!id || notifiedMessageIds.current.has(id)) return;
      if (msg.category !== 'task') return;
      const review = msg.related?.find((r) => r.type === 'prescription_review');
      if (!review) return;
      const reviewId = String(review.id);
      if (notifiedReviewIds.current.has(reviewId) || dismissedAlertIds.current.has(id) || dismissedReviewIds.current.has(reviewId)) return;
      const refreshed = await refetchTodoTasks();
      let task = (refreshed.data?.items ?? []).find((t) => sameId(t.id, reviewId));
      if (!task) task = await buildTodoTaskFromReview(reviewId);
      if (!task) return;
      if (!(await isActionablePrescriptionTask(task))) {
        notifiedMessageIds.current.add(id);
        notifiedReviewIds.current.add(reviewId);
        return;
      }
      notifiedMessageIds.current.add(id);
      notifiedReviewIds.current.add(reviewId);
      const taskMessage = buildPrescriptionTaskMessage(task);
      if (dismissedAlertIds.current.has(String(taskMessage.id)) || dismissedReviewIds.current.has(String(task.id))) return;
      setPendingAlerts((items) => (
        items.some((x) => x.id === taskMessage.id)
          ? items.map((x) => x.id === taskMessage.id ? taskMessage : x)
          : [taskMessage, ...items].slice(0, 5)
      ));
    };

    const pollRecentMessages = async () => {
      try {
        const page = await messagesApi.list({ category: 'task', status: 'unread', page: 1, size: 12 });
        const items = page.items ?? [];
        const maxId = items.reduce((max, msg) => Math.max(max, numericCursorId(msg.id)), 0);
        if (messageCursorRef.current == null) {
          messageCursorRef.current = maxId;
          const recent = items
            .filter((msg) => isFreshTimestamp(msg.sentAt, startedAt))
            .sort((a, b) => numericCursorId(a.id) - numericCursorId(b.id));
          for (const msg of recent) await handleMessage(msg);
          return;
        }
        const cursor = messageCursorRef.current;
        messageCursorRef.current = Math.max(cursor, maxId);
        const fresh = items
          .filter((msg) => numericCursorId(msg.id) > cursor)
          .sort((a, b) => numericCursorId(a.id) - numericCursorId(b.id));
        for (const msg of fresh) await handleMessage(msg);
      } catch {
        /* SSE 为主，消息轮询只是兜底 */
      }
    };

    const pollFreshTasks = async () => {
      try {
        const page = await taskApi.list({ page: 1, size: 200 });
        const items = (page.items ?? [])
          .filter((task) => task.type === 'prescription_review' && isOpenTodoStatus(task.status));
        const maxId = items.reduce((max, task) => Math.max(max, numericCursorId(task.id)), 0);
        if (taskCursorRef.current == null) {
          taskCursorRef.current = maxId;
          const recent = items
            .filter((task) => isFreshTimestamp(task.createdAt, startedAt))
            .sort((a, b) => numericCursorId(a.id) - numericCursorId(b.id));
          if (recent.length > 0) await refetchTodoTasks();
          for (const task of recent) await handleMessage(buildPrescriptionTaskMessage(task));
          return;
        }
        const cursor = taskCursorRef.current;
        taskCursorRef.current = Math.max(cursor, maxId);
        const fresh = items
          .filter((task) => numericCursorId(task.id) > cursor)
          .sort((a, b) => numericCursorId(a.id) - numericCursorId(b.id));
        if (fresh.length > 0) await refetchTodoTasks();
        for (const task of fresh) await handleMessage(buildPrescriptionTaskMessage(task));
      } catch {
        /* 任务轮询兜底，不影响主页面 */
      }
    };

    const connect = async () => {
      try {
        const base = (import.meta.env.VITE_API_BASE || '').replace(/\/$/, '');
        const res = await fetch(`${base}/api/v1/message/stream`, {
          headers: { Authorization: `Bearer ${authToken}` },
          signal: controller.signal,
        });
        if (!res.ok || !res.body) throw new Error(`stream ${res.status}`);
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        while (!closed) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const blocks = buffer.split('\n\n');
          buffer = blocks.pop() ?? '';
          for (const block of blocks) {
            const data = sseDataBlocks(block);
            if (!data || data === '{"ok":true}') continue;
            try {
              await handleMessage(JSON.parse(data) as MessageItem);
            } catch {
              /* ignore malformed SSE payload */
            }
          }
        }
      } catch {
        if (!closed) retryTimer = window.setTimeout(connect, 1500);
      }
    };

    connect();
    void pollRecentMessages();
    void pollFreshTasks();
    pollTimer = window.setInterval(pollRecentMessages, 300);
    taskPollTimer = window.setInterval(pollFreshTasks, 350);
    return () => {
      closed = true;
      controller.abort();
      if (retryTimer) window.clearTimeout(retryTimer);
      if (pollTimer) window.clearInterval(pollTimer);
      if (taskPollTimer) window.clearInterval(taskPollTimer);
    };
  }, [authToken, refetchTodoTasks]);

  // 右栏滚动 → 收起 / 展开 顶部 Header
  useEffect(() => {
    const root = bodyScrollRef.current;
    if (!root) return;
    const onScroll = () => {
      const top = root.scrollTop;
      const hidden = useUiStore.getState().chromeHidden;
      if (top > 80 && !hidden) setChromeHidden(true);
      else if (top < 30 && hidden) setChromeHidden(false);
    };
    root.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      root.removeEventListener('scroll', onScroll);
      setChromeHidden(false);
    };
  }, [setChromeHidden, selectedId, detailTab, patientHasData]);

  const bucket = buckets.find((b) => b.key === bucketKey) ?? buckets[0];
  const isTaskArchived = (t: TodoTask) => String(t.status ?? '') === 'archived';
  const isTaskClosed = (t: TodoTask) => !isTaskArchived(t) && [
    'completed',
    'dismissed',
    'closed',
    'handled',
    'approved',
    'rejected',
    'amendment_requested',
  ].includes(String(t.status ?? ''));
  const taskDateLabel = (createdAt?: string) => {
    const d = dayjs(createdAt);
    if (!d.isValid()) return '日期未知';
    if (d.isSame(dayjs(), 'day')) return `今天 ${d.format('M/D')}`;
    if (d.isSame(dayjs().subtract(1, 'day'), 'day')) return `昨天 ${d.format('M/D')}`;
    return d.format('M/D');
  };
  const archiveTask = async (task: TodoTask) => {
    await taskApi.archive(task);
    if (selectedId === task.id) setSelectedId(null);
    await refetchTodoTasks();
    message.success('已归档');
  };
  const restoreTask = async (task: TodoTask) => {
    await taskApi.restore(task);
    await refetchTodoTasks();
    message.success('已恢复到待办列表');
  };

  const checkLatestTaskNow = async () => {
    const refreshed = await refetchTodoTasks();
    const items = refreshed.data?.items ?? [];
    const candidates = items
      .filter((task) => task.type === 'prescription_review' && isOpenTodoStatus(task.status) && !isTaskArchived(task))
      .sort((a, b) => dayjs(b.createdAt).valueOf() - dayjs(a.createdAt).valueOf());
    let latest: TodoTask | undefined;
    for (const task of candidates) {
      if (await isActionablePrescriptionTask(task)) {
        latest = task;
        break;
      }
    }
    if (!latest) {
      message.info('当前没有待处理审方任务');
      return;
    }
    setBucketKey('review');
    setTaskListView('active');
    setSuppressAutoSelect(false);
    setRetainedCompletedTask(latest);
    setSelectedId(latest.id);
    setDetailTab('core');
    setActivePpiStep('skill');
    setSelectedDay('all');
    setArchiveDateRange(null);
    const msg = buildPrescriptionTaskMessage(latest);
    notifiedMessageIds.current.add(String(msg.id));
    notifiedReviewIds.current.add(String(latest.id));
    dismissedAlertIds.current.delete(String(msg.id));
    dismissedReviewIds.current.delete(String(latest.id));
    setPendingAlerts((items) => items.some((x) => x.id === msg.id) ? items : [msg, ...items].slice(0, 5));
    navigate('/dashboard', { replace: true });
    message.success('已发现最新审方提醒');
  };

  const filtered = useMemo(() => {
    return todoTasks
      .filter((t) => bucket.types == null || bucket.types.includes(t.type))
      .filter((t) => {
        const archived = isTaskArchived(t);
        const closed = isTaskClosed(t);
        if (taskListView === 'archived') return archived;
        if (taskListView === 'done') return !archived && closed;
        if (taskListView === 'all') return true;
        return !archived && !closed;
      })
      .filter((t) => riskFilter.length === 0 || (t.riskLevel && riskFilter.includes(t.riskLevel)))
      .filter((t) => {
        if (!originFilter) return true;
        return (t.origins ?? []).some((o) => `${o.type}|${o.label}` === originFilter);
      })
      .filter((t) => {
        if (!search) return true;
        const s = search.toLowerCase();
        return t.title.toLowerCase().includes(s)
          || (t.patientName ?? '').toLowerCase().includes(s)
          || (t.bedNo ?? '').includes(search);
      })
      .sort((a, b) => {
        const da = dayjs(a.createdAt).valueOf();
        const db = dayjs(b.createdAt).valueOf();
        if (da !== db) return db - da;
        const sa = slaText(a.slaDueAt)?.mins ?? Infinity;
        const sb = slaText(b.slaDueAt)?.mins ?? Infinity;
        return sa - sb;
      });
  }, [todoTasks, bucketKey, taskListView, riskFilter, originFilter, search]);

  const groupedFiltered = useMemo(() => {
    const groups: { key: string; label: string; items: TodoTask[] }[] = [];
    const byKey = new Map<string, { key: string; label: string; items: TodoTask[] }>();
    filtered.forEach((task) => {
      const d = dayjs(task.createdAt);
      const key = d.isValid() ? d.format('YYYY-MM-DD') : 'unknown';
      const label = taskDateLabel(task.createdAt);
      const existing = byKey.get(key);
      if (existing) existing.items.push(task);
      else {
        const group = { key, label, items: [task] };
        byKey.set(key, group);
        groups.push(group);
      }
    });
    return groups;
  }, [filtered]);

  const selectedFromTasks = selectedId == null ? undefined : todoTasks.find((t) => sameId(t.id, selectedId));
  const selected = selectedFromTasks
    ?? (retainedCompletedTask && sameId(retainedCompletedTask.id, selectedId) ? retainedCompletedTask : undefined)
    ?? (suppressAutoSelect ? undefined : (filtered[0] ?? todoTasks[0]));
  const isPrescriptionReview = selected?.type === 'prescription_review';
  const {
    data: ppiWorkflow,
    refetch: refetchPpiWorkflow,
    isLoading: ppiWorkflowLoading,
    isFetching: ppiWorkflowFetching,
  } = useApiQuery(
    ['workbench', 'ppi-workflow', selected?.id],
    () => prescriptionApi.ppiWorkflow(selected!.id),
    { enabled: Boolean(selected?.id && isPrescriptionReview) },
  );
  const [decisionNote, setDecisionNote] = useState('');
  const [workflowBusy, setWorkflowBusy] = useState<string | null>(null);
  const [summaryPreviewOpen, setSummaryPreviewOpen] = useState(false);

  useEffect(() => {
    if (isPrescriptionReview) {
      setActivePpiStep('skill');
    } else {
      setActivePpiStep(null);
    }
  }, [isPrescriptionReview, selected?.id]);

  useEffect(() => {
    if (selected?.id && selectedPatientMrn) void refetchDetailedPatient();
  }, [selected?.id, selectedPatientMrn, refetchDetailedPatient]);

  const workflow = ppiWorkflow?.workflow;
  const ppiFindings = parseJson<PpiFinding[]>(workflow?.ppiFindingsJson, []);
  const ppiSkillFailed = workflow?.workflowStatus === 'skill_failed'
    || ppiFindings.some((finding) => finding.severity === 'external_error');
  const ppiHasSkillResult = ppiFindings.length > 0 && !ppiSkillFailed;
  const ppiWorkflowPending = Boolean(
    isPrescriptionReview
    && (ppiWorkflowLoading || (ppiWorkflowFetching && !ppiWorkflow))
  );
  const ppiWorkflowGenerating = Boolean(
    isPrescriptionReview
    && !ppiHasSkillResult
    && ['triggered', 'skill_running'].includes(String(workflow?.workflowStatus ?? ''))
  );
  const ppiAiResultLoading = ppiWorkflowPending || ppiWorkflowGenerating || workflowBusy === 'run';

  useEffect(() => {
    if (!selected?.id || !isTerminalPpiWorkflow(workflow)) return;
    setPendingAlerts((items) => items.filter((msg) => !sameId(relatedPrescriptionReviewId(msg), selected.id)));
  }, [selected?.id, workflow?.workflowStatus, workflow?.evidenceHash, workflow?.serviceRecordJson]);

  useEffect(() => {
    if (!isPrescriptionReview || !selected?.id || !ppiWorkflowGenerating) return;
    const timer = window.setInterval(() => {
      void refetchPpiWorkflow();
    }, 900);
    return () => window.clearInterval(timer);
  }, [isPrescriptionReview, selected?.id, ppiWorkflowGenerating, refetchPpiWorkflow]);

  useEffect(() => {
    if (!isPrescriptionReview || !selected?.id || !ppiSkillFailed) return;
    if (autoRetryPpiFailedRef.current.has(selected.id)) return;
    autoRetryPpiFailedRef.current.add(selected.id);
    setWorkflowBusy('run');
    prescriptionApi.runPpiSkill(selected.id)
      .then(() => refetchPpiWorkflow())
      .catch(() => undefined)
      .finally(() => {
        setWorkflowBusy((busy) => (busy === 'run' ? null : busy));
      });
  }, [isPrescriptionReview, selected?.id, ppiSkillFailed, refetchPpiWorkflow]);

  const primaryDiagnosis = (detailedPatient.currentDiagnoses ?? []).find((d) => d.primary)
    ?? (detailedPatient.currentDiagnoses ?? [])[0];
  const matchesSelectedOrderTitle = (m: any) => {
    const taskTitle = (selected?.title ?? '').trim();
    if (!taskTitle) return false;
    const drug = (m?.drug ?? '').trim();
    return drug === taskTitle || taskTitle.includes(drug) || drug.includes(taskTitle);
  };
  const selectedMedicationRequestId = selected?.medicationRequestId == null ? null : String(selected.medicationRequestId);
  const selectedMedicationStatus = medicationStatusInfo(
    selected?.medicationStatus,
    selected?.medicationEndedAt,
    selected?.medicationDeletedAt,
  );
  const selectedOrderMeds = (() => {
    const allMeds = detailedPatient.medications ?? [];
    const activeMeds = allMeds.filter((m) => !m.stoppedAt && !m.deletedAt && !['completed', 'cancelled'].includes(String(m.status ?? 'active')));
    if (selectedMedicationRequestId) {
      const exact = allMeds.filter((m) => String(m.id) === selectedMedicationRequestId);
      if (exact.length > 0) return exact;
    }
    return activeMeds
      .filter(matchesSelectedOrderTitle)
      .sort((a, b) => {
        const at = a.startedAt ? new Date(a.startedAt).getTime() : 0;
        const bt = b.startedAt ? new Date(b.startedAt).getTime() : 0;
        return bt - at;
      })
      .slice(0, 1);
  })();
  const isSelectedOrderMed = (m: any) => selectedOrderMeds.some((x) => String(x.id) === String(m?.id));
  const displayArchiveMeds = useMemo(() => {
    return [...selectedOrderMeds, ...filteredArchiveMeds]
      .filter((m, i, arr) => arr.findIndex((x) => x.id === m.id || (x.drug === m.drug && x.startedAt === m.startedAt)) === i)
      .sort((a, b) => {
      const ar = isSelectedOrderMed(a) ? 0 : 1;
      const br = isSelectedOrderMed(b) ? 0 : 1;
      if (ar !== br) return ar - br;
      const at = a.startedAt ? new Date(a.startedAt).getTime() : 0;
      const bt = b.startedAt ? new Date(b.startedAt).getTime() : 0;
      return bt - at;
    });
  }, [selectedOrderMeds, filteredArchiveMeds, selected?.title]);

  // 主任角色走 dashboard 模式（所有 hooks 之后才能 early return）
  if (role.layoutMode === 'dashboard') return <DirectorDashboard />;

  const highlightedMeds = filteredArchiveMeds.filter((m) => m.isHighRisk || m.aiFlag === 'high');
  const coreMeds = [
    ...selectedOrderMeds,
    ...highlightedMeds,
    ...filteredArchiveMeds,
  ].filter((m, i, arr) => arr.findIndex((x) => x.id === m.id || (x.drug === m.drug && x.startedAt === m.startedAt)) === i).slice(0, 5);
  const ppiServiceRecord = parseJson<Record<string, any>>(workflow?.serviceRecordJson, {});
  const ppiFeeCandidate = parseJson<Record<string, any>>(workflow?.feeCandidateJson, {});
  const ppiHisWriteback = parseJson<Record<string, any>>(workflow?.hisWritebackJson, {});
  const ppiEvidenceBundle = parseJson<Record<string, any>>(workflow?.evidenceBundleJson, {});
  const ppiSummaryReport = (ppiEvidenceBundle.summaryReport ?? {}) as Record<string, any>;
  const ppiEvidenceBasis = (Array.isArray(ppiEvidenceBundle.evidenceBasis) ? ppiEvidenceBundle.evidenceBasis : []) as EvidenceSource[];
  const ppiSignatureRecords = (Array.isArray(ppiEvidenceBundle.signatureRecords) ? ppiEvidenceBundle.signatureRecords : []) as Record<string, any>[];
  const selectedPpiFinding = ppiFindings[0];
  const ppiFindingEvidenceSources = ppiFindings.flatMap((f) => {
    const sources = Array.isArray(f.evidenceSources) && f.evidenceSources.length > 0 ? f.evidenceSources : usableEvidenceSources(f.evidence);
    return sources.filter(hasUsableEvidenceSource);
  });
  const hasGuidelineEvidence = ppiFindingEvidenceSources.some((e) => ['guideline', 'literature'].includes(String(e.basisType)) || String(e.category ?? '').includes('指南'));
  const hasDrugLabelEvidence = ppiFindingEvidenceSources.some((e) => String(e.basisType) === 'drug_label' || String(e.category ?? '').includes('说明书'));
  const ppiFallbackEvidenceBasis: EvidenceSource[] = [
    ...ppiFindingEvidenceSources,
    {
      basisType: 'patient_snapshot',
      category: '本患者资料',
      sourceName: '当前医嘱/诊断/过敏快照',
      title: '患者资料快照',
      quote: '证据包生成后固化为 04_患者资料快照.json，包含本次判断使用的患者资料和医嘱。',
      status: ppiFindingEvidenceSources.length > 0 ? 'recorded' : 'pending_or_missing',
      file: '04_患者资料快照.json',
    },
    ...(!hasDrugLabelEvidence ? [{
      basisType: 'drug_label',
      category: '药品说明书',
      sourceName: '医院药品说明书库',
      title: 'PPI 适应证、禁忌、用法用量与特殊人群用药条款',
      quote: '尚未绑定院方确认版说明书；绑定后这里会展示可核验条款。',
      status: 'not_linked',
      file: '10_依据来源清单.json',
    }] : []),
    ...(!hasGuidelineEvidence ? [{
      basisType: 'guideline',
      category: '指南/文献',
      sourceName: 'PPI 相关指南/共识/文献库',
      title: 'PPI 适应证、预防性使用、疗程和停药时机',
      quote: '尚未绑定院方确认版指南或文献；绑定后这里会展示可核验引用。',
      status: 'not_linked',
      file: '10_依据来源清单.json',
    }] : []),
  ];
  const ppiVisibleEvidenceBasis: EvidenceSource[] = ppiEvidenceBasis.length > 0 ? ppiEvidenceBasis.filter(hasUsableEvidenceSource) : ppiFallbackEvidenceBasis;
  const ppiHasServiceRecord = Object.keys(ppiServiceRecord).length > 0;
  const ppiHasFeeCandidate = Object.keys(ppiFeeCandidate).length > 0;
  const ppiHasHisWriteback = Object.keys(ppiHisWriteback).length > 0;
  const ppiHasEvidence = Boolean(workflow?.evidenceHash ?? ppiEvidenceBundle.evidenceHash);
  const ppiOverallStatus = !ppiHasSkillResult
    ? workflowLabel(workflow?.workflowStatus)
    : !ppiHasServiceRecord
      ? 'AI 点评已完成，等待药师确认'
      : !ppiHasFeeCandidate
        ? '服务记录已生成，等待收费候选'
        : !ppiHasHisWriteback
          ? '收费候选已生成，等待 HIS 回写'
          : !ppiHasEvidence
            ? 'HIS 已回写，等待证据归档'
            : '闭环完成，证据包已归档';
  const reviewClosedByWorkflow = isPrescriptionReview && (ppiHasServiceRecord || ppiHasEvidence);
  const reviewDecisionClosed = reviewClosedByWorkflow || (selected?.status !== undefined && selected.status !== 'pending');
  const ppiAction = async (key: string, fn: () => Promise<unknown>, okText: string) => {
    if (!selected) return;
    setWorkflowBusy(key);
    try {
      await fn();
      message.success(okText);
      await refetchPpiWorkflow();
      await refetchTodoTasks();
    } finally {
      setWorkflowBusy(null);
    }
  };
  const downloadPpiEvidenceZip = async () => {
    if (!selected) return;
    setWorkflowBusy('download_zip');
    try {
      if (!ppiHasEvidence) await prescriptionApi.ppiEvidenceBundle(selected.id);
      await prescriptionApi.downloadPpiEvidenceZip(selected.id);
      message.success('证据 ZIP 已生成，包含总结报告');
      await refetchPpiWorkflow();
    } finally {
      setWorkflowBusy(null);
    }
  };
  const openPpiSummaryPreview = async () => {
    if (!selected) return;
    setWorkflowBusy('summary_preview');
    try {
      if (!ppiHasEvidence) await prescriptionApi.ppiEvidenceBundle(selected.id);
      await refetchPpiWorkflow();
      setActivePpiStep('evidence');
      setSummaryPreviewOpen(true);
    } finally {
      setWorkflowBusy(null);
    }
  };
  const ppiDecisionLabel = (action: 'approve' | 'amend' | 'reject') => {
    if (action === 'approve') return '采纳 AI 建议';
    if (action === 'amend') return '要求医生退改';
    return '不采纳 AI 建议';
  };
  const reviewDecisionLabel = (action: 'approve' | 'amend' | 'reject') => {
    if (isPrescriptionReview) return ppiDecisionLabel(action);
    if (action === 'approve') return '通过';
    if (action === 'amend') return '退改';
    return '驳回';
  };
  const completePpiLoopAfterDecision = async (reviewId: number, action: 'approve' | 'amend' | 'reject', note: string) => {
    if (!ppiHasSkillResult) await prescriptionApi.runPpiSkill(reviewId);
    const actionText = ppiDecisionLabel(action);
    const conclusion = note || `${actionText}：药师已核对 PPI-Single 点评结论，完成本次 PPI 合理用药服务确认。`;
    const advice = selectedPpiFinding?.recommendation ?? '请结合患者资料、医嘱和病程持续复核 PPI 适应证。';
    await prescriptionApi.createPpiServiceRecord(reviewId, { conclusion, advice, decision: action, reviewerNote: note });
    await prescriptionApi.createPpiFeeCandidate(reviewId);
  };
  const decide = async (action: 'approve' | 'amend' | 'reject') => {
    if (!selected) return;
    const reviewId = selected.id;
    const shouldCompletePpiLoop = isPrescriptionReview;
    setWorkflowBusy(action);
    try {
      const body = { note: decisionNote || 'PPI 药学点评已完成，详见服务记录与证据包。' };
      if (action === 'approve') await prescriptionApi.approve(reviewId, body);
      if (action === 'amend') await prescriptionApi.amend(reviewId, body);
      if (action === 'reject') await prescriptionApi.reject(reviewId, body);
      let loopOk = false;
      if (shouldCompletePpiLoop) {
        try {
          await completePpiLoopAfterDecision(reviewId, action, decisionNote);
          loopOk = true;
        } catch (err) {
          const errText = err instanceof Error ? err.message : String(err);
          message.warning(`审方决定已记录，PPI 留痕链路未全部完成：${errText}`);
        }
      }
      message.success(loopOk
        ? `${ppiDecisionLabel(action)}，已完成 PPI 留痕`
        : `${reviewDecisionLabel(action)}已记录`);
      if (shouldCompletePpiLoop) {
        notifiedReviewIds.current.add(String(reviewId));
        setRetainedCompletedTask({ ...selected, status: 'completed' });
        setPendingAlerts((items) => items.filter((msg) => !sameId(relatedPrescriptionReviewId(msg), reviewId)));
        setDetailTab('core');
        setActivePpiStep('evidence');
      }
      await refetchPpiWorkflow();
      await refetchTodoTasks();
      if (!shouldCompletePpiLoop) {
        const idx = filtered.findIndex((t) => t.id === selected.id);
        if (idx < filtered.length - 1) {
          setSuppressAutoSelect(false);
          setSelectedId(filtered[idx + 1].id);
        }
      }
      setDecisionNote('');
    } finally {
      setWorkflowBusy(null);
    }
  };

  const basicPanel = (
    <HisBox source="HIS" title="病案首页 / 入院信息">
      <HisGrid items={[
        { k: '姓名',     v: `${detailedPatient.name} (${detailedPatient.gender === 'male' ? '男' : '女'})`, bold: true },
        { k: '年龄',     v: `${detailedPatient.age} 岁` },
        { k: '病案号',   v: detailedPatient.mrn },
        { k: '住院号',   v: detailedPatient.hzNo ?? '—' },
        { k: '床位',     v: detailedPatient.bedNo },
        { k: '科室',     v: detailedPatient.deptName },
        { k: '主治',     v: detailedPatient.attendingPhysician ?? '—' },
        { k: '住院医师', v: detailedPatient.resident ?? '—' },
        { k: '入院日期', v: new Date(detailedPatient.admittedAt).toLocaleDateString('zh-CN') + ` · D${detailedPatient.lengthOfStayDays}` },
        { k: '入院途径', v: detailedPatient.admissionRoute ?? '—' },
        { k: '医保',     v: detailedPatient.insuranceType ?? '—' },
        { k: '紧急联系', v: detailedPatient.emergencyContact ? `${detailedPatient.emergencyContact.name} (${detailedPatient.emergencyContact.relation}) ${detailedPatient.emergencyContact.phone}` : '—', span: 2 },
      ]} />
    </HisBox>
  );

  const corePatientPanel = (
    <HisBox source={['HIS', 'EMR']} title="患者关键信息">
      <HisGrid items={[
        { k: '姓名',   v: `${detailedPatient.name} (${detailedPatient.gender === 'male' ? '男' : '女'} · ${detailedPatient.age} 岁)`, bold: true },
        { k: '床位',   v: `${detailedPatient.bedNo ?? '—'} · ${detailedPatient.deptName ?? '—'}`, bold: true },
        { k: '住院号', v: detailedPatient.hzNo ?? detailedPatient.mrn },
        { k: '住院日', v: `D${detailedPatient.lengthOfStayDays}` },
        { k: '主诊断', v: primaryDiagnosis?.name ?? detailedPatient.primaryDiagnosis ?? '—', danger: true, span: 2 },
        { k: '过敏',   v: (detailedPatient.allergyDetails ?? []).length > 0
          ? detailedPatient.allergyDetails!.map((a) => `${a.substance}${a.reaction ? `(${a.reaction})` : ''}`).join('；')
          : '无已知药物过敏',
          danger: (detailedPatient.allergyDetails ?? []).length > 0,
          span: 2 },
      ]} />
    </HisBox>
  );

  const vitalsPanel = detailedPatient.vitals ? (
    <HisBox source={["HIS", "护理"]} title="入院体征">
      <HisGrid cols={3} items={[
        { k: '体温 T',  v: `${detailedPatient.vitals.t} °C`, danger: (detailedPatient.vitals.t ?? 0) > 37.3 },
        { k: '脉搏 P',  v: `${detailedPatient.vitals.p} bpm` },
        { k: '呼吸 R',  v: `${detailedPatient.vitals.r} /min` },
        { k: '血压 BP', v: `${detailedPatient.vitals.bpSys}/${detailedPatient.vitals.bpDia} mmHg`, warn: (detailedPatient.vitals.bpSys ?? 0) > 140 },
        { k: '血氧',    v: `${detailedPatient.vitals.spo2}%`, danger: (detailedPatient.vitals.spo2 ?? 100) < 92 },
        { k: 'BMI',     v: `${detailedPatient.vitals.bmi} (${detailedPatient.vitals.heightCm}cm/${detailedPatient.vitals.weightKg}kg)` },
      ]} />
    </HisBox>
  ) : null;

  const historyPanel = (
    <HisBox source="EMR" title="病史">
      <div style={{ padding: '6px 14px 10px', fontSize: 12, lineHeight: 1.75 }}>
        <BlockLine k="主诉"     v={detailedPatient.chiefComplaint} />
        <BlockLine k="现病史"   v={detailedPatient.presentIllness} />
        <BlockLine k="既往史"   v={(detailedPatient.pastHistory ?? []).join('；')} />
        <BlockLine k="手术外伤" v={(detailedPatient.surgicalHistory ?? []).join('；')} />
        <BlockLine k="输血史"   v={detailedPatient.bloodTransfusion} />
        <BlockLine k="家族史"   v={detailedPatient.familyHistory} />
        <BlockLine k="个人史"   v={`${detailedPatient.socialHistory?.smoking ?? ''}；${detailedPatient.socialHistory?.drinking ?? ''}；${detailedPatient.socialHistory?.occupation ?? ''}`} />
        <BlockLine k="婚育史"   v={detailedPatient.marriageHistory} />
      </div>
    </HisBox>
  );

  const allergyPanel = (
    <HisBox source={["EMR", "HIS"]} title="过敏史" danger={(detailedPatient.allergyDetails ?? []).length > 0}>
      <div style={{ padding: '6px 14px 10px' }}>
        {(detailedPatient.allergyDetails ?? []).length > 0 ? (
          (detailedPatient.allergyDetails ?? []).map((a, i) => (
            <div key={i} style={{ fontSize: 12, color: '#dc2626', marginBottom: 4 }}>
              <strong>{a.substance}</strong>
              <span style={{ color: '#71717a', marginLeft: 8 }}>反应 {a.reaction ?? '—'} · 严重度 {a.severity === 'severe' ? '重' : a.severity === 'moderate' ? '中' : '轻'}</span>
            </div>
          ))
        ) : (
          <div style={{ fontSize: 12, color: '#71717a' }}>无已知药物过敏</div>
        )}
      </div>
    </HisBox>
  );

  const diagnosisPanel = (
    <HisBox source="HIS" title="当前诊断">
      <table className="his-table">
        <thead><tr><th style={{ width: 40 }}>#</th><th style={{ width: 100 }}>ICD-10</th><th>诊断名称</th><th style={{ width: 60 }}>主诊</th></tr></thead>
        <tbody>
          {(detailedPatient.currentDiagnoses ?? []).map((d, i) => (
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
  );

  const medsPanel = (
    <HisBox source="HIS" title={`当前医嘱（${archiveFilterRange ? '区间内' : '长期'} ${displayArchiveMeds.length}）`}>
      <table className="his-table">
        <thead>
          <tr>
            <th style={{ width: 110 }}>药品</th><th style={{ width: 60 }}>剂量</th>
            <th style={{ width: 50 }}>频次</th><th style={{ width: 60 }}>途径</th>
            <th style={{ width: 80 }}>起始</th><th>目的</th>
          </tr>
        </thead>
        <tbody>
          {displayArchiveMeds.map((m, i) => {
            const medStatus = medicationStatusInfo(m.status, m.stoppedAt, m.deletedAt);
            return (
              <tr key={i}>
                <td className={m.isHighRisk || isSelectedOrderMed(m) ? 'danger' : ''}>
                  <strong>{m.drug}</strong>
                  {isSelectedOrderMed(m) && <span style={{ fontSize: 9, color: '#dc2626', marginLeft: 4 }}>● 本次</span>}
                  {m.aiFlag === 'high' && <span style={{ fontSize: 9, color: '#dc2626', marginLeft: 4 }}>● AI</span>}
                  {medStatus && medStatus.kind !== 'active' && (
                    <span style={{ fontSize: 9, color: medStatus.color, marginLeft: 4 }}>
                      ● {medStatus.label.replace('医嘱', '')}
                    </span>
                  )}
                </td>
                <td className="mono">{m.dose}</td>
                <td className="mono">{m.freq}</td>
                <td className="mono">{m.route}</td>
                <td className="mono">{new Date(m.startedAt).toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' })}</td>
                <td style={{ color: '#71717a' }}>{m.purpose ?? '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </HisBox>
  );

  const coreMedsPanel = (
    <HisBox source="HIS" title={`关键医嘱摘要（${coreMeds.length}）`}>
      {coreMeds.length > 0 ? (
        <table className="his-table">
          <thead><tr><th style={{ width: 150 }}>药品</th><th style={{ width: 120 }}>剂量/频次</th><th style={{ width: 70 }}>途径</th><th>目的</th></tr></thead>
          <tbody>
          {coreMeds.map((m, i) => (
              <tr key={i}>
                <td className={m.isHighRisk || m.aiFlag === 'high' || isSelectedOrderMed(m) ? 'danger' : ''}>
                  <strong>{m.drug}</strong>
                  {isSelectedOrderMed(m) && <span style={{ fontSize: 9, color: '#dc2626', marginLeft: 4 }}>● 本次</span>}
                  {m.aiFlag === 'high' && <span style={{ fontSize: 9, color: '#dc2626', marginLeft: 4 }}>● AI</span>}
                </td>
                <td className="mono">{m.dose} · {m.freq}</td>
                <td className="mono">{m.route}</td>
                <td style={{ color: '#71717a' }}>{m.purpose ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div style={{ padding: '8px 14px 12px', color: '#71717a', fontSize: 12 }}>当前筛选范围内无在用医嘱</div>
      )}
    </HisBox>
  );

  const labsPanel = filteredArchiveLabs.length > 0 ? (
    <>
      {filteredArchiveLabs.map((panel, idx) => (
        <HisBox key={idx} source="LIS" title={`${panel.panel} · ${new Date(panel.measuredAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}${panel.sampleType ? ' · ' + panel.sampleType : ''}`}>
          <table className="his-table">
            <thead><tr><th style={{ width: 130 }}>项目</th><th style={{ width: 90 }}>简称</th><th style={{ width: 110 }}>结果</th><th style={{ width: 80 }}>单位</th><th>参考范围</th></tr></thead>
            <tbody>
              {panel.items.map((it, i) => (
                <tr key={i}>
                  <td>{it.name}</td>
                  <td className="mono" style={{ color: '#71717a' }}>{it.shortName ?? '—'}</td>
                  <td className={
                    it.flag === 'critical' ? 'danger mono' :
                    it.flag === 'high' ? 'warn mono' :
                    it.flag === 'low' ? 'warn mono' : 'mono'
                  }>
                    <strong>{it.value}</strong>
                    {it.flag === 'high' && ' ↑'}
                    {it.flag === 'low' && ' ↓'}
                    {it.flag === 'critical' && ' ↓↓'}
                  </td>
                  <td className="mono" style={{ color: '#71717a' }}>{it.unit}</td>
                  <td className="mono" style={{ color: '#71717a' }}>
                    {it.refLow != null && it.refHigh != null ? `${it.refLow}–${it.refHigh}` :
                     it.refHigh != null ? `≤ ${it.refHigh}` :
                     it.refLow != null ? `≥ ${it.refLow}` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </HisBox>
      ))}
    </>
  ) : (
    <HisBox source="LIS" title="化验结果">
      <div style={{ padding: '8px 14px 12px', color: '#71717a', fontSize: 12 }}>当前筛选范围内无化验结果</div>
    </HisBox>
  );

  const microPanel = filteredArchiveMicro.length > 0 ? (
    <HisBox source={["LIS", "Skill"]} title="微生物 / 病原学">
      <table className="his-table">
        <thead><tr><th style={{ width: 140 }}>样本</th><th style={{ width: 80 }}>方法</th><th style={{ width: 90 }}>采集</th><th>结果</th></tr></thead>
        <tbody>
          {filteredArchiveMicro.map((m, i) => (
            <tr key={i}>
              <td><strong>{m.sample}</strong></td>
              <td>{m.method ?? '—'}</td>
              <td className="mono">{new Date(m.collectedAt).toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' })}</td>
              <td className={m.result.includes('阳性') || m.result.includes('检出') ? 'danger' : ''}>{m.result}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {(detailedPatient.microbiology?.[0]?.sensitivity ?? []).length > 0 && (
        <div style={{ padding: '4px 14px 10px' }}>
          <div style={{ fontSize: 10, color: '#71717a', marginBottom: 4 }}>BALF mNGS 药敏</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {detailedPatient.microbiology![0].sensitivity!.map((s, i) => (
              <span key={i} style={{
                fontSize: 11, padding: '2px 8px', borderRadius: 4,
                background: s.result === 'S' ? '#dcfce7' : s.result === 'I' ? '#fef3c7' : '#fee2e2',
                color: s.result === 'S' ? '#15803d' : s.result === 'I' ? '#a16207' : '#991b1b',
                fontFamily: "'JetBrains Mono'",
              }}>
                {s.drug} <strong>{s.result}</strong>
              </span>
            ))}
          </div>
        </div>
      )}
    </HisBox>
  ) : null;

  const imagingPanel = filteredArchiveImaging.length > 0 ? (
    <HisBox source="PACS" title="影像 / 检查报告">
      {filteredArchiveImaging.map((img, i) => (
        <div key={i} style={{ padding: '8px 14px', borderBottom: i < filteredArchiveImaging.length - 1 ? '1px dashed #e2e8f0' : 'none' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
            <strong style={{ fontSize: 12 }}>{img.type} · {img.site}</strong>
            <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>{new Date(img.examinedAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
          </div>
          <div style={{ fontSize: 11, color: '#3f3f46', lineHeight: 1.6 }}>{img.finding}</div>
          <div style={{ fontSize: 11, color: '#0f172a', marginTop: 4 }}>
            <span style={{ color: '#71717a' }}>结论　</span><strong>{img.conclusion}</strong>
          </div>
        </div>
      ))}
    </HisBox>
  ) : null;

  const notesPanel = filteredArchiveNotes.length > 0 ? (
    <HisBox source="EMR" title="病程记录">
      {filteredArchiveNotes.map((n, i) => (
        <div key={i} style={{ padding: '8px 14px', borderBottom: i < filteredArchiveNotes.length - 1 ? '1px dashed #e2e8f0' : 'none' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
            <span style={{ fontSize: 12, fontWeight: 600 }}>{n.date} · <span style={{ color: '#2563eb', fontWeight: 500 }}>{n.type}</span></span>
            <span style={{ fontSize: 11, color: '#71717a' }}>{n.by}</span>
          </div>
          <div style={{ fontSize: 11, color: '#3f3f46', lineHeight: 1.65 }}>{n.note}</div>
        </div>
      ))}
    </HisBox>
  ) : null;

  const intakeOutputPanel = filteredArchiveIO.length > 0 ? (
    <HisBox source="护理" title="近期出入量">
      <table className="his-table">
        <thead><tr><th style={{ width: 90 }}>日期</th><th>入量</th><th>出量</th><th>尿量</th><th>CRRT</th><th>平衡</th></tr></thead>
        <tbody>
          {filteredArchiveIO.map((io, i) => {
            const bal = io.intake - io.output;
            return (
              <tr key={i}>
                <td className="mono">{io.date}</td>
                <td className="mono">{io.intake} mL</td>
                <td className="mono">{io.output} mL</td>
                <td className="mono">{io.urine != null ? `${io.urine} mL` : '0 mL'}</td>
                <td className="mono">{io.crrt ? `${io.crrt} mL` : '未使用'}</td>
                <td className={`mono ${bal > 0 ? 'warn' : bal < -500 ? 'danger' : ''}`}>{bal > 0 ? '+' : ''}{bal} mL</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </HisBox>
  ) : null;

  const aiAssessmentPanel = (
    <HisBox source={["AI", "Skill"]} title="为什么提示复核" danger={isPrescriptionReview && (selected?.riskLevel === 'high' || selectedPpiFinding?.level === 'high')}>
      <div style={{
        padding: '10px 14px', fontSize: 12, color: '#3f3f46', lineHeight: 1.7,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <span style={{ fontSize: 13, fontWeight: 600, color: riskTone(selectedPpiFinding?.level ?? selected?.riskLevel) }}>
            {isPrescriptionReview ? (selectedPpiFinding?.title ?? workflowLabel(workflow?.workflowStatus)) : 'AI 评估结论'}
          </span>
          {isPrescriptionReview && (
            <span style={{
              fontSize: 10, padding: '1px 7px', borderRadius: 4,
              color: '#2563eb', background: '#eff6ff', border: '1px solid #bfdbfe',
            }}>
              {workflowLabel(workflow?.workflowStatus)}
            </span>
          )}
        </div>
        <div style={{ marginBottom: 4 }}>
          <span style={{ color: '#71717a' }}>系统判断　</span>
          {isPrescriptionReview
            ? (selectedPpiFinding?.detail ?? selected?.description ?? 'AI 已主动生成 PPI 点评任务，请运行 PPI-Single 获取结构化结论。')
            : selected?.description}
        </div>
        <div>
          <span style={{ color: '#71717a' }}>判断依据　</span>
          {isPrescriptionReview ? <EvidenceList raw={selectedPpiFinding?.evidenceSources?.length ? selectedPpiFinding.evidenceSources : selectedPpiFinding?.evidence} /> : 'AI 规则与患者资料快照'}
        </div>
      </div>
    </HisBox>
  );

  const evidenceBasisPanel = isPrescriptionReview ? (
    <HisBox source={["AI", "HIS"]} title="依据来源与登记证据">
      <table className="his-table" style={{ tableLayout: 'fixed' }}>
        <colgroup>
          <col style={{ width: 110 }} />
          <col style={{ width: 170 }} />
          <col style={{ width: 120 }} />
          <col />
          <col style={{ width: 150 }} />
        </colgroup>
        <thead>
          <tr>
            <th>依据类型</th>
            <th>来源</th>
            <th>状态</th>
            <th>条款 / 登记内容</th>
            <th>归档文件</th>
          </tr>
        </thead>
        <tbody>
          {ppiVisibleEvidenceBasis.map((e, i) => (
            <tr key={`${e.basisType ?? e.category ?? 'basis'}-${i}`}>
              <td><strong>{evidenceLabel(e)}</strong></td>
              <td>{e.sourceName ?? e.doc_title ?? e.source_type ?? '—'}</td>
              <td>
                <span style={{
                  ...evidenceStatusStyle(e.status),
                  display: 'inline-flex',
                  padding: '1px 7px',
                  borderRadius: 4,
                  fontSize: 11,
                  fontWeight: 600,
                }}>
                  {evidenceStatusText(e.status, e.basisType) || '已登记'}
                </span>
              </td>
              <td style={{ lineHeight: 1.65 }}>
                <div style={{ fontWeight: 600, color: '#0f172a', marginBottom: 2 }}>{e.title ?? e.doc_title ?? '—'}</div>
                <div style={{ color: '#3f3f46' }}>{evidenceQuote(e) || '—'}</div>
              </td>
              <td style={{ color: '#64748b' }}>{e.file ?? '证据包生成后归档'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div style={{ padding: '8px 14px 10px', fontSize: 11, color: '#64748b', lineHeight: 1.7 }}>
        “已登记”表示本次证据包可以追溯；“待绑定说明书/文献”表示系统没有找到院方确认版条款，不会伪造依据；“待医生处理”表示 HIS 已收到留痕，但医生端尚未完成采纳或知晓回执。
      </div>
    </HisBox>
  ) : null;

  const signaturePanel = isPrescriptionReview && ppiSignatureRecords.length > 0 ? (
    <HisBox source="HIS" title="签名与处理登记">
      <table className="his-table" style={{ tableLayout: 'fixed' }}>
        <colgroup>
          <col style={{ width: 140 }} />
          <col style={{ width: 150 }} />
          <col />
          <col style={{ width: 140 }} />
          <col style={{ width: 180 }} />
        </colgroup>
        <thead>
          <tr>
            <th>登记类型</th>
            <th>人员/系统</th>
            <th>动作</th>
            <th>时间</th>
            <th>签名/回执哈希</th>
          </tr>
        </thead>
        <tbody>
          {ppiSignatureRecords.map((r, i) => (
            <tr key={`${r.role ?? 'signature'}-${i}`}>
              <td><strong>{displayValue(r.role, '签名登记')}</strong></td>
              <td>{displayValue(r.signer, '未登记')}</td>
              <td>{displayValue(r.action, '—')}</td>
              <td>{formatWorkflowTime(r.signedAt)}</td>
              <td style={{ whiteSpace: 'nowrap', overflowX: 'auto', fontFamily: "'JetBrains Mono', monospace" }}>
                {displayValue(r.signatureHash, '未形成')}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </HisBox>
  ) : null;

  const riskPanel = (
    <HisBox source={["AI", "Skill"]} title={`需要药师复核的点（${isPrescriptionReview ? ppiFindings.length : 0} 项）`}>
      <table className="his-table" style={{ tableLayout: 'fixed' }}>
        <colgroup>
          <col style={{ width: 52 }} />
          <col style={{ width: 180 }} />
          <col style={{ width: '38%' }} />
          <col style={{ width: '42%' }} />
        </colgroup>
        <thead>
          <tr>
            <th>级别</th>
            <th>复核点</th>
            <th>为什么要看</th>
            <th>来自哪里</th>
          </tr>
        </thead>
        <tbody>
          {isPrescriptionReview && ppiFindings.length > 0 ? ppiFindings.map((f, i) => (
            <tr key={i}>
              <td style={{ fontWeight: 600, textAlign: 'center', color: findingRiskLabel(f).color }}>{findingRiskLabel(f).text}</td>
              <td><strong>{f.title ?? 'PPI 点评结果'}</strong></td>
              <td>{f.detail ?? '已返回结构化点评结果'}</td>
              <td><EvidenceList raw={f.evidenceSources?.length ? f.evidenceSources : f.evidence} compact /></td>
            </tr>
          )) : (
            <tr>
              <td colSpan={4} style={{ color: '#71717a', textAlign: 'center', padding: 18 }}>
                {isPrescriptionReview ? '尚未运行 PPI-Single，点击下方按钮获取真实点评结果。' : '当前任务暂无结构化风险点。'}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </HisBox>
  );

  const planPanel = (
    <HisBox source={["AI", "HIS"]} title="药学建议处置">
      <div style={{ padding: '10px 14px', fontSize: 12, lineHeight: 1.85, color: '#3f3f46' }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: '#2563eb', marginBottom: 6 }}>
          {isPrescriptionReview ? (selectedPpiFinding?.recommendation ?? selected?.description ?? '建议运行 PPI-Single 后生成处置意见') : '药学建议'}
        </div>
        <div style={{ color: '#3f3f46' }}>
          {isPrescriptionReview
            ? '系统将把 Skill 输入输出、患者资料快照、药师意见、服务记录、收费候选和 HIS 写回状态一并纳入证据包。'
            : '请结合患者资料完成药学审核。'}
        </div>
      </div>
    </HisBox>
  );

  const notePanel = (
    <HisBox title="药师审查意见">
      <div style={{ padding: '0 10px 10px' }}>
        <Input.TextArea
          rows={3}
          value={decisionNote}
          onChange={(e) => setDecisionNote(e.target.value)}
          placeholder={isPrescriptionReview
            ? '写明药师确认意见（要求退改 / 不采纳 AI 建议时必填，用于归档审计）'
            : '写明审查结论（驳回 / 退改时必填，用于归档审计）'}
          style={{ background: '#ffffff' }}
        />
      </div>
    </HisBox>
  );

  const ppiFlowSteps = [
    {
      key: 'trigger',
      title: '主动提醒',
      desc: '系统发现 PPI 在用患者',
      owner: '系统自动',
      done: true,
      current: false,
    },
    {
      key: 'skill',
      title: 'AI 点评',
      desc: 'PPI-Single 生成结论',
      owner: '系统自动',
      done: ppiHasSkillResult,
      current: !ppiHasSkillResult,
    },
    {
      key: 'service_record',
      title: '药师确认',
      desc: '右下角决策即确认',
      owner: '药师操作',
      done: ppiHasServiceRecord,
      current: ppiHasSkillResult && !ppiHasServiceRecord,
    },
    {
      key: 'fee',
      title: '收费候选',
      desc: '生成待确认收费依据',
      owner: '系统自动',
      done: ppiHasFeeCandidate,
      current: ppiHasServiceRecord && !ppiHasFeeCandidate,
    },
    {
      key: 'his',
      title: 'HIS 回写',
      desc: '写回 HIS 留痕',
      owner: '系统自动',
      done: ppiHasHisWriteback,
      current: ppiHasHisWriteback && !ppiHasEvidence,
    },
    {
      key: 'evidence',
      title: '证据归档',
      desc: '生成医保检查证据包',
      owner: '系统自动',
      done: ppiHasEvidence,
      current: ppiHasEvidence,
    },
  ];
  const nextPpiAction = !ppiHasSkillResult
    ? '下一步：等待或重试 PPI-Single，得到结构化点评结论。'
    : !ppiHasServiceRecord
      ? '下一步：药师用右下角“采纳 AI 建议 / 要求退改 / 不采纳 AI 建议”确认结论，系统自动生成服务记录。'
      : !ppiHasFeeCandidate
        ? '下一步：基于服务记录生成收费候选。'
        : !ppiHasHisWriteback
          ? '下一步：将服务记录和收费候选写回 HIS。'
          : !ppiHasEvidence
            ? '下一步：归档证据包，形成医保检查留痕。'
            : '闭环完成：证据包已归档，可用于后续抽查追溯。';
  const selectedPpiStep = ppiFlowSteps.find((s) => s.key === activePpiStep) ?? ppiFlowSteps.find((s) => s.current) ?? ppiFlowSteps[0];
  const ppiStepDetailRows: Record<string, { k: string; v: React.ReactNode; span?: number }[]> = {
    trigger: [
      { k: '触发原因', v: '系统扫描到当前患者存在 PPI 在用医嘱，自动生成药师待办。', span: 2 },
      { k: '患者', v: `${detailedPatient.name} · ${detailedPatient.bedNo} · ${detailedPatient.deptName}` },
      { k: '任务', v: selected?.title ?? 'PPI 主动提醒' },
      { k: '主诊断', v: primaryDiagnosis?.name ?? detailedPatient.primaryDiagnosis ?? '—', span: 2 },
      { k: '触发时间', v: selected?.createdAt ? formatWorkflowTime(selected.createdAt) : '—' },
      { k: '当前状态', v: workflowLabel(workflow?.workflowStatus) },
    ],
    skill: [
      { k: 'Skill', v: 'ppi_single.v1 · PPI-Single 点评' },
      { k: '调用 ID', v: workflow?.skillInvocationId ? String(workflow.skillInvocationId) : '尚未运行' },
      { k: '点评结论', v: selectedPpiFinding?.title ?? '尚未生成', span: 2 },
      { k: '结论详情', v: selectedPpiFinding?.detail ?? '尚未生成 PPI-Single 结构化结论', span: 2 },
      { k: '风险点', v: ppiFindings.length > 0 ? `${ppiFindings.length} 项：${ppiFindings.map((f) => f.title).filter(Boolean).join('；')}` : '尚未生成', span: 2 },
      { k: '判断依据', v: <EvidenceList raw={selectedPpiFinding?.evidenceSources?.length ? selectedPpiFinding.evidenceSources : selectedPpiFinding?.evidence} compact />, span: 2 },
    ],
    service_record: [
      { k: '服务记录号', v: ppiServiceRecord.serviceRecordNo ?? '尚未生成' },
      { k: '服务类型', v: ppiServiceRecord.serviceType ?? 'PPI 合理用药点评' },
      { k: '药师结论', v: displayValue(ppiServiceRecord.pharmacistConclusion, selectedPpiFinding?.detail ?? '药师确认后生成'), span: 2 },
      { k: '药师建议', v: displayValue(ppiServiceRecord.pharmacistAdvice, selectedPpiFinding?.recommendation ?? '药师确认后生成'), span: 2 },
      { k: '签署药师', v: ppiServiceRecord.pharmacistName ?? '尚未签署' },
      { k: '签署时间', v: formatWorkflowTime(ppiServiceRecord.signedAt ?? workflow?.serviceRecordSignedAt) },
      { k: '签名哈希', v: ppiServiceRecord.signatureHash ?? '尚未生成', span: 2 },
    ],
    fee: [
      { k: '候选号', v: ppiFeeCandidate.candidateNo ?? '尚未生成' },
      { k: '医院', v: ppiFeeCandidate.hospital ?? '南充市中心医院' },
      { k: '政策区域', v: ppiFeeCandidate.policyRegion ?? '四川省南充市' },
      { k: '政策依据', v: ppiFeeCandidate.policyDocument ?? '南医保〔2025〕23号' },
      { k: '收费项目', v: ppiFeeCandidate.serviceItemName ?? 'PPI 合理用药点评 / 住院药学服务收费候选', span: 2 },
      { k: '价格状态', v: ppiFeeCandidate.priceStatus ?? '待医院物价编码确认' },
      { k: '金额口径', v: ppiFeeCandidate.amountText ?? '按医院医保物价目录执行' },
      { k: '收费前提', v: displayValue(ppiFeeCandidate.chargePreconditions, '生成后展示收费前提'), span: 2 },
    ],
    his: [
      { k: '目标系统', v: ppiHisWriteback.targetSystem ?? 'HIS' },
      { k: '请求号', v: ppiHisWriteback.requestNo ?? '尚未推送' },
      { k: '接收状态', v: ppiHisWriteback.status ?? '尚未推送' },
      { k: '接收时间', v: formatWorkflowTime(ppiHisWriteback.acceptedAt ?? workflow?.hisPushedAt) },
      { k: '回写说明', v: ppiHisWriteback.message ?? '写回后展示 HIS 接收回执', span: 2 },
    ],
    evidence: [
      { k: '证据包号', v: ppiEvidenceBundle.bundleNo ?? '尚未生成' },
      { k: '生成时间', v: formatWorkflowTime(ppiEvidenceBundle.generatedAt) },
      { k: '证据哈希', v: workflow?.evidenceHash ?? ppiEvidenceBundle.evidenceHash ?? '尚未归档', span: 2 },
      { k: '总结报告', v: ppiEvidenceBundle.summaryReportFile ?? 'PPI服务闭环总结报告.txt' },
      { k: '包含内容', v: '患者资料快照、Skill 输入输出、风险点、药师服务记录、收费候选、HIS 回写回执、签名登记、依据来源清单', span: 2 },
      { k: '依据来源', v: `${ppiVisibleEvidenceBasis.length} 条，其中未绑定 ${ppiVisibleEvidenceBasis.filter((e) => e.status === 'not_linked').length} 条`, span: 2 },
      { k: '签名登记', v: ppiSignatureRecords.length > 0 ? `${ppiSignatureRecords.length} 条` : '证据包生成后展示', span: 2 },
      { k: '审计说明', v: ppiEvidenceBundle.auditStatement ?? '生成后展示证据包审计说明', span: 2 },
    ],
  };
  const ppiCurrentActionKey = !ppiHasSkillResult
    ? 'run'
    : !ppiHasServiceRecord
      ? null
      : !ppiHasFeeCandidate
        ? 'fee'
        : !ppiHasHisWriteback
          ? 'his'
          : !ppiHasEvidence
            ? 'evidence'
            : null;
  const ppiCurrentObjective = ppiHasEvidence
    ? '闭环已完成，证据包可用于后续医保抽查追溯。'
    : !ppiHasSkillResult
      ? 'AI 点评尚未完成，请重试 PPI-Single 或先人工复核。'
      : !ppiHasServiceRecord
        ? 'AI 点评已完成，请在右下角选择“采纳 AI 建议 / 要求退改 / 不采纳 AI 建议”完成药师确认。'
        : !ppiHasFeeCandidate
          ? '基于已签署服务记录生成收费候选。'
          : !ppiHasHisWriteback
            ? '把收费候选和服务记录写回 HIS 留痕。'
            : '生成证据包，固化本次服务链路。';
  const ppiActionControls = [
    { key: 'run', label: '重试 AI 点评', disabled: false, loading: workflowBusy === 'run', onClick: () => ppiAction('run', () => prescriptionApi.runPpiSkill(selected!.id), 'PPI-Single 已运行') },
    { key: 'fee', label: ppiHasServiceRecord ? '生成收费候选' : '药师确认后生成收费候选', disabled: !ppiHasServiceRecord, loading: workflowBusy === 'fee', onClick: () => ppiAction('fee', () => prescriptionApi.createPpiFeeCandidate(selected!.id), '收费候选已生成') },
    { key: 'his', label: ppiHasFeeCandidate ? '写回 HIS' : '收费候选生成后写回 HIS', disabled: !ppiHasFeeCandidate, loading: workflowBusy === 'his', onClick: () => ppiAction('his', () => prescriptionApi.pushPpiHis(selected!.id), '已写回 HIS') },
    { key: 'evidence', label: ppiHasHisWriteback ? '生成证据包' : 'HIS 回写后生成证据包', disabled: !ppiHasHisWriteback, loading: workflowBusy === 'evidence', onClick: () => ppiAction('evidence', () => prescriptionApi.ppiEvidenceBundle(selected!.id), '证据包已生成') },
  ];
  const ppiSummaryRows = [
    { k: '闭环状态', v: ppiOverallStatus, strong: true },
    { k: '技术状态', v: workflowLabel(workflow?.workflowStatus) },
    { k: 'Skill 调用', v: workflow?.skillInvocationId ? String(workflow.skillInvocationId) : '尚未运行' },
    { k: '服务记录', v: ppiServiceRecord.serviceRecordNo ?? '尚未生成' },
    { k: '收费候选', v: ppiFeeCandidate.candidateNo ?? '尚未生成' },
    { k: 'HIS 状态', v: ppiHisWriteback.status ?? '尚未推送' },
    { k: '证据包', v: ppiEvidenceBundle.bundleNo ?? '尚未生成' },
    { k: '总结报告', v: ppiEvidenceBundle.summaryReportFile ?? (ppiHasEvidence ? 'PPI服务闭环总结报告.txt' : '尚未生成') },
    { k: '证据哈希', v: workflow?.evidenceHash ?? ppiEvidenceBundle.evidenceHash ?? '尚未归档', span: 2, mono: true },
  ];

	  const ppiWorkflowPanel = isPrescriptionReview ? (
	    <HisBox source={["Skill", "HIS"]} title="PPI 服务闭环">
	      <div style={{ padding: '8px 14px 12px', display: 'grid', gap: 12 }}>
	        {ppiAiResultLoading ? (
	          <div style={{
	            minHeight: 210,
	            display: 'grid',
	            placeItems: 'center',
	            borderRadius: 8,
	            border: '1px solid #bfdbfe',
	            background: '#eff6ff',
	            color: '#1e3a8a',
	          }}>
	            <div style={{ textAlign: 'center', display: 'grid', gap: 10, justifyItems: 'center' }}>
	              <Spin />
	              <div style={{ fontSize: 15, fontWeight: 700 }}>
	                正在生成 AI 点评，请稍候
	              </div>
	              <div style={{ maxWidth: 520, fontSize: 12, lineHeight: 1.7, color: '#475569' }}>
	                系统正在读取当前患者资料、医嘱和 PPI 规则依据。结果未就绪前不会展示空白、旧数据或失败兜底页面。
	              </div>
	            </div>
	          </div>
	        ) : (
	          <>
	        <div style={{
	          display: 'grid',
	          gridTemplateColumns: 'minmax(260px, 1fr) auto',
          gap: 12,
          alignItems: 'center',
          padding: '12px 14px',
          borderRadius: 8,
          border: '1px solid #bfdbfe',
          background: '#eff6ff',
        }}>
          <div>
            <div style={{ fontSize: 11, color: '#64748b', marginBottom: 4 }}>当前要做</div>
            <div style={{ fontSize: 15, fontWeight: 700, color: ppiHasEvidence ? '#15803d' : '#1d4ed8', lineHeight: 1.5 }}>
              {ppiCurrentObjective}
            </div>
            {selectedMedicationStatus && selectedMedicationStatus.kind !== 'active' && (
              <div style={{
                marginTop: 8,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '3px 8px',
                borderRadius: 5,
                border: `1px solid ${selectedMedicationStatus.border}`,
                background: selectedMedicationStatus.bg,
                color: selectedMedicationStatus.color,
                fontSize: 12,
                fontWeight: 700,
              }}>
                HIS：{selectedMedicationStatus.label}
                {(selected?.medicationDeletedAt || selected?.medicationEndedAt) && (
                  <span style={{ fontWeight: 500 }}>
                    {formatWorkflowTime(selected?.medicationDeletedAt || selected?.medicationEndedAt)}
                  </span>
                )}
              </div>
            )}
            <div style={{ marginTop: 4, fontSize: 12, color: '#475569' }}>
              右下角选择“采纳 AI 建议 / 要求退改 / 不采纳 AI 建议”，确认后系统留痕并按流程回写 HIS。
            </div>
          </div>
          {ppiCurrentActionKey ? (
            ppiActionControls
              .filter((action) => action.key === ppiCurrentActionKey)
              .map((action) => (
                <Button key={action.key} type="primary" size="small" loading={action.loading} disabled={action.disabled} onClick={action.onClick}>
                  {action.label}
                </Button>
              ))
          ) : ppiHasEvidence ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{
                padding: '5px 10px',
                borderRadius: 6,
                background: '#dcfce7',
                color: '#15803d',
                fontSize: 12,
                fontWeight: 700,
                whiteSpace: 'nowrap',
              }}>
                已完成
              </span>
              <Button size="small" type="primary" loading={workflowBusy === 'download_zip'} onClick={downloadPpiEvidenceZip}>
                下载证据包 ZIP
              </Button>
              <Button size="small" loading={workflowBusy === 'summary_preview'} onClick={openPpiSummaryPreview}>
                预览总结报告
              </Button>
            </div>
          ) : !ppiHasServiceRecord ? (
            <span style={{
              padding: '5px 10px',
              borderRadius: 6,
              border: '1px solid #fed7aa',
              background: '#fff7ed',
              color: '#c2410c',
              fontSize: 12,
              fontWeight: 700,
              whiteSpace: 'nowrap',
            }}>
              等待药师决定
            </span>
          ) : (
            <span style={{
              padding: '5px 10px',
              borderRadius: 6,
              background: '#f8fafc',
              color: '#475569',
              fontSize: 12,
              fontWeight: 700,
              whiteSpace: 'nowrap',
            }}>
              自动补齐中
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'stretch', gap: 6, overflowX: 'auto', paddingBottom: 2 }}>
          {ppiFlowSteps.map((step, idx) => {
            const active = step.current && !step.done;
            const selectedStep = selectedPpiStep.key === step.key;
            return (
              <div key={step.title} onClick={() => setActivePpiStep(step.key)} style={{
                minWidth: 132,
                padding: '7px 9px',
                borderRadius: 7,
                border: selectedStep ? '1px solid #2563eb' : '1px solid #e5e7eb',
                background: selectedStep ? '#eff6ff' : '#ffffff',
                cursor: 'pointer',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 18,
                    height: 18,
                    borderRadius: '50%',
                    color: step.done ? '#15803d' : active ? '#2563eb' : '#94a3b8',
                    background: step.done ? '#dcfce7' : active ? '#dbeafe' : '#f1f5f9',
                    fontSize: 10,
                    fontWeight: 700,
                  }}>
                    {step.done ? '✓' : idx + 1}
                  </span>
                  <strong style={{ fontSize: 12, color: selectedStep ? '#1d4ed8' : '#334155', whiteSpace: 'nowrap' }}>
                    {step.title}
                  </strong>
                </div>
              </div>
            );
          })}
        </div>

        <div style={{
          border: '1px solid #dbeafe',
          background: '#ffffff',
          borderRadius: 8,
          overflow: 'hidden',
        }}>
          <div style={{
            padding: '8px 10px',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            borderBottom: '1px solid #eff6ff',
            background: '#f8fafc',
          }}>
            <strong style={{ fontSize: 13, color: '#0f172a' }}>{selectedPpiStep.title}明细</strong>
            <span style={{
              fontSize: 10,
              padding: '1px 6px',
              borderRadius: 4,
              color: selectedPpiStep.owner === '药师操作' ? '#92400e' : '#2563eb',
              background: selectedPpiStep.owner === '药师操作' ? '#fffbeb' : '#eff6ff',
              border: selectedPpiStep.owner === '药师操作' ? '1px solid #fde68a' : '1px solid #bfdbfe',
            }}>
              {selectedPpiStep.owner}
            </span>
            <span style={{ marginLeft: 'auto', fontSize: 11, color: '#64748b' }}>{nextPpiAction}</span>
          </div>
	        <div style={{
	          display: 'grid',
	          gridTemplateColumns: '92px 1fr 92px 1fr',
            gap: 0,
            padding: '8px 10px 10px',
            fontSize: 12,
          }}>
            {(ppiStepDetailRows[selectedPpiStep.key] ?? []).map((row, idx) => (
              <div key={`${selectedPpiStep.key}-${idx}`} style={{ display: 'contents' }}>
                <div style={{
                  padding: '5px 6px',
                  color: '#64748b',
                  whiteSpace: 'nowrap',
                }}>
                  {row.k}
                </div>
                <div style={{
                  padding: '5px 6px',
                  color: '#0f172a',
                  lineHeight: 1.65,
                  gridColumn: row.span === 2 ? 'span 3' : undefined,
                  wordBreak: row.k.includes('哈希') ? 'normal' : 'break-word',
                  whiteSpace: row.k.includes('哈希') ? 'nowrap' : undefined,
                  overflowX: row.k.includes('哈希') ? 'auto' : undefined,
                  fontFamily: row.k.includes('哈希') ? "'JetBrains Mono', monospace" : undefined,
                }}>
                  {row.v}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <span style={{ fontSize: 11, color: '#64748b', marginRight: 2 }}>演示补跑</span>
          {ppiActionControls.map((action) => (
            <Button key={action.key} size="small" type={action.key === ppiCurrentActionKey ? 'primary' : 'default'} loading={action.loading} disabled={action.disabled} onClick={action.onClick}>
              {action.label}
            </Button>
          ))}
          <Button size="small" type={ppiHasEvidence ? 'primary' : 'default'} loading={workflowBusy === 'download_zip'} disabled={!ppiHasHisWriteback} onClick={downloadPpiEvidenceZip}>
            下载证据包 ZIP
          </Button>
          <Button size="small" loading={workflowBusy === 'summary_preview'} disabled={!ppiHasHisWriteback} onClick={openPpiSummaryPreview}>
            预览总结报告
          </Button>
        </div>
        <div style={{
          display: 'grid',
          gridTemplateColumns: '92px 1fr 92px 1fr',
          padding: '6px 8px 8px',
          borderRadius: 8,
          background: '#f8fafc',
          border: '1px solid #e2e8f0',
          fontSize: 12,
        }}>
          {ppiSummaryRows.map((row, idx) => (
            <div key={`${row.k}-${idx}`} style={{ display: 'contents' }}>
              <div style={{ padding: '5px 6px', color: '#64748b', whiteSpace: 'nowrap' }}>{row.k}</div>
              <div style={{
                padding: '5px 6px',
                color: '#0f172a',
                fontWeight: row.strong ? 700 : 400,
                gridColumn: row.span === 2 ? 'span 3' : undefined,
                whiteSpace: row.mono ? 'nowrap' : undefined,
                overflowX: row.mono ? 'auto' : undefined,
                fontFamily: row.mono ? "'JetBrains Mono', monospace" : undefined,
              }}>
                {row.v}
              </div>
            </div>
	          ))}
	        </div>
	          </>
	        )}
	      </div>
	    </HisBox>
	  ) : null;

  const detailTabs = [
    {
      key: 'core',
      label: '审方核心',
      children: <>{ppiWorkflowPanel}{notePanel}{corePatientPanel}{coreMedsPanel}{aiAssessmentPanel}{evidenceBasisPanel}{riskPanel}{planPanel}{signaturePanel}</>,
    },
    {
      key: 'chart',
      label: '患者档案',
      children: <>{basicPanel}{vitalsPanel}{historyPanel}{allergyPanel}{diagnosisPanel}</>,
    },
    {
      key: 'orders',
      label: `医嘱 ${filteredArchiveMeds.length}`,
      children: medsPanel,
    },
    {
      key: 'labs',
      label: `检验/微生物 ${filteredArchiveLabs.length + filteredArchiveMicro.length}`,
      children: <>{labsPanel}{microPanel}</>,
    },
    {
      key: 'records',
      label: `病程/影像 ${filteredArchiveNotes.length + filteredArchiveImaging.length}`,
      children: <>{imagingPanel}{notesPanel}{intakeOutputPanel}</>,
    },
  ];

  const visibleTodoTasks = todoTasks.filter((t) => !isTaskArchived(t) && !isTaskClosed(t));
  const bucketCount = (b: typeof buckets[number]) =>
    b.types == null
      ? visibleTodoTasks.length
      : visibleTodoTasks.filter((t) => b.types!.includes(t.type)).length;

  // 住院诊查·药师审定建议的待办（医生需采纳）—— 工作台高亮提醒
  const reviewConsultCount = visibleTodoTasks.filter(
    (t) => t.type === 'consultation' && (t.title ?? '').includes('住院诊查') && isOpenTodoStatus(t.status),
  ).length;
  const bucketReviewUrgent = (b: typeof buckets[number]) =>
    b.types != null && b.types.includes('consultation') ? reviewConsultCount : 0;

  const buildTodoTaskFromReview = async (reviewId: string): Promise<TodoTask | undefined> => {
    try {
      const review = await prescriptionApi.detail(reviewId);
      if (!review?.id) return undefined;
      const rawReview = review as typeof review & {
        patientMrn?: string;
        medicationRequestId?: string | number;
        medicationStatus?: string;
        medicationEndedAt?: string;
        medicationDeletedAt?: string;
        createdAt?: string;
        slaDueAt?: string;
        primaryDiagnosis?: string;
      };
      return {
        id: rawReview.id,
        type: 'prescription_review',
        source: 'prescription_review',
        title: rawReview.drugName || 'PPI 审方任务',
        description: rawReview.aiSuggestion || 'AI 点评已完成，待药师确认。',
        riskLevel: rawReview.aiRiskLevel,
        patientName: rawReview.patientName,
        patientMrn: rawReview.patientMrn,
        bedNo: rawReview.bedNo,
        deptName: rawReview.deptName,
        primaryDiagnosis: rawReview.primaryDiagnosis,
        medicationRequestId: rawReview.medicationRequestId,
        medicationStatus: rawReview.medicationStatus,
        medicationEndedAt: rawReview.medicationEndedAt,
        medicationDeletedAt: rawReview.medicationDeletedAt,
        createdAt: rawReview.createdAt || rawReview.submittedAt || new Date().toISOString(),
        slaDueAt: rawReview.slaDueAt,
        status: rawReview.reviewStatus === 'pending' ? 'pending' : 'completed',
      };
    } catch {
      return undefined;
    }
  };

  const findFreshTodoTask = async (reviewId: string): Promise<TodoTask | undefined> => {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      try {
        const page = await taskApi.list({ page: 1, size: 200 });
        const direct = (page.items ?? []).find((task) => sameId(task.id, reviewId));
        if (direct) {
          await refetchTodoTasks();
          return direct;
        }
      } catch {
        // 继续走下一次重试；最终还有审方详情兜底。
      }
      const refreshed = await refetchTodoTasks();
      const fromQuery = (refreshed.data?.items ?? []).find((task) => sameId(task.id, reviewId));
      if (fromQuery) return fromQuery;
      await sleep(450);
    }
    return buildTodoTaskFromReview(reviewId);
  };

  const openPendingAlert = async (msg: MessageItem) => {
    const review = msg.related?.find((r) => r.type === 'prescription_review');
    if (review?.id == null) return;
    const reviewId = String(review.id);
    setOpeningAlertId(msg.id);
    setBucketKey('review');
    setDetailTab('core');
    setActivePpiStep('skill');
    setSelectedDay('all');
    setArchiveDateRange(null);
    setSuppressAutoSelect(false);
    try {
      const detailTarget = await buildTodoTaskFromReview(reviewId);
      if (detailTarget) {
        rememberDismissedAlert(msg);
        setRetainedCompletedTask(detailTarget);
        setPendingAlerts([]);
        setSelectedId(detailTarget.id);
        explicitTaskNavigationRef.current = String(detailTarget.id);
        navigate(`/dashboard?task=${detailTarget.id}`);
        void findFreshTodoTask(reviewId).then((freshTarget) => {
          if (freshTarget) setRetainedCompletedTask(freshTarget);
        });
        return;
      }
      const target = await findFreshTodoTask(reviewId);
      if (!target) {
        message.warning('新待办仍在生成，我会保留提醒；请稍后再点查看');
        return;
      }
      setRetainedCompletedTask(target);
      rememberDismissedAlert(msg);
      setPendingAlerts([]);
      setSelectedId(target.id);
      explicitTaskNavigationRef.current = String(target.id);
      navigate(`/dashboard?task=${target.id}`);
    } finally {
      setOpeningAlertId((id) => (id === msg.id ? null : id));
    }
  };
  const orderedPendingAlerts = useMemo(() => (
    [...pendingAlerts].sort((a, b) => dayjs(b.sentAt).valueOf() - dayjs(a.sentAt).valueOf())
  ), [pendingAlerts]);
  const activePendingAlert = orderedPendingAlerts[pendingAlertIndex] ?? orderedPendingAlerts[0];
  const activePendingAlertAgeMs = activePendingAlert?.sentAt && dayjs(activePendingAlert.sentAt).isValid()
    ? dayjs().diff(dayjs(activePendingAlert.sentAt), 'millisecond')
    : 0;
  const activePendingAlertRawProcessing = Boolean(
    activePendingAlert
    && (activePendingAlert.actionLabel === '稍后查看' || String(activePendingAlert.title ?? '').includes('处理中'))
  );
  const activePendingAlertStale = activePendingAlertRawProcessing && activePendingAlertAgeMs > 60_000;
  const activePendingAlertProcessing = activePendingAlertRawProcessing && !activePendingAlertStale;
  const activePendingAlertStatus = activePendingAlertProcessing
    ? '初筛生成中'
    : activePendingAlertStale
      ? '需进入详情核对'
      : '初筛已完成';
  const activePendingAlertTime = activePendingAlert?.sentAt && dayjs(activePendingAlert.sentAt).isValid()
    ? dayjs(activePendingAlert.sentAt).format('MM/DD HH:mm')
    : '刚刚';
  const activePendingAlertConclusion = activePendingAlertProcessing
    ? 'PPI 初筛正在生成，请稍后查看。'
    : activePendingAlertStale
      ? '初筛结果未及时同步，请进入审方查看当前状态。'
      : '暂未确认明确 PPI 适应证，需药师复核。';
  const activePendingAlertReviewFocus = activePendingAlertProcessing
    ? '当前无需处理，初筛完成后会自动更新。'
    : activePendingAlertStale
      ? '进入审方后可查看运行状态，并在详情页重试 AI 点评。'
      : '核对是否有 GERD、消化性溃疡、Hp 根除、上消化道出血、应激性溃疡预防等用药依据。';
  const activePendingAlertNextAction = activePendingAlertProcessing
    ? '等待初筛完成。'
    : '进入审方查看证据和风险点，完成采纳、退改或不采纳。';
  useEffect(() => {
    const processing = pendingAlerts.filter((msg) => msg.actionLabel === '稍后查看');
    if (processing.length === 0) return;
    let cancelled = false;
    const refreshProcessingAlerts = async () => {
      for (const msg of processing) {
        const reviewId = relatedPrescriptionReviewId(msg);
        if (reviewId == null) continue;
        try {
          const task = await buildTodoTaskFromReview(String(reviewId));
          if (!task) continue;
          const detail = await prescriptionApi.ppiWorkflow(task.id);
          const status = String(detail.workflow?.workflowStatus ?? '');
          const ready = status === 'skill_completed' || status === 'skill_failed';
          if (!ready || isTerminalPpiWorkflow(detail.workflow) || cancelled) continue;
          const nextMsg = buildPrescriptionTaskMessage(task);
          notifiedMessageIds.current.add(String(nextMsg.id));
          notifiedReviewIds.current.add(String(task.id));
          setPendingAlerts((items) => items.map((item) => item.id === msg.id ? nextMsg : item));
        } catch {
          // 处理中提醒的刷新不影响主工作台；下一轮继续。
        }
      }
    };
    void refreshProcessingAlerts();
    const timer = window.setInterval(refreshProcessingAlerts, 800);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [pendingAlerts]);
  const dismissAllPendingAlerts = () => {
    setPendingAlerts((items) => {
      items.forEach(rememberDismissedAlert);
      return [];
    });
    setPendingAlertIndex(0);
  };
	
	  return (
	    <div style={{
      margin: -24,
      height: chromeHidden ? '100vh' : 'calc(100vh - 52px)',
      transition: 'height 220ms cubic-bezier(0.2, 0.8, 0.2, 1)',
      display: 'flex', flexDirection: 'column',
	      background: '#ffffff',
	    }}>
		      {activePendingAlert && (
		        <div style={{
		          position: 'fixed',
		          inset: 0,
		          zIndex: 3000,
		          display: 'flex',
		          alignItems: 'center',
		          justifyContent: 'center',
		          padding: chromeHidden ? 16 : 24,
		          background: 'rgba(15, 23, 42, 0.18)',
		          pointerEvents: 'none',
		        }}>
		          <div key={activePendingAlert.id} style={{
		            width: 'min(780px, calc(100vw - 48px))',
		            borderRadius: 4,
		            border: '1px solid #9fb2c8',
		            background: '#ffffff',
		            boxShadow: '0 18px 42px rgba(15,23,42,0.22)',
		            overflow: 'hidden',
		            pointerEvents: 'auto',
		          }}>
		            <div style={{
		              display: 'flex',
		              alignItems: 'center',
		              gap: 10,
		              padding: '10px 14px',
		              background: '#174f8a',
		              color: '#ffffff',
		            }}>
		              <WarningFilled style={{ fontSize: 16 }} />
		              <div style={{ fontSize: 16, fontWeight: 700, letterSpacing: 0 }}>
		                PPI 审方待确认
		              </div>
		              <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: '#dbeafe' }}>
		                <span>CDS-Hook · order-sign</span>
		                {pendingAlerts.length > 1 && (
		                  <span style={{
		                    minWidth: 42,
		                    textAlign: 'center',
		                    borderRadius: 999,
		                    padding: '1px 8px',
		                    background: '#ffffff',
		                    color: '#174f8a',
		                    fontWeight: 700,
		                  }}>
		                    {pendingAlertIndex + 1}/{pendingAlerts.length}
		                  </span>
		                )}
		                <Button
		                  size="small"
		                  type="text"
		                  onClick={dismissAllPendingAlerts}
		                  style={{ color: '#ffffff', fontWeight: 600, paddingInline: 6 }}
		                >
		                  全部稍后
		                </Button>
		              </div>
		            </div>
		            <div style={{ padding: 14, background: '#f7f9fc', borderBottom: '1px solid #d6e0ec' }}>
		              <div style={{ color: '#10233f', fontSize: 14, lineHeight: 1.6 }}>
		                HIS 已同步新医嘱，PPI 初筛已完成，请药师确认本次处理意见。
		              </div>
		            </div>
		            <div style={{ padding: 14 }}>
		              <div style={{ border: '1px solid #c9d6e6', borderBottom: 'none' }}>
		                {[
		                  ['患者医嘱', activePendingAlert.summary || 'PPI 审方任务'],
		                  ['初筛结论', activePendingAlertConclusion],
		                  ['需核对', activePendingAlertReviewFocus],
		                  ['处理动作', activePendingAlertNextAction],
		                ].map(([label, value]) => (
		                  <div key={label} style={{
		                    display: 'grid',
		                    gridTemplateColumns: '108px minmax(0, 1fr)',
		                    minHeight: 42,
		                    borderBottom: '1px solid #c9d6e6',
		                    fontSize: 13,
		                  }}>
		                    <div style={{
		                      display: 'flex',
		                      alignItems: 'center',
		                      padding: '9px 12px',
		                      background: '#e8eef6',
		                      color: '#17375e',
		                      fontWeight: 700,
		                    }}>
		                      {label}
		                    </div>
		                    <div style={{
		                      display: 'flex',
		                      alignItems: 'center',
		                      padding: '9px 12px',
		                      color: label === '初筛结论' ? '#7c2d12' : '#1f2f46',
		                      fontWeight: label === '初筛结论' ? 700 : 500,
		                      lineHeight: 1.65,
		                      background: '#ffffff',
		                    }}>
		                      {value}
		                    </div>
		                  </div>
		                ))}
		              </div>
		            </div>
		            <div style={{
		              display: 'flex',
		              alignItems: 'center',
		              justifyContent: 'space-between',
		              gap: 12,
		              padding: '10px 14px',
		              borderTop: '1px solid #d6e0ec',
		              background: '#eef3f9',
		            }}>
		              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
		                <Button
		                  size="small"
		                  disabled={pendingAlertIndex <= 0}
		                  onClick={() => setPendingAlertIndex((idx) => Math.max(idx - 1, 0))}
		                >
		                  上一条
		                </Button>
		                <Button
		                  size="small"
		                  disabled={pendingAlertIndex >= pendingAlerts.length - 1}
		                  onClick={() => setPendingAlertIndex((idx) => Math.min(idx + 1, pendingAlerts.length - 1))}
		                >
		                  下一条
		                </Button>
		                <div style={{
		                  minWidth: 0,
		                  color: '#607086',
		                  fontSize: 12,
		                  overflow: 'hidden',
		                  textOverflow: 'ellipsis',
		                  whiteSpace: 'nowrap',
		                }}>
		                  {activePendingAlertStatus} · {activePendingAlertTime}
		                </div>
		              </div>
		              <Button
		                type="primary"
		                loading={openingAlertId === activePendingAlert.id}
		                disabled={activePendingAlertProcessing}
		                onClick={() => openPendingAlert(activePendingAlert)}
		              >
		                {activePendingAlertProcessing ? '生成中' : '进入审方'}
		              </Button>
		            </div>
		          </div>
		        </div>
		      )}
        <Drawer
          title="医保检查总结报告预览"
          open={summaryPreviewOpen}
          onClose={() => setSummaryPreviewOpen(false)}
          width={940}
          destroyOnClose
          styles={{ body: { background: '#eef2f7', padding: 24 } }}
          footer={(
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <Button onClick={() => setSummaryPreviewOpen(false)}>关闭</Button>
              <Button type="primary" loading={workflowBusy === 'download_zip'} onClick={downloadPpiEvidenceZip}>
                下载证据包 ZIP
              </Button>
            </div>
          )}
        >
          <div style={{
            width: 'min(760px, 100%)',
            minHeight: 980,
            margin: '0 auto',
            padding: '64px 72px',
            background: '#ffffff',
            boxShadow: '0 18px 48px rgba(15,23,42,0.16)',
            color: '#111827',
            fontFamily: '"FangSong", "STFangsong", "SimSun", serif',
            fontSize: 16,
            lineHeight: 1.95,
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: 12, borderBottom: '2px solid #111827', fontSize: 15 }}>
              <span>南充市中心医院</span>
              <span>证据包编号：{ppiEvidenceBundle.bundleNo ?? '尚未生成'}</span>
            </div>
            <h1 style={{
              margin: '42px 0 26px',
              textAlign: 'center',
              fontFamily: '"SimHei", "Microsoft YaHei", sans-serif',
              fontSize: 26,
              letterSpacing: 0,
              lineHeight: 1.45,
            }}>
              {ppiSummaryReport.title ?? 'PPI 合理用药药学服务医保检查总结报告'}
            </h1>
            <div style={{ textAlign: 'center', color: '#4b5563', marginBottom: 34, fontSize: 14 }}>
              生成时间：{formatWorkflowTime(ppiEvidenceBundle.generatedAt) || '尚未生成'}　患者：{detailedPatient.name ? `${detailedPatient.name}（脱敏）` : '脱敏患者'}
            </div>
            {[
              ['一、患者基本信息脱敏摘要', ppiSummaryReport.patientSummary],
              ['二、触发原因', ppiSummaryReport.triggerSummary],
              ['三、AI 点评结论', ppiSummaryReport.aiConclusion],
              ['四、药师确认意见', ppiSummaryReport.pharmacistDecision],
              ['五、药学服务记录', ppiSummaryReport.serviceRecordSummary],
              ['六、收费候选依据', ppiSummaryReport.feeEvidence],
              ['七、HIS 回写结果', ppiSummaryReport.hisTrace],
              ['八、审计结论', ppiSummaryReport.auditConclusion],
            ].map(([label, value]) => (
              <section key={label} style={{ marginBottom: 18 }}>
                <h2 style={{
                  margin: '0 0 6px',
                  fontFamily: '"SimHei", "Microsoft YaHei", sans-serif',
                  fontSize: 19,
                  fontWeight: 700,
                  letterSpacing: 0,
                }}>
                  {label}
                </h2>
                <p style={{ margin: 0, textIndent: '2em' }}>{displayValue(value, '尚未生成。')}</p>
              </section>
            ))}
            {Array.isArray(ppiSummaryReport.riskSummary) && ppiSummaryReport.riskSummary.length > 0 && (
              <section style={{ marginBottom: 22 }}>
                <h2 style={{ margin: '0 0 6px', fontFamily: '"SimHei", "Microsoft YaHei", sans-serif', fontSize: 19 }}>
                  九、风险点明细
                </h2>
                {ppiSummaryReport.riskSummary.map((risk: any, idx: number) => (
                  <p key={`${risk.title ?? 'risk'}-${idx}`} style={{ margin: '0 0 8px', textIndent: '2em' }}>
                    {idx + 1}. {risk.title ?? '风险点'}（{risk.level ?? '未分级'}）：{risk.detail ?? '—'}。处理建议：{risk.recommendation ?? '—'}。
                  </p>
                ))}
              </section>
            )}
            {Array.isArray(ppiSummaryReport.evidenceBasis) && ppiSummaryReport.evidenceBasis.length > 0 && (
              <section style={{ marginBottom: 22 }}>
                <h2 style={{ margin: '0 0 6px', fontFamily: '"SimHei", "Microsoft YaHei", sans-serif', fontSize: 19 }}>
                  十、依据来源与登记证据
                </h2>
                {ppiSummaryReport.evidenceBasis.slice(0, 8).map((row: any, idx: number) => (
                  <p key={`${row.category ?? 'basis'}-${idx}`} style={{ margin: '0 0 8px', textIndent: '2em' }}>
                    {idx + 1}. {displayValue(row.category, '依据')}：{displayValue(row.sourceName, '未登记')}，引用位置：{evidenceMeta(row as EvidenceSource) || displayValue(row.title, '未登记')}。摘录/说明：{displayValue(row.quote, '未登记')}。状态：{evidenceStatusText(row.status, row.basisType) || displayValue(row.status, '已登记')}。
                  </p>
                ))}
              </section>
            )}
            {Array.isArray(ppiSummaryReport.signatureRecords) && ppiSummaryReport.signatureRecords.length > 0 && (
              <section style={{ marginBottom: 22 }}>
                <h2 style={{ margin: '0 0 6px', fontFamily: '"SimHei", "Microsoft YaHei", sans-serif', fontSize: 19 }}>
                  十一、签名与处理登记
                </h2>
                {ppiSummaryReport.signatureRecords.map((row: any, idx: number) => (
                  <p key={`${row.role ?? 'sign'}-${idx}`} style={{ margin: '0 0 8px', textIndent: '2em' }}>
                    {idx + 1}. {displayValue(row.role, '签名登记')}：{displayValue(row.signer, '未登记')}，{displayValue(row.action, '—')}，时间 {formatWorkflowTime(row.signedAt)}，哈希 {displayValue(row.signatureHash, '未形成')}。
                  </p>
                ))}
              </section>
            )}
            <div style={{ marginTop: 40, display: 'flex', justifyContent: 'flex-end' }}>
              <div style={{ textAlign: 'center', minWidth: 180 }}>
                <div>南充市中心医院</div>
                <div>{formatWorkflowTime(ppiEvidenceBundle.generatedAt) || '生成日期待定'}</div>
              </div>
            </div>
          </div>
        </Drawer>
	      {/* 三栏主体 */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        {/* ─── 左栏 ─── */}
        <div style={{
          width: leftW, flexShrink: 0,
          background: '#fafaf9', overflowY: 'auto',
        }}>
          <div style={{ padding: '10px 10px 6px', fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#a1a1aa' }}>
            待办
          </div>
          {buckets.filter((b) => role.visibleBuckets.includes(b.key)).map((b) => {
            const active = b.key === bucketKey;
            const count = bucketCount(b);
            const urgent = bucketReviewUrgent(b);
            return (
              <button key={b.key} onClick={() => setBucketKey(b.key)}
                style={{
                  width: '100%', padding: '7px 16px',
                  display: 'flex', alignItems: 'center', gap: 7,
                  background: active ? '#ffffff' : 'transparent',
                  border: 'none', borderLeft: active ? '2px solid #2563eb' : '2px solid transparent',
                  color: active ? '#2563eb' : '#3f3f46', cursor: 'pointer',
                  fontSize: 12, fontWeight: active ? 600 : 400, textAlign: 'left',
                  transition: 'all 120ms',
                  paddingLeft: 10,
                  paddingRight: 8,
                }}>
                <span style={{ fontSize: 13, color: active ? '#2563eb' : '#71717a' }}>{b.icon}</span>
                <span style={{ flex: 1 }}>{b.label}</span>
                {urgent > 0 && (
                  <Tooltip title={`住院诊查·药师建议待采纳 ${urgent} 条`}>
                    <span style={{
                      minWidth: 16, height: 16, padding: '0 5px', borderRadius: 8,
                      background: '#dc2626', color: '#fff', fontSize: 10, fontWeight: 700,
                      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                      fontFamily: "'JetBrains Mono'",
                    }}>{urgent}</span>
                  </Tooltip>
                )}
                <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: count > 0 ? (active ? '#2563eb' : '#71717a') : '#cbd5e1' }}>
                  {count}
                </span>
              </button>
            );
          })}

          {/* 我的归属 —— 点击 = 过滤中栏任务（toggle）；未对接后端时直接隐藏 */}
          {myMemberships.length > 0 && (
          <div style={{ padding: '12px 10px 5px', marginTop: 6, fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#a1a1aa' }}>
            我的归属
          </div>
          )}
          {myMemberships.map((m) => {
            const key = `${m.type}|${m.label}`;
            const active = originFilter === key;
            const c = originConf[m.type];
            return (
              <button key={key}
                onClick={() => setOriginFilter(active ? null : key)}
                style={{
                  width: '100%', padding: '5px 8px 5px 10px',
                  display: 'flex', alignItems: 'center', gap: 8,
                  background: active ? c.bg : 'transparent',
                  border: 'none', borderLeft: active ? `2px solid ${c.color}` : '2px solid transparent',
                  cursor: 'pointer', textAlign: 'left',
                  fontSize: 12, color: active ? c.color : '#3f3f46', fontWeight: active ? 600 : 400,
                  transition: 'all 120ms',
                }}>
                <span style={{ width: 5, height: 5, borderRadius: 3, background: c.color, flexShrink: 0 }} />
                <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.label}</span>
                <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: active ? c.color : '#a1a1aa' }}>
                  {m.count}
                </span>
              </button>
            );
          })}

          <div style={{ padding: '12px 10px 6px', marginTop: 6, fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#a1a1aa' }}>快捷入口</div>
          {role.quickAccess.map((q) => {
            // 把 roles.ts 里写的 label 映射到 quickCounts 的 4 个数字
            const keyMap: Record<string, 'myPatients' | 'myCohorts' | 'weeklyReports' | 'kbCount'> = {
              '我的患者': 'myPatients',
              '我的群组': 'myCohorts',
              '本周报告': 'weeklyReports',
              '知识库':   'kbCount',
            };
            const k = keyMap[q.label];
            const n = k && quickCounts ? (quickCounts as any)[k] : undefined;
            const display = typeof n === 'number' || (typeof n === 'string' && n !== '')
              ? n : (quickCounts ? 0 : '—');
            return (
              <button key={q.label} onClick={() => navigate(q.link)}
                style={{ width: '100%', padding: '5px 8px 5px 10px', display: 'flex', justifyContent: 'space-between',
                  background: 'transparent', border: 'none', color: '#3f3f46', cursor: 'pointer', fontSize: 12, textAlign: 'left' }}>
                <span>{q.label}</span>
                <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#a1a1aa' }}>{display}</span>
              </button>
            );
          })}
        </div>

        <Resizer onDrag={(dx) => setLeftW((w) => Math.max(112, Math.min(260, w + dx)))} />

        {/* ─── 中栏 ─── */}
        <div style={{ width: centerW, flexShrink: 0, display: 'flex', flexDirection: 'column' }}>
          <div style={{
            padding: '10px 8px 6px', flexShrink: 0,
            display: 'flex', alignItems: 'center',
          }}>
            <Input size="small" prefix={<SearchOutlined style={{ color: '#a1a1aa', fontSize: 11 }} />}
              placeholder="搜索患者 / 床号 / 任务" value={search} onChange={(e) => setSearch(e.target.value)} allowClear
              style={{ flex: 1, minWidth: 0, marginRight: 8 }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 0 }}>
            <Popover
              placement="bottomRight"
              trigger="click"
              content={
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 280 }}>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <Button size="small" type={dateRange[0].isSame(dayjs().startOf('day')) && dateRange[1].isSame(dayjs().endOf('day')) ? 'primary' : 'default'}
                      onClick={() => setDateRange([dayjs().startOf('day'), dayjs().endOf('day')])}>今天</Button>
                    <Button size="small"
                      onClick={() => setDateRange([dayjs().subtract(1, 'day').startOf('day'), dayjs().subtract(1, 'day').endOf('day')])}>昨天</Button>
                    <Button size="small"
                      onClick={() => setDateRange([dayjs().subtract(6, 'day').startOf('day'), dayjs().endOf('day')])}>近 7 天</Button>
                    <Button size="small"
                      onClick={() => setDateRange([dayjs().subtract(29, 'day').startOf('day'), dayjs().endOf('day')])}>近 30 天</Button>
                  </div>
                  <DatePicker.RangePicker
                    size="small" allowClear={false}
                    value={dateRange}
                    onChange={(v) => v && v[0] && v[1] && setDateRange([v[0].startOf('day'), v[1].endOf('day')])}
                  />
                </div>
              }
            >
              <Tooltip title={(() => {
                const isToday = dateRange[0].isSame(dayjs().startOf('day')) && dateRange[1].isSame(dayjs().endOf('day'));
                if (isToday) return '日期过滤（当前：今天）';
                const a = dateRange[0].format('MM/DD');
                const b = dateRange[1].format('MM/DD');
                return `日期过滤（${a}${dateRange[0].isSame(dateRange[1], 'day') ? '' : `–${b}`}）`;
              })()}>
                <Button size="small" type="text" style={{ padding: '0 4px', width: 24 }} icon={<CalendarOutlined style={{
                  color: dateRange[0].isSame(dayjs().startOf('day')) && dateRange[1].isSame(dayjs().endOf('day')) ? '#71717a' : '#2563eb',
                }} />} />
              </Tooltip>
            </Popover>
            <Popover
              placement="bottomRight"
              trigger="click"
              content={
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 160 }}>
                  {[
                    { value: 'high',   label: '高危', color: '#dc2626' },
                    { value: 'medium', label: '中危', color: '#d97706' },
                    { value: 'low',    label: '关注', color: '#2563eb' },
                  ].map((opt) => {
                    const checked = riskFilter.includes(opt.value);
                    return (
                      <div key={opt.value}
                        onClick={() => setRiskFilter(checked ? riskFilter.filter((v) => v !== opt.value) : [...riskFilter, opt.value])}
                        style={{
                          display: 'flex', alignItems: 'center', gap: 8,
                          padding: '6px 8px', borderRadius: 4, cursor: 'pointer', fontSize: 12,
                          background: checked ? 'rgba(37,99,235,0.06)' : 'transparent',
                        }}>
                        <span style={{ width: 8, height: 8, borderRadius: '50%', background: opt.color, opacity: checked ? 1 : 0.3 }} />
                        <span style={{ flex: 1 }}>{opt.label}</span>
                        {checked && <CheckOutlined style={{ fontSize: 11, color: '#2563eb' }} />}
                      </div>
                    );
                  })}
                  {riskFilter.length > 0 && (
                    <div onClick={() => setRiskFilter([])}
                      style={{ padding: '6px 8px', fontSize: 11, color: '#71717a', cursor: 'pointer', borderTop: '1px solid #f1f5f9', marginTop: 2, textAlign: 'center' }}>
                      清空
                    </div>
                  )}
                </div>
              }
            >
              <Tooltip title={riskFilter.length > 0 ? `风险（已选 ${riskFilter.length}）` : '风险过滤'}>
                <Button size="small" type="text" style={{ padding: '0 4px', width: 24, marginLeft: -4 }} icon={
                  <WarningFilled style={{ color: riskFilter.length > 0 ? '#dc2626' : '#71717a' }} />
                } />
              </Tooltip>
            </Popover>
            <Tooltip title="从后台重新拉取最新审方待办">
              <Button
                size="small"
                type="primary"
                ghost
                onClick={checkLatestTaskNow}
                style={{ height: 26, padding: '0 6px', fontSize: 11, marginLeft: 2 }}
                icon={<ReloadOutlined />}
              >
                查新
              </Button>
            </Tooltip>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 4, padding: '0 8px 8px', borderBottom: '1px solid #f1f5f9', flexWrap: 'wrap' }}>
            {[
              { key: 'active' as TaskListView, label: '待处理' },
              { key: 'done' as TaskListView, label: '已处理' },
              { key: 'archived' as TaskListView, label: '已归档' },
              { key: 'all' as TaskListView, label: '全部' },
            ].map((v) => (
              <Button
                key={v.key}
                size="small"
                type={taskListView === v.key ? 'primary' : 'default'}
                onClick={() => {
                  setTaskListView(v.key);
                  setSuppressAutoSelect(false);
                  setSelectedId(null);
                }}
                style={{ height: 24, fontSize: 11, padding: '0 7px' }}
              >
                {v.label}
              </Button>
            ))}
          </div>

          <div style={{ flex: 1, overflowY: 'auto' }}>
            {filtered.length === 0 && (
              <EmptyState
                icon={todoTasks.length === 0 ? 'inbox' : 'filter'}
                title={todoTasks.length === 0 ? '待办接入就绪' : '没有匹配的任务'}
                minHeight={320}
              />
            )}
            {groupedFiltered.map((group) => (
              <div key={group.key}>
                <div style={{
                  position: 'sticky', top: 0, zIndex: 1,
                  padding: '7px 10px 4px', background: 'rgba(255,255,255,0.96)',
                  fontSize: 11, color: '#71717a', fontWeight: 600,
                  display: 'flex', justifyContent: 'space-between',
                }}>
                  <span>{group.label}</span>
                  <span>{group.items.length} 条</span>
                </div>
                {group.items.map((t) => {
                  const active = sameId(t.id, selected?.id);
                  const tc = typeConf[t.type];
                  const archived = isTaskArchived(t);
                  const medStatus = medicationStatusInfo(t.medicationStatus, t.medicationEndedAt, t.medicationDeletedAt);
                  return (
                    <div key={t.id} onClick={() => { setSuppressAutoSelect(false); setSelectedId(t.id); }}
                      style={{
                        margin: '1px 6px',
                        padding: '8px 9px',
                        borderRadius: 8,
                        background: active ? '#eff6ff' : 'transparent',
                        cursor: 'pointer',
                        transition: 'background 120ms',
                      }}
                      onMouseEnter={(e) => { if (!active) (e.currentTarget as HTMLElement).style.background = '#fafafa'; }}
                      onMouseLeave={(e) => { if (!active) (e.currentTarget as HTMLElement).style.background = 'transparent'; }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 3 }}>
                        {t.riskLevel && <RiskBadge level={t.riskLevel} />}
                        <span style={{ fontSize: 11, color: tc.color, fontWeight: 600 }}>{tc.label}</span>
                        <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa' }}>
                          {dayjs(t.createdAt).isValid() ? dayjs(t.createdAt).format('HH:mm') : ''}
                        </span>
                        {medStatus && medStatus.kind !== 'active' && (
                          <span style={{
                            padding: '1px 5px',
                            borderRadius: 4,
                            border: `1px solid ${medStatus.border}`,
                            background: medStatus.bg,
                            color: medStatus.color,
                            fontSize: 10,
                            fontWeight: 700,
                            lineHeight: '16px',
                          }}>
                            {medStatus.label}
                          </span>
                        )}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ fontSize: 12, fontWeight: 600, color: '#09090b', marginBottom: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {t.patientName ?? '—'} <span style={{ fontFamily: "'JetBrains Mono'", color: '#a1a1aa', fontWeight: 400, marginLeft: 4 }}>{t.bedNo}</span>
                          </div>
                          <div style={{ fontSize: 11, color: '#3f3f46', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {t.title}
                          </div>
                        </div>
                        <Button
                          size="small"
                          type="text"
                          onClick={(e) => {
                            e.stopPropagation();
                            void (archived ? restoreTask(t) : archiveTask(t));
                          }}
                          style={{ flexShrink: 0, height: 22, padding: '0 4px', fontSize: 11, color: archived ? '#2563eb' : '#71717a' }}
                        >
                          {archived ? '恢复' : '归档'}
                        </Button>
                      </div>
                      {(t.origins ?? []).length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                          {t.origins!.map((o, i) => (
                            <Tooltip key={i} title={o.detail}>
                              <span style={{
                                fontSize: 10, padding: '1px 6px', borderRadius: 3,
                                background: originConf[o.type]?.bg, color: originConf[o.type]?.color,
                                display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 500,
                              }}>
                                <span style={{ width: 4, height: 4, borderRadius: 2, background: originConf[o.type]?.color }} />
                                {o.label}
                              </span>
                            </Tooltip>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        <Resizer onDrag={(dx) => setCenterW((w) => Math.max(220, Math.min(520, w + dx)))} />

        {/* ─── 右栏：完整任务报告 ─── */}
        <div style={{ flex: 1, minWidth: 480, display: 'flex', flexDirection: 'column', background: '#f8fafc' }}>
          {!selected ? (
            <EmptyState
              icon="inbox"
              title="选择左侧任务查看详情"
              minHeight={520}
            />
          ) : !patientHasData ? (
            <EmptyState
              icon="patient"
              title="患者档案接入就绪"
              minHeight={520}
            />
          ) : (
            <>
              {/* 单据标题条 已删除（顶部仅保留全局 AppHeader） */}
              <div style={{ display: 'none' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: 14, fontWeight: 600, color: '#09090b', letterSpacing: '-0.005em' }}>
                    住院医嘱审查单
                  </span>
                  <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>
                    RPT-{selected.id}
                  </span>
                  <span style={{ fontSize: 10, padding: '2px 7px', background: '#fef2f2', color: '#dc2626', borderRadius: 4, fontWeight: 600, border: '1px solid #fecaca' }}>
                    高风险
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 11, color: '#71717a' }}>
                  <span>{new Date(selected.createdAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
                  <span style={{ color: '#d4d4d8' }}>·</span>
                  <span>医嘱审核 #5 v4.1</span>
                  {selected.link && (
                    <Tooltip title="打开完整审方页">
                      <Button size="small" type="text" icon={<ArrowRightOutlined />} onClick={() => navigate(selected.link!)} />
                    </Tooltip>
                  )}
                </div>
              </div>

              <div style={{ flex: 1, overflow: 'hidden', background: '#f8fafc', display: 'flex', flexDirection: 'column' }}>
                <div style={{ flexShrink: 0, padding: '10px 24px 0 14px', background: '#f8fafc' }}>
                  <DateTimeline
                    days={days}
                    selectedDay={selectedDay}
                    setSelectedDay={(v) => { setSelectedDay(v); setArchiveDateRange(null); }}
                    admissionDate={admissionDate}
                    totalDays={totalDays}
                    dateRange={archiveDateRange}
                    setDateRange={(r) => { setArchiveDateRange(r); setSelectedDay('all'); }}
                  />
                  <Tabs
                    size="small"
                    activeKey={detailTab}
                    onChange={setDetailTab}
                    items={detailTabs.map(({ key, label }) => ({ key, label }))}
                    tabBarStyle={{ margin: 0, padding: '0 4px' }}
                  />
                </div>
                <div
                  ref={bodyScrollRef}
                  style={{ flex: 1, overflowY: 'auto', padding: '10px 24px 10px 14px', scrollbarGutter: 'stable' }}
                >
                  {detailTabs.find((tab) => tab.key === detailTab)?.children ?? detailTabs[0].children}
                </div>
              </div>

              {/* 决策按钮 */}
              <div style={{
                padding: '10px 14px', flexShrink: 0,
                background: '#ffffff',
                boxShadow: '0 -4px 12px -8px rgba(15, 23, 42, 0.06)',
                display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'flex-end',
              }}>
                {reviewDecisionClosed ? (
                  <span style={{
                    padding: '5px 10px',
                    borderRadius: 6,
                    background: '#dcfce7',
                    color: '#15803d',
                    fontSize: 12,
                    fontWeight: 700,
                  }}>
                    药师已确认，服务记录与证据已归档
                  </span>
                ) : (
                  <>
	                    <Button
	                      size="small"
	                      icon={<StopOutlined />}
	                      loading={workflowBusy === 'reject'}
	                      disabled={ppiAiResultLoading}
	                      onClick={() => decide('reject')}
	                      style={{ color: '#dc2626', borderColor: '#fecaca' }}
	                    >{isPrescriptionReview ? '不采纳 AI 建议' : '驳回'}</Button>
                    <Button
	                      size="small"
	                      icon={<RollbackOutlined />}
	                      loading={workflowBusy === 'amend'}
	                      disabled={ppiAiResultLoading}
	                      onClick={() => decide('amend')}
	                    >{isPrescriptionReview ? '要求退改' : '退改'}</Button>
                    <Button
                      size="small"
	                      type="primary"
	                      icon={<CheckOutlined />}
	                      loading={workflowBusy === 'approve'}
	                      disabled={ppiAiResultLoading}
	                      onClick={() => decide('approve')}
	                    >{isPrescriptionReview ? '采纳 AI 建议' : '通过'}</Button>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* Section Box —— 柔化无边框 + anchor + 数据来源徽章 */
type DataSource = 'HIS' | 'LIS' | 'PACS' | 'EMR' | '护理' | 'Skill' | 'AI';
const sourceColor: Record<DataSource, string> = {
  HIS:  '#2563eb',
  LIS:  '#7c3aed',
  PACS: '#0891b2',
  EMR:  '#0369a1',
  '护理': '#16a34a',
  Skill: '#d97706',
  AI:   '#dc2626',
};

function HisBox({ id, title, children, danger, source }: { id?: string; title: string; children: React.ReactNode; danger?: boolean; source?: DataSource | DataSource[] }) {
  const sources = Array.isArray(source) ? source : source ? [source] : [];
  return (
    <div
      id={id}
      style={{
        background: '#ffffff',
        borderRadius: 10,
        marginBottom: 10,
        overflow: 'hidden',
        boxShadow: '0 0 0 1px rgba(15, 23, 42, 0.04)',
        scrollMarginTop: 16,
      }}>
      <div style={{
        padding: '10px 16px 6px',
        color: '#0f172a',
        fontSize: 12, fontWeight: 600,
        letterSpacing: '0.01em',
        display: 'flex', alignItems: 'center', gap: 8,
      }}>
        <span style={{
          width: 3, height: 12,
          background: danger ? '#dc2626' : '#2563eb',
          borderRadius: 2,
        }} />
        <span style={{ flex: 1 }}>{title}</span>
        {sources.map((s) => (
          <span key={s} style={{
            fontSize: 9, padding: '1px 6px', borderRadius: 3,
            background: sourceColor[s] + '14',  // 8% opacity
            color: sourceColor[s],
            fontFamily: "'JetBrains Mono'", fontWeight: 600, letterSpacing: '0.04em',
          }}>
            {s}
          </span>
        ))}
      </div>
      {children}
    </div>
  );
}

/* 病史长文本行 —— 标签 + 多行 wrap */
function BlockLine({ k, v }: { k: string; v?: string | null }) {
  if (!v || v.trim() === '；；' || v.trim() === '') return null;
  return (
    <div style={{ display: 'flex', gap: 10, marginBottom: 6 }}>
      <span style={{ width: 64, flexShrink: 0, color: '#71717a', fontSize: 11, paddingTop: 1 }}>{k}</span>
      <span style={{ flex: 1, color: '#0f172a' }}>{v}</span>
    </div>
  );
}

/* 信息网格 —— 去单元格 border，靠极浅背景区分 */
function HisGrid({ items, cols = 2 }: {
  items: { k: string; v?: string | null; bold?: boolean; danger?: boolean; warn?: boolean; success?: boolean; span?: number }[];
  cols?: 2 | 3;
}) {
  const labelW = cols === 2 ? '90px' : '76px';
  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: cols === 2
        ? `${labelW} 1fr ${labelW} 1fr`
        : `${labelW} 1fr ${labelW} 1fr ${labelW} 1fr`,
      fontSize: 12,
      padding: '4px 8px 10px',
    }}>
      {items.map((it, i) => (
        <div key={i} style={{ display: 'contents' }}>
          <div style={{
            padding: '5px 8px',
            color: '#71717a', fontSize: 11,
            whiteSpace: 'nowrap', display: 'flex', alignItems: 'center',
          }}>
            {it.k}
          </div>
          <div style={{
            padding: '5px 8px',
            color: it.danger ? '#dc2626' : it.warn ? '#d97706' : it.success ? '#16a34a' : '#0f172a',
            fontWeight: it.bold ? 600 : 400,
            gridColumn: it.span === 2 ? 'span 3' : undefined,
            display: 'flex', alignItems: 'center',
          }}>
            {it.v ?? '—'}
          </div>
        </div>
      ))}
    </div>
  );
}
