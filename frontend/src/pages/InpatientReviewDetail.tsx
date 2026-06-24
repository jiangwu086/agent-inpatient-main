// 住院诊查报告详情 · 报告式呈现：信息汇总 + 七维分析（每段带小结）+ 药师复核
import { Button, Tag, Table, Input, message, Empty } from 'antd';
import { ArrowLeftOutlined, CheckCircleFilled, CloseCircleFilled, BellFilled, SyncOutlined, FileTextOutlined } from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { EmptyState } from '@/components/EmptyState';
import { useApiQuery, useApiMutation } from '@/hooks/useApi';
import { inpatientReviewApi, type InpatientReviewDetail } from '@/api/inpatientReview';
import { ReportPreviewModal } from '@/components/inpatient/ReportPreviewModal';

const { TextArea } = Input;
const BORDER = '1px solid #dbe3ec';

const STATUS_META: Record<string, { label: string; bg: string; fg: string }> = {
  running:        { label: '分析中',     bg: '#e6f4ff', fg: '#0958d9' },
  pending_review: { label: '待药师复核', bg: '#fff7e6', fg: '#d46b08' },
  approved:       { label: '已通过·已提醒医生', bg: '#f6ffed', fg: '#389e0d' },
  dismissed:      { label: '已驳回',     bg: '#f5f5f5', fg: '#595959' },
  failed:         { label: '失败',       bg: '#fff1f0', fg: '#cf1322' },
};
const LEVEL: Record<string, { label: string; fg: string; bg: string; bd: string }> = {
  high:   { label: '严重', fg: '#cf1322', bg: '#fff1f0', bd: '#ffa39e' },
  medium: { label: '中度', fg: '#d46b08', bg: '#fff7e6', bd: '#ffd591' },
  low:    { label: '提示', fg: '#0958d9', bg: '#e6f4ff', bd: '#91caff' },
};
const VERDICT: Record<string, { label: string; fg: string; bg: string }> = {
  effective:         { label: '有效',     fg: '#389e0d', bg: '#f6ffed' },
  ineffective:       { label: '无效',     fg: '#cf1322', bg: '#fff1f0' },
  uncertain:         { label: '难判定',   fg: '#d46b08', bg: '#fff7e6' },
  insufficient_data: { label: '证据不足', fg: '#595959', bg: '#f5f5f5' },
};
const KIND_LABEL: Record<string, string> = { incompatibility: '配伍禁忌', sequence: '给药顺序', interaction: '相互作用' };
// 英文枚举值汉化
const MED_STATUS: Record<string, string> = { active: '在用', stopped: '已停', completed: '已完成', cancelled: '已取消', 'on-hold': '暂停', suspended: '暂停', 'entered-in-error': '误录', draft: '草拟', unknown: '未知' };
const CONF_ZH: Record<string, string> = { high: '高', medium: '中', low: '低' };
const LIKELIHOOD_ZH: Record<string, string> = { high: '高', medium: '中', low: '低', possible: '可能', probable: '很可能', likely: '较可能', unlikely: '不太可能', confirmed: '确认', certain: '确认' };
const zh = (map: Record<string, string>, v?: string) => (v ? (map[String(v).toLowerCase()] ?? v) : '—');

const SECTIONS = [
  { key: 'info',     no: '一', short: '用药信息', title: '用药信息（资料汇总）', kind: 'info' as const },
  { key: 'rational', no: '二', short: '用药合理性', title: '用药合理性', kind: 'analysis' as const },
  { key: 'combo',    no: '三', short: '联合用药', title: '联合用药（相互作用 / 配伍 / 溶媒 / 重整）', kind: 'analysis' as const },
  { key: 'effect',   no: '四', short: '有效性',   title: '既往用药有效性评估', kind: 'analysis' as const, hot: true },
  { key: 'safety',   no: '五', short: '安全性',   title: '安全性（高风险提示）', kind: 'analysis' as const },
  { key: 'economy',  no: '六', short: '经济性',   title: '经济性（重复 / 可优化）', kind: 'analysis' as const },
  { key: 'adr',      no: '七', short: '不良反应', title: '不良反应排查（疑似）', kind: 'analysis' as const },
  { key: 'advice',   no: '八', short: '处置建议', title: '药师建议（给医生 / 给患者）', kind: 'analysis' as const },
];

function LevelTag({ v }: { v?: string }) {
  const l = v ? LEVEL[v] : null;
  if (!l) return <span style={{ color: '#bbb' }}>—</span>;
  return <span style={{ display: 'inline-block', minWidth: 36, textAlign: 'center', padding: '1px 8px', fontSize: 12, fontWeight: 600, color: l.fg, background: l.bg, border: `1px solid ${l.bd}`, borderRadius: 3 }}>{l.label}</span>;
}
function SourceTag({ src }: { src?: string }) {
  if (!src) return <span style={{ color: '#bbb' }}>—</span>;
  const kb = src !== 'LLM推断';
  return <Tag color={kb ? 'green' : 'default'} style={{ marginInlineEnd: 0 }}>{kb ? `${src}` : 'LLM 疑似'}</Tag>;
}

// 明细折叠（次要，纯文字链接，无框）
function Detail({ count, label, open, onToggle, children }: { count: number; label: string; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  if (count <= 0) return null;
  return (
    <div style={{ marginTop: 8 }}>
      <button onClick={onToggle} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#64748b', background: 'transparent', border: 'none', padding: 0, cursor: 'pointer' }}>
        <span style={{ fontSize: 10 }}>{open ? '▾' : '▸'}</span>{open ? '收起明细' : `展开明细 · ${label} ${count} 项`}
      </button>
      {open && <div style={{ marginTop: 10 }}>{children}</div>}
    </div>
  );
}

// 段落状态配色（驱动重点：红=严重 橙=关注 蓝=提示 绿=未见异常 灰=资料 蓝实心=待处置）
const TONE: Record<string, { c: string; bg: string; bd: string; label: string }> = {
  high:   { c: '#cf1322', bg: '#fff1f0', bd: '#ffccc7', label: '需重点处理' },
  medium: { c: '#d46b08', bg: '#fff7e6', bd: '#ffe0b3', label: '需关注' },
  low:    { c: '#0958d9', bg: '#e6f4ff', bd: '#bae0ff', label: '提示' },
  ok:     { c: '#389e0d', bg: '#f6ffed', bd: '#d9f7be', label: '未见异常' },
  info:   { c: '#64748b', bg: '#eef1f5', bd: '#e2e8f0', label: '资料汇总' },
  action: { c: '#2563eb', bg: '#e8f0ff', bd: '#bcd4ff', label: '待处置' },
};

// 文档式小标题（编号色 + 右侧状态徽标，下划线）
function SecHead({ sec, count, tone }: { sec: typeof SECTIONS[number]; count: number; tone: string }) {
  const t = TONE[tone] ?? TONE.info;
  const info = tone === 'info';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingBottom: 8, borderBottom: `2px solid ${t.bg}`, marginBottom: 10 }}>
      <span style={{ width: 22, height: 22, borderRadius: 4, flexShrink: 0, background: t.c, color: '#fff', fontSize: 12, fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>{sec.no}</span>
      <span style={{ fontSize: 15, fontWeight: 700, color: info ? '#475569' : '#1f3a5f' }}>{sec.title}</span>
      {count != null && <span style={{ fontSize: 12, color: '#94a3b8' }}>· {count} 项</span>}
      {sec.hot && <span style={{ fontSize: 12, color: '#2563eb', fontWeight: 600 }}>★</span>}
      <span style={{ marginLeft: 'auto', fontSize: 12, fontWeight: 700, color: t.c, background: t.bg, border: `1px solid ${t.bd}`, padding: '2px 10px', borderRadius: 4 }}>
        {tone === 'ok' ? '✓ ' : tone === 'high' ? '● ' : ''}{info ? '资料汇总 · 非分析结论' : t.label}
      </span>
    </div>
  );
}

// 信息汇总段（扁平，灰色标题）
function InfoSection({ sec, children, note, count, open, onToggle }: { sec: typeof SECTIONS[number]; children: React.ReactNode; note: string; count: number; open: boolean; onToggle: () => void }) {
  return (
    <div id={`sec-${sec.key}`} style={{ padding: '18px 0', scrollMarginTop: 56 }}>
      <SecHead sec={sec} count={count} tone="info" />
      <div style={{ fontSize: 13.5, color: '#475569', lineHeight: 1.8 }}>{note}</div>
      <Detail count={count} label="用药清单" open={open} onToggle={onToggle}>{children}</Detail>
    </div>
  );
}

// 分析段（扁平，结论为主，左侧色条 + 状态色驱动重点）
function Section({ sec, summary, count, tone, open, onToggle, children }: { sec: typeof SECTIONS[number]; summary: string; count: number; tone: string; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  const t = TONE[tone] ?? TONE.info;
  const attention = tone === 'high' || tone === 'medium';
  return (
    <div id={`sec-${sec.key}`} style={{ padding: '18px 0', scrollMarginTop: 56 }}>
      <SecHead sec={sec} count={count} tone={tone} />
      <div style={{ display: 'flex', gap: 0, borderLeft: `3px solid ${t.c}`, background: attention ? t.bg : 'transparent', borderRadius: 4, padding: attention ? '10px 14px' : '4px 14px' }}>
        <div style={{ fontSize: 14.5, lineHeight: 1.9, color: tone === 'ok' ? '#64748b' : '#1f2937' }}>
          <span style={{ fontWeight: 700, color: t.c, marginRight: 4 }}>结论</span>
          <span style={{ color: '#94a3b8', marginRight: 6 }}>·</span>
          {summary}
        </div>
      </div>
      <Detail count={count} label="明细" open={open} onToggle={onToggle}>{children}</Detail>
    </div>
  );
}

const tblProps = { size: 'small' as const, bordered: false, pagination: false as const, rowKey: (_: any, i?: number) => String(i) };
function emptyHint(text: string) { return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={text} style={{ margin: '4px 0' }} />; }
function sevCount(arr: any[]): { high: number; medium: number; low: number } {
  const c = { high: 0, medium: 0, low: 0 };
  for (const x of arr) if (x?.severity && (c as any)[x.severity] != null) (c as any)[x.severity]++;
  return c;
}

// 路由页：薄包装
export default function InpatientReviewDetail() {
  const { id } = useParams();
  return <ReviewReportView reportId={String(id ?? '')} />;
}

// 报告主体：既可整页（路由）也可放抽屉（传 onClose → 抽屉模式，文档式呈现）
export function ReviewReportView({ reportId, onClose }: { reportId: string; onClose?: () => void }) {
  const inDrawer = !!onClose;
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [note, setNote] = useState('');
  const [active, setActive] = useState('info');
  const [previewOpen, setPreviewOpen] = useState(false);
  // 明细默认全部展开
  const [open, setOpen] = useState<Record<string, boolean>>(() => Object.fromEntries(SECTIONS.map((s) => [s.key, true])));
  const toggle = (k: string) => setOpen((s) => ({ ...s, [k]: !s[k] }));

  const { data, isLoading } = useApiQuery(
    ['inpatient-review', reportId],
    () => inpatientReviewApi.detail(reportId),
    { enabled: reportId !== '', refetchInterval: (q: any) => (q.state.data?.status === 'running' ? 3000 : false) },
  );
  const r: InpatientReviewDetail | undefined = data;

  const reviewMut = useApiMutation(
    (vars: { decision: 'approved' | 'dismissed' }) => inpatientReviewApi.review(reportId, { decision: vars.decision, note }),
    {
      onSuccess: (res: any, vars) => {
        if (vars.decision === 'approved') message.success(res?.doctorNotified ? '已通过并提醒医生' : '已通过');
        else message.success('已驳回');
        qc.invalidateQueries({ queryKey: ['inpatient-review', reportId] });
        qc.invalidateQueries({ queryKey: ['inpatient-reviews', 'list'] });
      },
      onError: (e: any) => message.error(e?.message ?? '复核失败'),
    },
  );

  const retryMut = useApiMutation(
    () => inpatientReviewApi.retry(reportId),
    {
      onSuccess: () => {
        message.success('已重新发起，正在后台重跑…');
        qc.invalidateQueries({ queryKey: ['inpatient-review', reportId] });
        qc.invalidateQueries({ queryKey: ['inpatient-reviews', 'list'] });
      },
      onError: (e: any) => message.error(e?.message ?? '重跑失败'),
    },
  );

  if (isLoading) return <div style={{ padding: 24 }}>加载中…</div>;
  if (!r) return <EmptyState title="报告不存在" description="该住院诊查报告未找到" />;

  const sm = STATUS_META[r.status] ?? { label: r.status, bg: '#f5f5f5', fg: '#595959' };
  const effectiveness = r.effectiveness_json?.assessments ?? [];
  const findings = r.drug_findings_json?.findings ?? [];
  const interactions = r.interactions_json?.interactions ?? [];
  const reconciliation = r.interactions_json?.reconciliation ?? [];
  const duplicates = r.interactions_json?.duplicates ?? [];
  const solventNotes = r.interactions_json?.solvent_notes ?? [];
  const signals = r.adverse_signals_json?.signals ?? [];
  const doctorAdvice = r.advice_doctor_json ?? [];
  const patientAdvice = r.advice_patient_json ?? [];
  const drugMap = new Map<string, any>();
  for (const d of (r.timeline_json?.drug_periods ?? [])) {
    const k = d.drug_name;
    if (!drugMap.has(k)) drugMap.set(k, { ...d, count: 1 });
    else drugMap.get(k).count++;
  }
  const drugPeriods = Array.from(drugMap.values());
  const diagnoses = r.timeline_json?.diagnoses ?? [];
  const step = r.current_step ?? 0;
  const running = r.status === 'running';

  // 派生：安全性（禁忌/高危单药 + 严重相互作用/配伍禁忌）
  const safetyItems = [
    ...findings.filter((f) => f.severity === 'high' || String(f.issue ?? '').includes('禁忌'))
      .map((f) => ({ type: '单药', drug: f.drug, note: f.issue, severity: f.severity, source: f.source })),
    ...interactions.filter((it: any) => it.severity === 'high' || it.kind === 'incompatibility')
      .map((it: any) => ({ type: KIND_LABEL[it.kind] || '相互作用', drug: `${it.drugA ?? ''} ＋ ${it.drugB ?? ''}`, note: it.mechanism, severity: it.severity, source: it.source })),
  ];

  const sevAll = sevCount(findings);
  const sevInt = sevCount(interactions);
  const sev = { high: sevAll.high + sevInt.high, medium: sevAll.medium + sevInt.medium, low: sevAll.low + sevInt.low };
  const effIssuesArr = effectiveness.filter((e) => e.verdict && e.verdict !== 'effective');
  const totalWarn = findings.length + interactions.length + duplicates.length + solventNotes.length + signals.length;

  // ── 各段小结（由结构化结果计算）──
  const dxText = diagnoses.map((d: any) => d.source_label || d.source_code).join('、') || '—';
  const infoNote = `本次住院诊查纳入 ${drugPeriods.length} 种用药，涉及诊断：${dxText}。以下为各药用药区间，作为后续合理性 / 有效性 / 安全性分析的事实基础（仅资料汇总，不含结论）。`;

  const topHigh = findings.find((f) => f.severity === 'high');
  const sumRational = findings.length === 0
    ? '经审查，在用药物单药层面未发现明显合理性问题（适应症 / 剂量 / 禁忌 / 用法均无异常提示）。'
    : `审查发现 ${findings.length} 项单药合理性问题（严重 ${sevAll.high} / 中度 ${sevAll.medium} / 提示 ${sevAll.low}）${topHigh ? `，其中最需关注「${topHigh.drug}：${topHigh.issue}」` : ''}。详见下表，来源已标注说明书 / 指南或 LLM 疑似。`;

  const comboN = interactions.length + solventNotes.length + reconciliation.length;
  const sumCombo = comboN === 0
    ? '未发现需关注的药物相互作用、配伍禁忌或溶媒适宜性问题。'
    : `发现联合用药相关 ${comboN} 项：相互作用 ${interactions.length}、溶媒适宜性 ${solventNotes.length}、用药重整建议 ${reconciliation.length}${sevInt.high > 0 ? `，其中严重 ${sevInt.high} 项需优先处理` : ''}。`;

  const topEff = effIssuesArr[0];
  const sumEffect = effectiveness.length === 0
    ? '本次无可评估的既往用药有效性数据。'
    : effIssuesArr.length === 0
      ? `已评估 ${effectiveness.length} 种既往用药，有效性总体可，未见明确无效或存疑。`
      : `评估 ${effectiveness.length} 种既往用药，其中 ${effIssuesArr.length} 种有效性存疑${topEff ? `（如「${topEff.drug}」判定为${VERDICT[topEff.verdict ?? '']?.label ?? topEff.verdict}）` : ''}。判定依据用药区间与化验 / 病程指标的对应趋势，建议结合疗效复核。`;

  const sumSafety = safetyItems.length === 0
    ? '未发现用药禁忌、严重相互作用或配伍禁忌等高风险安全性问题。'
    : `汇总高风险安全性问题 ${safetyItems.length} 项（用药禁忌 / 严重相互作用 / 配伍禁忌），请优先处置，详见下表。`;

  const sumEconomy = duplicates.length === 0
    ? '未发现重复用药等明显可优化的用药经济性问题。'
    : `发现 ${duplicates.length} 组重复 / 同类用药，停用其一可减少不必要用药与相应费用，详见下表。`;

  const topSig = signals[0];
  const sumAdr = signals.length === 0
    ? '未发现疑似药源性不良反应信号。'
    : `排查到疑似药源性不良反应 ${signals.length} 项${topSig ? `（如「${topSig.drug}：${topSig.suspected_reaction}」）` : ''}，建议结合临床表现与异常指标进一步确认。`;

  const sumAdvice = `形成给医生用药调整建议 ${doctorAdvice.length} 条、患者用药教育 ${patientAdvice.length} 条。${r.status === 'approved' ? '本报告已由药师复核通过并提醒医生' + (r.doctor_task_status === 'handled' ? '，医生已采纳' : '') + '。' : r.status === 'pending_review' ? '待药师复核后推送医生。' : ''}`;

  // ── 诊查总评（整份结论）──
  const risk = sev.high > 0
    ? { label: '高风险', fg: '#cf1322', bg: '#fff1f0', bd: '#ffa39e' }
    : sev.medium > 0
      ? { label: '中风险', fg: '#d46b08', bg: '#fff7e6', bd: '#ffd591' }
      : totalWarn > 0
        ? { label: '低风险', fg: '#0958d9', bg: '#e6f4ff', bd: '#91caff' }
        : { label: '未见明显异常', fg: '#389e0d', bg: '#f6ffed', bd: '#b7eb8f' };
  const keyPoints: Array<{ tag: string; fg: string; text: string }> = [];
  const contraItems = findings.filter((f) => f.severity === 'high' || String(f.issue ?? '').includes('禁忌'));
  if (contraItems.length) keyPoints.push({ tag: '用药禁忌/高危', fg: '#cf1322', text: contraItems.map((c) => c.drug).filter(Boolean).join('、') + `（如：${String(contraItems[0].issue ?? '').slice(0, 40)}）` });
  const sevInteractions = interactions.filter((it: any) => it.severity === 'high' || it.kind === 'incompatibility');
  if (sevInteractions.length) keyPoints.push({ tag: '严重联合用药', fg: '#cf1322', text: sevInteractions.map((it: any) => `${it.drugA}＋${it.drugB}`).slice(0, 3).join('；') });
  if (effIssuesArr.length) keyPoints.push({ tag: '有效性存疑', fg: '#7c3aed', text: effIssuesArr.map((e) => `${e.drug}（${VERDICT[e.verdict ?? '']?.label ?? e.verdict}）`).slice(0, 3).join('、') + (effIssuesArr.length > 3 ? ` 等 ${effIssuesArr.length} 项` : '') });
  if (signals.length) keyPoints.push({ tag: '疑似不良反应', fg: '#db2777', text: signals.map((s) => `${s.drug}（${s.suspected_reaction}）`).slice(0, 2).join('、') + (signals.length > 2 ? ` 等 ${signals.length} 项` : '') });
  const disposition = `已形成给医生用药调整建议 ${doctorAdvice.length} 条、患者用药教育 ${patientAdvice.length} 条。` +
    (r.status === 'approved'
      ? (r.doctor_task_status === 'handled' ? '药师已复核通过，医生已采纳。' : '药师已复核通过并推送医生，待采纳。')
      : r.status === 'pending_review' ? '待药师复核后推送医生。' : '');

  // 每段风险状态（驱动配色重点）
  const secTone: Record<string, string> = {
    rational: findings.length === 0 ? 'ok' : sevAll.high > 0 ? 'high' : sevAll.medium > 0 ? 'medium' : 'low',
    combo: comboN === 0 ? 'ok' : sevInt.high > 0 ? 'high' : sevInt.medium > 0 ? 'medium' : 'low',
    effect: effectiveness.length === 0 ? 'info' : effIssuesArr.some((e) => e.verdict === 'ineffective') ? 'high' : effIssuesArr.length > 0 ? 'medium' : 'ok',
    safety: safetyItems.length === 0 ? 'ok' : safetyItems.some((s) => s.severity === 'high') ? 'high' : 'medium',
    economy: duplicates.length === 0 ? 'ok' : 'low',
    adr: signals.length === 0 ? 'ok' : 'medium',
    advice: doctorAdvice.length > 0 ? 'action' : 'ok',
  };

  const jumpTo = (key: string) => { setActive(key); document.getElementById(`sec-${key}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  const genderAge = `${r.patient_gender === 'male' ? '男' : r.patient_gender === 'female' ? '女' : ''}${r.patient_age ? ` ${r.patient_age}岁` : ''}`.trim();

  const InfoCell = ({ label, value }: { label: string; value?: React.ReactNode }) => (
    <span style={{ fontSize: 13, whiteSpace: 'nowrap' }}>
      <span style={{ color: '#8a99ab' }}>{label}　</span>
      <span style={{ color: '#1f2937', fontWeight: 600 }}>{value ?? '—'}</span>
    </span>
  );

  return (
    <div className="ir-rpt" style={inDrawer
      ? { background: '#fff', borderRadius: 4, padding: '20px 38px 32px', maxWidth: 900, margin: '0 auto', boxShadow: '0 1px 6px rgba(15,23,42,0.08)' }
      : { margin: '-8px 0' }}>
      <style>{`
        .ir-rpt .ant-table-thead>tr>th{background:#f4f6f9;color:#475569;font-weight:600;padding:8px 12px;border:0}
        .ir-rpt .ant-table-tbody>tr>td{padding:9px 12px;border-bottom:1px solid #f0f2f5}
        .ir-rpt .ant-table-tbody>tr:last-child>td{border-bottom:0}
        .ir-rpt .ir-sheet>div{border-bottom:1px solid #eef1f5}
        .ir-rpt .ir-sheet>div:last-child{border-bottom:none}
      `}</style>

      {inDrawer && (
        <div style={{ textAlign: 'center', paddingBottom: 16, marginBottom: 16, borderBottom: '2px solid #1f3a5f' }}>
          <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: 2, color: '#1f3a5f' }}>住院诊查报告</div>
          <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>六步整体用药分析 · 药师审定</div>
        </div>
      )}

      {/* 报告抬头：患者信息条 */}
      <div style={{ border: inDrawer ? 'none' : BORDER, borderRadius: 6, background: '#fff', marginBottom: 12, padding: inDrawer ? '0 0 12px' : '14px 18px', borderBottom: inDrawer ? '1px solid #eef1f5' : undefined }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
            {!inDrawer && <Button size="small" icon={<ArrowLeftOutlined />} onClick={() => navigate('/inpatient-reviews')} />}
            <span style={{ fontSize: 18, fontWeight: 700, color: '#0f172a' }}>{r.patient_name || '患者'}</span>
            {genderAge && <span style={{ fontSize: 13, color: '#64748b' }}>{genderAge}</span>}
            <span style={{ fontSize: 12, padding: '2px 10px', borderRadius: 3, background: sm.bg, color: sm.fg, fontWeight: 600 }}>{sm.label}</span>
            {r.status === 'approved' && r.doctor_task_status === 'handled' && (
              <span style={{ fontSize: 12, padding: '2px 10px', borderRadius: 3, background: '#f6ffed', color: '#389e0d', fontWeight: 600, border: '1px solid #b7eb8f' }}>✓ 医生已采纳</span>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <Button icon={<FileTextOutlined />} disabled={running} onClick={() => setPreviewOpen(true)}>预览 / 导出报告</Button>
            {r.status === 'pending_review' && (
              <>
                <Button type="primary" icon={<BellFilled />} loading={reviewMut.isPending} onClick={() => reviewMut.mutate({ decision: 'approved' })}>通过并提醒医生</Button>
                <Button danger icon={<CloseCircleFilled />} loading={reviewMut.isPending} onClick={() => reviewMut.mutate({ decision: 'dismissed' })}>驳回</Button>
              </>
            )}
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px 28px', marginTop: 12 }}>
          <InfoCell label="床号" value={r.bed_no} />
          <InfoCell label="科室" value={r.dept_name} />
          <InfoCell label="主治医师" value={r.attending} />
          <InfoCell label="入院日期" value={r.admitted_at ? String(r.admitted_at).slice(0, 10) : undefined} />
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 10 }}>
          <span style={{ fontSize: 13, color: '#8a99ab' }}>诊断</span>
          {diagnoses.length === 0 ? <span style={{ color: '#bbb', fontSize: 13 }}>—</span>
            : diagnoses.slice(0, 12).map((d: any, i: number) => <Tag key={i} style={{ marginInlineEnd: 0 }}>{d.source_label || d.source_code}</Tag>)}
        </div>
      </div>

      {/* 诊查总评（整份结论，主角）*/}
      <div style={{ border: `1px solid ${risk.bd}`, borderRadius: 6, background: '#fff', marginBottom: 14, overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 18px', background: risk.bg, borderBottom: `1px solid ${risk.bd}` }}>
          <span style={{ fontSize: 16, fontWeight: 700, color: '#0f172a' }}>诊查总评</span>
          <span style={{ fontSize: 14, fontWeight: 700, color: '#fff', background: risk.fg, padding: '2px 12px', borderRadius: 4 }}>{risk.label}</span>
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 16 }}>
            {([['high', sev.high], ['medium', sev.medium], ['low', sev.low]] as const).map(([k, n]) => (
              <span key={k} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#475569' }}>
                <span style={{ width: 9, height: 9, borderRadius: 99, background: LEVEL[k].fg }} />{LEVEL[k].label}
                <strong style={{ color: n > 0 ? LEVEL[k].fg : '#cbd5e1' }}>{n}</strong>
              </span>
            ))}
          </div>
        </div>
        <div style={{ padding: '14px 18px' }}>
          <div style={{ fontSize: 14, color: '#1f2937', lineHeight: 1.8 }}>
            本次住院诊查对患者全病程用药做六步整体分析，<strong>共发现 {totalWarn} 项警示</strong>（严重 {sev.high} / 中度 {sev.medium} / 提示 {sev.low}）。
          </div>
          {keyPoints.length > 0 && (
            <div style={{ marginTop: 12 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#334155', marginBottom: 8 }}>须重点处理</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {keyPoints.map((kp, i) => (
                  <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                    <span style={{ flexShrink: 0, fontSize: 12, fontWeight: 700, color: kp.fg, background: `${kp.fg}14`, border: `1px solid ${kp.fg}44`, padding: '1px 8px', borderRadius: 3, lineHeight: '20px' }}>{kp.tag}</span>
                    <span style={{ fontSize: 14, color: '#1f2937', lineHeight: 1.6 }}>{kp.text}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px dashed #e2e8f0', fontSize: 14, color: '#1f2937', lineHeight: 1.7 }}>
            <strong style={{ color: '#2563eb' }}>处置方向：</strong>{disposition}
          </div>
        </div>
      </div>

      {/* 章节导航（整页才显示；抽屉文档模式隐藏，更像 word）*/}
      {!inDrawer && (
      <div style={{ position: 'sticky', top: 0, zIndex: 5, display: 'flex', gap: 2, background: '#fff', border: BORDER, borderRadius: 4, padding: 4, marginBottom: 14, flexWrap: 'wrap' }}>
        {SECTIONS.map((s) => {
          const on = active === s.key;
          const hot = !!s.hot;
          return (
            <button key={s.key} onClick={() => jumpTo(s.key)} style={{
              flex: '1 1 0', minWidth: 76, padding: '7px 4px', border: 'none', cursor: 'pointer', borderRadius: 3,
              fontSize: 13, fontWeight: on ? 600 : 500,
              background: on ? (hot ? '#2563eb' : s.kind === 'info' ? '#64748b' : '#5b7a9d') : 'transparent',
              color: on ? '#fff' : (hot ? '#2563eb' : s.kind === 'info' ? '#64748b' : '#475569'),
            }}>{s.no}. {s.short}</button>
          );
        })}
      </div>
      )}

      {running && (
        <div style={{ border: '1px solid #91caff', background: '#e6f4ff', borderRadius: 4, padding: '10px 14px', marginBottom: 12, color: '#0958d9' }}>
          <SyncOutlined spin /> 六步分析进行中（{step}/6），页面将自动刷新…
        </div>
      )}
      {r.status === 'failed' && (
        <div style={{ border: '1px solid #ffa39e', background: '#fff1f0', borderRadius: 4, padding: '10px 14px', marginBottom: 12, color: '#cf1322', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <span>分析失败：{r.error_message || '未知错误'}</span>
          <Button danger size="small" icon={<SyncOutlined />} loading={retryMut.isPending} onClick={() => retryMut.mutate()}>重跑</Button>
        </div>
      )}

      {/* 报告正文：一张连续白纸，八段文档式排版 */}
      <div className="ir-sheet" style={{ border: inDrawer ? 'none' : BORDER, borderRadius: 8, background: '#fff', padding: inDrawer ? '0' : '4px 22px', marginBottom: 14 }}>
      {/* 一 · 用药信息（资料汇总）*/}
      <InfoSection sec={SECTIONS[0]} note={infoNote} count={drugPeriods.length} open={!!open.info} onToggle={() => toggle('info')}>
        {drugPeriods.length === 0 ? emptyHint('无用药记录') : (
          <Table {...tblProps} dataSource={drugPeriods} columns={[
            { title: '药物', dataIndex: 'drug_name', render: (v: string) => <span style={{ fontWeight: 600 }}>{v}</span> },
            { title: '医嘱数', dataIndex: 'count', width: 80, render: (v: number) => v > 1 ? <Tag color="orange">×{v}</Tag> : v },
            { title: '起', dataIndex: 'start_at', width: 120, render: (v: string) => (v ? v.slice(0, 10) : '—') },
            { title: '止', dataIndex: 'end_at', width: 120, render: (v: string) => (v ? v.slice(0, 10) : '—') },
            { title: '状态', dataIndex: 'status', width: 90, render: (v: string) => zh(MED_STATUS, v) },
          ]} />
        )}
      </InfoSection>

      {/* 二 · 用药合理性 */}
      <Section sec={SECTIONS[1]} summary={sumRational} count={findings.length} tone={secTone.rational} open={!!open.rational} onToggle={() => toggle('rational')}>
        {findings.length === 0 ? emptyHint('未发现单药问题') : (
          <Table {...tblProps} dataSource={findings} columns={[
            { title: '级别', dataIndex: 'severity', width: 70, render: (v: string) => <LevelTag v={v} /> },
            { title: '药物', dataIndex: 'drug', width: 160, render: (v: string) => <span style={{ fontWeight: 600 }}>{v}</span> },
            { title: '问题', dataIndex: 'issue', render: (v: string) => v || '—' },
            { title: '证据 / 依据', dataIndex: 'evidence', render: (v: string) => v || '—' },
            { title: '来源', dataIndex: 'source', width: 110, render: (v: string) => <SourceTag src={v} /> },
          ]} />
        )}
      </Section>

      {/* 三 · 联合用药 */}
      <Section sec={SECTIONS[2]} summary={sumCombo} count={comboN} tone={secTone.combo} open={!!open.combo} onToggle={() => toggle('combo')}>
        {interactions.length > 0 && (
          <Table {...tblProps} dataSource={interactions} columns={[
            { title: '级别', dataIndex: 'severity', width: 70, render: (v: string) => <LevelTag v={v} /> },
            { title: '类型', dataIndex: 'kind', width: 90, render: (v: string) => <Tag>{KIND_LABEL[v] || '相互作用'}</Tag> },
            { title: '药品组合', key: 'pair', width: 200, render: (_: any, it: any) => <span style={{ fontWeight: 600 }}>{it.drugA} ＋ {it.drugB}</span> },
            { title: '机制 / 说明', dataIndex: 'mechanism', render: (v: string) => v || '—' },
            { title: '来源', dataIndex: 'source', width: 110, render: (v: string, row: any) => row?.needs_kb_check ? <Tag color="orange">待查库</Tag> : <SourceTag src={v} /> },
          ]} />
        )}
        {solventNotes.length > 0 && <div style={{ fontSize: 13, fontWeight: 600, color: '#475569', margin: '14px 0 6px' }}>注射剂溶媒适宜性</div>}
        {solventNotes.length > 0 && (
          <Table {...tblProps} dataSource={solventNotes} columns={[
            { title: '药物', dataIndex: 'drug', width: 160, render: (v: string) => <span style={{ fontWeight: 600 }}>{v}</span> },
            { title: '溶媒提示', dataIndex: 'note', render: (v: string) => v || '—' },
            { title: '来源', dataIndex: 'source', width: 110, render: (v: string) => <SourceTag src={v} /> },
          ]} />
        )}
        {reconciliation.length > 0 && <div style={{ fontSize: 13, fontWeight: 600, color: '#475569', margin: '14px 0 6px' }}>药物重整建议</div>}
        {reconciliation.length > 0 && (
          <Table {...tblProps} dataSource={reconciliation} columns={[
            { title: '动作', dataIndex: 'action', width: 90, render: (v: string) => <Tag color="blue">{v}</Tag> },
            { title: '药物', dataIndex: 'drug', width: 160, render: (v: string) => <span style={{ fontWeight: 600 }}>{v}</span> },
            { title: '理由', dataIndex: 'reason', render: (v: string) => v || '—' },
          ]} />
        )}
      </Section>

      {/* 四 · 有效性（关键演示点）*/}
      <Section sec={SECTIONS[3]} summary={sumEffect} count={effectiveness.length} tone={secTone.effect} open={!!open.effect} onToggle={() => toggle('effect')}>
        {effectiveness.length === 0 ? emptyHint('无有效性评估') : (
          <Table {...tblProps} dataSource={effectiveness} columns={[
            { title: '药物', dataIndex: 'drug', width: 150, render: (v: string) => <span style={{ fontWeight: 600 }}>{v}</span> },
            { title: '适应症', dataIndex: 'indication', width: 150, render: (v: string) => v || '—' },
            { title: '评估结论', dataIndex: 'verdict', width: 96, render: (v: string) => {
              const m = VERDICT[v] ?? { label: v || '—', fg: '#595959', bg: '#f5f5f5' };
              return <span style={{ padding: '2px 10px', borderRadius: 3, background: m.bg, color: m.fg, fontWeight: 700, fontSize: 13 }}>{m.label}</span>;
            } },
            { title: '证据（用药区间 vs 指标 / 病程趋势）', dataIndex: 'evidence', render: (v: string) => v || '—' },
            { title: '置信', dataIndex: 'confidence', width: 70, render: (v: string) => zh(CONF_ZH, v) },
          ]} />
        )}
      </Section>

      {/* 五 · 安全性（派生：高风险提示）*/}
      <Section sec={SECTIONS[4]} summary={sumSafety} count={safetyItems.length} tone={secTone.safety} open={!!open.safety} onToggle={() => toggle('safety')}>
        {safetyItems.length === 0 ? emptyHint('未发现高风险安全性问题') : (
          <Table {...tblProps} dataSource={safetyItems} columns={[
            { title: '级别', dataIndex: 'severity', width: 70, render: (v: string) => <LevelTag v={v} /> },
            { title: '类型', dataIndex: 'type', width: 90, render: (v: string) => <Tag color="red">{v}</Tag> },
            { title: '药物', dataIndex: 'drug', width: 180, render: (v: string) => <span style={{ fontWeight: 600 }}>{v}</span> },
            { title: '说明', dataIndex: 'note', render: (v: string) => v || '—' },
            { title: '来源', dataIndex: 'source', width: 110, render: (v: string) => <SourceTag src={v} /> },
          ]} />
        )}
      </Section>

      {/* 六 · 经济性（派生：重复用药）*/}
      <Section sec={SECTIONS[5]} summary={sumEconomy} count={duplicates.length} tone={secTone.economy} open={!!open.economy} onToggle={() => toggle('economy')}>
        {duplicates.length === 0 ? emptyHint('未发现重复 / 可优化用药') : (
          <Table {...tblProps} dataSource={duplicates} columns={[
            { title: '重复 / 同类药物', dataIndex: 'drugs', width: 260, render: (v: string[]) => <span style={{ fontWeight: 600 }}>{(v || []).join(' ＋ ')}</span> },
            { title: '说明', dataIndex: 'reason', render: (v: string) => v || '—' },
            { title: '来源', dataIndex: 'source', width: 110, render: (v: string) => <SourceTag src={v} /> },
          ]} />
        )}
      </Section>

      {/* 七 · 不良反应 */}
      <Section sec={SECTIONS[6]} summary={sumAdr} count={signals.length} tone={secTone.adr} open={!!open.adr} onToggle={() => toggle('adr')}>
        {signals.length === 0 ? emptyHint('未发现疑似药源性问题') : (
          <Table {...tblProps} dataSource={signals} columns={[
            { title: '药物', dataIndex: 'drug', width: 160, render: (v: string) => <span style={{ fontWeight: 600 }}>{v}</span> },
            { title: '疑似反应', dataIndex: 'suspected_reaction', render: (v: string) => v || '—' },
            { title: '异常指标 / 依据', dataIndex: 'abnormal_finding', render: (v: string) => v || '—' },
            { title: '可能性', dataIndex: 'likelihood', width: 80, render: (v: string) => zh(LIKELIHOOD_ZH, v) },
            { title: '来源', dataIndex: 'source', width: 110, render: (v: string) => <SourceTag src={v} /> },
          ]} />
        )}
      </Section>

      {/* 八 · 处置建议 */}
      <Section sec={SECTIONS[7]} summary={sumAdvice} count={doctorAdvice.length + patientAdvice.length} tone={secTone.advice} open={!!open.advice} onToggle={() => toggle('advice')}>
        <div style={{ fontSize: 13, fontWeight: 600, color: '#475569', margin: '0 0 6px' }}>给医生（用药调整建议）</div>
        {doctorAdvice.length === 0 ? emptyHint('无医生建议') : (
          <Table {...tblProps} dataSource={doctorAdvice} columns={[
            { title: '建议类型', dataIndex: 'action', width: 100, render: (v: string) => <Tag color="blue">{v}</Tag> },
            { title: '药物', dataIndex: 'drug', width: 160, render: (v: string) => v ? <span style={{ fontWeight: 600 }}>{v}</span> : '—' },
            { title: '建议说明', dataIndex: 'reason', render: (v: string) => v || '—' },
            { title: '依据', dataIndex: 'source', width: 100, render: (v: string) => v ? <Tag>{v}</Tag> : '—' },
          ]} />
        )}
        <div style={{ fontSize: 13, fontWeight: 600, color: '#475569', margin: '14px 0 6px' }}>给患者（用药教育）</div>
        {patientAdvice.length === 0 ? emptyHint('无患者用药教育') : (
          <Table {...tblProps} dataSource={patientAdvice} columns={[
            { title: '药物', dataIndex: 'drug', width: 160, render: (v: string) => <span style={{ fontWeight: 600 }}>{v}</span> },
            { title: '注意事项', dataIndex: 'note', render: (v: string) => v || '—' },
          ]} />
        )}
      </Section>
      </div>{/* /ir-sheet */}

      {/* 药师复核 */}
      {r.status === 'pending_review' && (
        <div style={{ border: '1px solid #91caff', background: '#f0f7ff', borderRadius: 4, padding: 14, marginBottom: 12 }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: '#1e40af', marginBottom: 4 }}>药师复核（二次审核干预）</div>
          <div style={{ fontSize: 12, color: '#3b82f6', marginBottom: 10 }}>通过后将自动建立医生待办，把上方「给医生」建议推送给开方医生</div>
          <TextArea rows={2} placeholder="复核意见（可选）" value={note} onChange={(e) => setNote(e.target.value)} style={{ marginBottom: 12 }} />
          <div style={{ display: 'flex', gap: 8 }}>
            <Button type="primary" size="large" icon={<BellFilled />} loading={reviewMut.isPending} onClick={() => reviewMut.mutate({ decision: 'approved' })}>通过并提醒医生</Button>
            <Button danger size="large" icon={<CloseCircleFilled />} loading={reviewMut.isPending} onClick={() => reviewMut.mutate({ decision: 'dismissed' })}>驳回</Button>
          </div>
        </div>
      )}
      {(r.status === 'approved' || r.status === 'dismissed') && (
        <div style={{ border: BORDER, background: r.status === 'approved' ? '#f6ffed' : '#fafafa', borderRadius: 4, padding: '12px 14px', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
          {r.status === 'approved' ? <CheckCircleFilled style={{ color: '#389e0d' }} /> : <CloseCircleFilled style={{ color: '#999' }} />}
          <span style={{ fontWeight: 600 }}>{sm.label}</span>
          {r.reviewer_name && <span style={{ color: '#64748b' }}>· 复核 {r.reviewer_name}</span>}
          {r.reviewer_note && <span style={{ color: '#64748b' }}>· {r.reviewer_note}</span>}
        </div>
      )}

      <ReportPreviewModal open={previewOpen} detail={r} onClose={() => setPreviewOpen(false)} />
    </div>
  );
}
