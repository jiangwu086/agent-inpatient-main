// 住院诊查报告详情 · 六步整体用药分析 + 药师复核 → 提醒医生
import { Space, Button, Tag, Table, Input, message, Empty } from 'antd';
import { ArrowLeftOutlined, CheckCircleFilled, CloseCircleFilled, BellFilled } from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Surface, StatusPill } from '@/components/ui';
import { EmptyState } from '@/components/EmptyState';
import { useApiQuery, useApiMutation } from '@/hooks/useApi';
import { inpatientReviewApi, type InpatientReviewDetail } from '@/api/inpatientReview';

const { TextArea } = Input;

const STATUS_META: Record<string, { label: string; tone: 'neutral' | 'success' | 'warning' | 'danger' | 'info' }> = {
  running:        { label: '分析中',     tone: 'info' },
  pending_review: { label: '待药师复核', tone: 'warning' },
  approved:       { label: '已通过 · 已提醒医生', tone: 'success' },
  dismissed:      { label: '已驳回',     tone: 'neutral' },
  failed:         { label: '失败',       tone: 'danger' },
};
const VERDICT_META: Record<string, { label: string; color: string }> = {
  effective:         { label: '有效',     color: 'success' },
  ineffective:       { label: '无效',     color: 'error' },
  uncertain:         { label: '难判定',   color: 'warning' },
  insufficient_data: { label: '证据不足', color: 'default' },
};
const SEV_COLOR: Record<string, string> = { high: 'error', medium: 'warning', low: 'blue' };
const KIND_LABEL: Record<string, string> = { incompatibility: '配伍禁忌', sequence: '给药顺序', interaction: '相互作用' };

const STEP_TITLES = [
  '信息梳理（诊断 / 用药区间）',
  '单药合理性',
  '联合用药（相互作用 / 配伍 / 重复 / 溶媒 / 重整）',
  '既往用药有效性评估 ★',
  '不良反应排查（疑似，待药师判断）',
  '建议（给医生 / 给患者）',
];

function SourceTag({ src }: { src?: string }) {
  if (!src) return <>—</>;
  const kb = src !== 'LLM推断';
  return <Tag color={kb ? 'green' : 'blue'}>{kb ? `${src}·确定` : 'LLM疑似'}</Tag>;
}

function StepCard({ index, children }: { index: number; children: React.ReactNode }) {
  const hot = index === 4;
  return (
    <Surface style={{ marginBottom: 12, ...(hot ? { borderColor: '#2563eb55', boxShadow: '0 0 0 1px #2563eb22' } : {}) }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
        <span style={{
          width: 24, height: 24, borderRadius: 7, flexShrink: 0,
          background: hot ? '#2563eb' : '#1e293b', color: '#fff',
          fontSize: 12, fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        }}>{index}</span>
        <span style={{ fontSize: 14, fontWeight: 600 }}>{STEP_TITLES[index - 1]}</span>
      </div>
      {children}
    </Surface>
  );
}

function Mini({ rows, columns, empty }: { rows: any[] | undefined; columns: any[]; empty?: string }) {
  const data = rows ?? [];
  if (data.length === 0) return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={empty ?? '无'} style={{ margin: '8px 0' }} />;
  return <Table size="small" rowKey={(_, i) => String(i)} dataSource={data} columns={columns} pagination={false} />;
}

function SubLabel({ children }: { children: React.ReactNode }) {
  return <div style={{ fontSize: 12, color: '#71717a', margin: '12px 0 4px' }}>{children}</div>;
}

export default function InpatientReviewDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const reportId = String(id ?? '');
  const [note, setNote] = useState('');

  const { data, isLoading } = useApiQuery(
    ['inpatient-review', reportId],
    () => inpatientReviewApi.detail(reportId),
    { enabled: reportId !== '' },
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

  if (isLoading) return <Surface>加载中…</Surface>;
  if (!r) return <EmptyState title="报告不存在" description="该住院诊查报告未找到" />;

  const sm = STATUS_META[r.status] ?? { label: r.status, tone: 'neutral' as const };
  const effectiveness = r.effectiveness_json?.assessments ?? [];
  const findings = r.drug_findings_json?.findings ?? [];
  const interactions = r.interactions_json?.interactions ?? [];
  const reconciliation = r.interactions_json?.reconciliation ?? [];
  const duplicates = r.interactions_json?.duplicates ?? [];
  const solventNotes = r.interactions_json?.solvent_notes ?? [];
  const signals = r.adverse_signals_json?.signals ?? [];
  const doctorAdvice = r.advice_doctor_json ?? [];
  const patientAdvice = r.advice_patient_json ?? [];
  // 按药名去重展示（同药多条医嘱折叠为 ×N），避免几十行长表把页面撑爆
  const drugMap = new Map<string, any>();
  for (const d of (r.timeline_json?.drug_periods ?? [])) {
    const k = d.drug_name;
    if (!drugMap.has(k)) drugMap.set(k, { ...d, count: 1 });
    else drugMap.get(k).count++;
  }
  const drugPeriods = Array.from(drugMap.values());
  const diagnoses = r.timeline_json?.diagnoses ?? [];
  const step = r.current_step ?? 6;

  return (
    <div>
      <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/inpatient-reviews')} style={{ marginBottom: 12 }}>
        返回列表
      </Button>

      {/* 头部卡片 */}
      <Surface style={{ marginBottom: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
          <div>
            <div style={{ fontSize: 11, color: '#2563eb', fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase' }}>
              住院诊查报告
            </div>
            <div style={{ fontSize: 18, fontWeight: 700, margin: '2px 0 8px' }}>{r.patient_name || '患者'}</div>
            <Space size={[6, 6]} wrap>
              {diagnoses.slice(0, 6).map((d: any, i: number) => <Tag key={i}>{d.source_label || d.source_code}</Tag>)}
            </Space>
          </div>
          <StatusPill tone={sm.tone} dot>{sm.label}</StatusPill>
        </div>
        {/* 进度条 */}
        <div style={{ display: 'flex', gap: 3, alignItems: 'center', marginTop: 14 }}>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} style={{ flex: 1, height: 5, borderRadius: 3, background: i < step ? '#2563eb' : '#e4e4e7' }} />
          ))}
          <span style={{ fontSize: 11, color: '#71717a', marginLeft: 6 }}>{step}/6 步</span>
        </div>
      </Surface>

      <StepCard index={1}>
        <Space size={[6, 6]} wrap style={{ marginBottom: 8 }}>
          {diagnoses.length === 0 ? <span style={{ color: '#a1a1aa' }}>无诊断</span>
            : diagnoses.map((d: any, i: number) => <Tag key={i}>{d.source_label || d.source_code}</Tag>)}
        </Space>
        <Mini rows={drugPeriods} empty="无用药记录" columns={[
          { title: '药物', dataIndex: 'drug_name' },
          { title: '医嘱数', dataIndex: 'count', render: (v: number) => v > 1 ? <Tag color="orange">×{v}</Tag> : v },
          { title: '起', dataIndex: 'start_at', render: (v: string) => (v ? v.slice(0, 10) : '—') },
          { title: '止', dataIndex: 'end_at', render: (v: string) => (v ? v.slice(0, 10) : '—') },
          { title: '状态', dataIndex: 'status', render: (v: string) => v || '—' },
        ]} />
      </StepCard>

      <StepCard index={2}>
        <Mini rows={findings} empty="未发现单药问题" columns={[
          { title: '药物', dataIndex: 'drug' },
          { title: '问题', dataIndex: 'issue', render: (v: string) => v || '—' },
          { title: '级别', dataIndex: 'severity', render: (v: string) => v ? <Tag color={SEV_COLOR[v] || 'default'}>{v}</Tag> : '—' },
          { title: '证据', dataIndex: 'evidence', render: (v: string) => v || '—' },
          { title: '来源', dataIndex: 'source', render: (v: string) => <SourceTag src={v} /> },
        ]} />
      </StepCard>

      <StepCard index={3}>
        <Mini rows={interactions} empty="未发现相互作用" columns={[
          { title: '类型', dataIndex: 'kind', render: (v: string) => <Tag>{KIND_LABEL[v] || '相互作用'}</Tag> },
          { title: '药 A', dataIndex: 'drugA' },
          { title: '药 B', dataIndex: 'drugB' },
          { title: '机制', dataIndex: 'mechanism', render: (v: string) => v || '—' },
          { title: '级别', dataIndex: 'severity', render: (v: string) => v ? <Tag color={SEV_COLOR[v] || 'default'}>{v}</Tag> : '—' },
          { title: '来源', dataIndex: 'source', render: (v: string, row: any) => row?.needs_kb_check ? <Tag color="orange">待查库</Tag> : <SourceTag src={v} /> },
        ]} />
        {duplicates.length > 0 && (<><SubLabel>重复用药</SubLabel>
          <Mini rows={duplicates} columns={[
            { title: '药物', dataIndex: 'drugs', render: (v: string[]) => (v || []).join('、') },
            { title: '说明', dataIndex: 'reason', render: (v: string) => v || '—' },
            { title: '来源', dataIndex: 'source', render: (v: string) => <SourceTag src={v} /> },
          ]} /></>)}
        {solventNotes.length > 0 && (<><SubLabel>注射剂溶媒适宜性</SubLabel>
          <Mini rows={solventNotes} columns={[
            { title: '药物', dataIndex: 'drug' },
            { title: '溶媒提示', dataIndex: 'note', render: (v: string) => v || '—' },
            { title: '来源', dataIndex: 'source', render: (v: string) => <SourceTag src={v} /> },
          ]} /></>)}
        {reconciliation.length > 0 && (<><SubLabel>药物重整建议</SubLabel>
          <Mini rows={reconciliation} columns={[
            { title: '动作', dataIndex: 'action', render: (v: string) => <Tag>{v}</Tag> },
            { title: '药物', dataIndex: 'drug' },
            { title: '理由', dataIndex: 'reason', render: (v: string) => v || '—' },
          ]} /></>)}
      </StepCard>

      <StepCard index={4}>
        <Mini rows={effectiveness} empty="无有效性评估" columns={[
          { title: '药物', dataIndex: 'drug' },
          { title: '适应症', dataIndex: 'indication', render: (v: string) => v || '—' },
          { title: '结论', dataIndex: 'verdict', render: (v: string) => {
            const m = VERDICT_META[v] ?? { label: v || '—', color: 'default' };
            return <Tag color={m.color}>{m.label}</Tag>;
          } },
          { title: '证据（指标 / 病程变化）', dataIndex: 'evidence', render: (v: string) => v || '—' },
          { title: '置信', dataIndex: 'confidence', render: (v: string) => v || '—' },
        ]} />
      </StepCard>

      <StepCard index={5}>
        <Mini rows={signals} empty="未发现疑似药源性问题" columns={[
          { title: '药物', dataIndex: 'drug' },
          { title: '疑似反应', dataIndex: 'suspected_reaction', render: (v: string) => v || '—' },
          { title: '异常指标', dataIndex: 'abnormal_finding', render: (v: string) => v || '—' },
          { title: '可能性', dataIndex: 'likelihood', render: (v: string) => v || '—' },
        ]} />
      </StepCard>

      <StepCard index={6}>
        <SubLabel>给医生</SubLabel>
        <Mini rows={doctorAdvice} empty="无医生建议" columns={[
          { title: '动作', dataIndex: 'action', render: (v: string) => <Tag color="blue">{v}</Tag> },
          { title: '药物', dataIndex: 'drug', render: (v: string) => v || '—' },
          { title: '理由', dataIndex: 'reason', render: (v: string) => v || '—' },
          { title: '来源', dataIndex: 'source', render: (v: string) => v ? <Tag>{v}</Tag> : '—' },
        ]} />
        <SubLabel>给患者（用药教育）</SubLabel>
        <Mini rows={patientAdvice} empty="无患者用药教育" columns={[
          { title: '药物', dataIndex: 'drug' },
          { title: '注意事项', dataIndex: 'note', render: (v: string) => v || '—' },
        ]} />
      </StepCard>

      {/* 药师复核 → 提醒医生 */}
      {r.status === 'pending_review' && (
        <Surface style={{ marginBottom: 12, background: '#eff6ff', borderColor: '#2563eb33' }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#1e40af', marginBottom: 4 }}>药师复核</div>
          <div style={{ fontSize: 12, color: '#3b82f6', marginBottom: 10 }}>
            通过后将自动建立医生待办，把上方「给医生」建议推送给开方医生
          </div>
          <TextArea rows={2} placeholder="复核意见（可选）" value={note} onChange={(e) => setNote(e.target.value)} style={{ marginBottom: 12 }} />
          <Space>
            <Button type="primary" size="large" icon={<BellFilled />} loading={reviewMut.isPending}
              onClick={() => reviewMut.mutate({ decision: 'approved' })}>通过并提醒医生</Button>
            <Button danger size="large" icon={<CloseCircleFilled />} loading={reviewMut.isPending}
              onClick={() => reviewMut.mutate({ decision: 'dismissed' })}>驳回</Button>
          </Space>
        </Surface>
      )}
      {(r.status === 'approved' || r.status === 'dismissed') && (
        <Surface style={{ marginBottom: 12, background: r.status === 'approved' ? '#f0fdf4' : '#fafafa' }}>
          <Space>
            {r.status === 'approved'
              ? <CheckCircleFilled style={{ color: '#16a34a' }} />
              : <CloseCircleFilled style={{ color: '#a1a1aa' }} />}
            <span style={{ fontWeight: 600 }}>{sm.label}</span>
            {r.reviewer_name && <span style={{ color: '#71717a' }}>· 复核 {r.reviewer_name}</span>}
            {r.reviewer_note && <span style={{ color: '#71717a' }}>· {r.reviewer_note}</span>}
          </Space>
        </Surface>
      )}
    </div>
  );
}
