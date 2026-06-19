// 住院诊查报告详情 · 六步整体用药分析 + 药师复核
import { Space, Button, Tag, Table, Input, message, Empty } from 'antd';
import { ArrowLeftOutlined, CheckCircleFilled, CloseCircleFilled } from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { useState } from 'react';
import { Surface } from '@/components/ui';
import { EmptyState } from '@/components/EmptyState';
import { useApiQuery, useApiMutation } from '@/hooks/useApi';
import { useQueryClient } from '@tanstack/react-query';
import { inpatientReviewApi, type InpatientReviewDetail } from '@/api/inpatientReview';

const { TextArea } = Input;

const STATUS_META: Record<string, { label: string; color: string }> = {
  running:        { label: '分析中',     color: 'processing' },
  pending_review: { label: '待药师复核', color: 'warning' },
  approved:       { label: '已通过',     color: 'success' },
  dismissed:      { label: '已驳回',     color: 'default' },
  failed:         { label: '失败',       color: 'error' },
};

// step4 有效性 verdict 配色
const VERDICT_META: Record<string, { label: string; color: string }> = {
  effective:         { label: '有效',     color: 'success' },
  ineffective:       { label: '无效',     color: 'error' },
  uncertain:         { label: '难判定',   color: 'warning' },
  insufficient_data: { label: '证据不足', color: 'default' },
};

const SEV_COLOR: Record<string, string> = { high: 'error', medium: 'warning', low: 'blue' };

const KIND_LABEL: Record<string, string> = { incompatibility: '配伍禁忌', sequence: '给药顺序', interaction: '相互作用' };

// 来源徽标：知识库/规则引擎=确定性(绿)，LLM=疑似(蓝)
function SourceTag({ src }: { src?: string }) {
  if (!src) return <>—</>;
  const kb = src !== 'LLM推断';
  return <Tag color={kb ? 'green' : 'blue'}>{kb ? `${src}·确定` : 'LLM疑似'}</Tag>;
}

function StepCard({ index, title, children }: { index: number; title: string; children: React.ReactNode }) {
  return (
    <Surface style={{ marginBottom: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
        <span style={{
          width: 22, height: 22, borderRadius: 6, background: '#2563eb', color: '#fff',
          fontSize: 12, fontWeight: 600, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        }}>{index}</span>
        <span style={{ fontSize: 14, fontWeight: 600 }}>{title}</span>
      </div>
      {children}
    </Surface>
  );
}

function MiniTable<T extends object>(props: { rows: T[] | undefined; columns: any[]; empty?: string }) {
  const rows = props.rows ?? [];
  if (rows.length === 0) return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={props.empty ?? '无'} />;
  return (
    <Table
      size="small"
      rowKey={(_, i) => String(i)}
      dataSource={rows}
      columns={props.columns}
      pagination={false}
    />
  );
}

export default function InpatientReviewDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  // Snowflake id 超过 JS 安全整数 — 保留 string，禁 Number()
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
      onSuccess: (_d, vars) => {
        message.success(vars.decision === 'approved' ? '已通过，反馈医生' : '已驳回');
        qc.invalidateQueries({ queryKey: ['inpatient-review', reportId] });
        qc.invalidateQueries({ queryKey: ['inpatient-reviews', 'list'] });
      },
      onError: (e: any) => message.error(e?.message ?? '复核失败'),
    },
  );

  if (isLoading) return <Surface>加载中…</Surface>;
  if (!r) return <EmptyState title="报告不存在" description="该住院诊查报告未找到" />;

  const sm = STATUS_META[r.status] ?? { label: r.status, color: 'default' };
  const effectiveness = r.effectiveness_json?.assessments ?? [];
  const findings = r.drug_findings_json?.findings ?? [];
  const interactions = r.interactions_json?.interactions ?? [];
  const reconciliation = r.interactions_json?.reconciliation ?? [];
  const signals = r.adverse_signals_json?.signals ?? [];
  const doctorAdvice = r.advice_doctor_json ?? [];
  const patientAdvice = r.advice_patient_json ?? [];
  const duplicates = r.interactions_json?.duplicates ?? [];
  const solventNotes = r.interactions_json?.solvent_notes ?? [];
  const drugPeriods = r.timeline_json?.drug_periods ?? [];
  const diagnoses = r.timeline_json?.diagnoses ?? [];
  const isKb = (src?: string) => !!src && src !== 'LLM推断';

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <Space>
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/inpatient-reviews')}>返回</Button>
          <span style={{ fontSize: 16, fontWeight: 600 }}>{r.patient_name || '患者'} · 住院诊查报告</span>
          <Tag color={sm.color}>{sm.label}</Tag>
        </Space>
      </div>

      {/* step1 信息梳理 */}
      <StepCard index={1} title="信息梳理（诊断 / 用药区间）">
        <div style={{ marginBottom: 8 }}>
          {diagnoses.length === 0 ? <span style={{ color: '#a1a1aa' }}>无诊断</span> :
            diagnoses.map((d: any, i: number) => <Tag key={i}>{d.source_label || d.source_code}</Tag>)}
        </div>
        <MiniTable
          rows={drugPeriods}
          empty="无用药记录"
          columns={[
            { title: '药物', dataIndex: 'drug_name' },
            { title: 'ATC', dataIndex: 'atc_code', render: (v: string) => v || '—' },
            { title: '起', dataIndex: 'start_at', render: (v: string) => (v ? v.slice(0, 10) : '—') },
            { title: '止', dataIndex: 'end_at', render: (v: string) => (v ? v.slice(0, 10) : '—') },
            { title: '状态', dataIndex: 'status', render: (v: string) => v || '—' },
          ]}
        />
      </StepCard>

      {/* step2 单药合理性 */}
      <StepCard index={2} title="单药合理性">
        <MiniTable
          rows={findings}
          empty="未发现单药问题"
          columns={[
            { title: '药物', dataIndex: 'drug' },
            { title: '问题', dataIndex: 'issue', render: (v: string) => v || '—' },
            { title: '级别', dataIndex: 'severity', render: (v: string) => v ? <Tag color={SEV_COLOR[v] || 'default'}>{v}</Tag> : '—' },
            { title: '证据', dataIndex: 'evidence', render: (v: string) => v || '—' },
            { title: '来源', dataIndex: 'source', render: (v: string) => <SourceTag src={v} /> },
          ]}
        />
      </StepCard>

      {/* step3 联合用药 */}
      <StepCard index={3} title="联合用药（相互作用 / 配伍 / 重复 / 重整）">
        <MiniTable
          rows={interactions}
          empty="未发现相互作用"
          columns={[
            { title: '类型', dataIndex: 'kind', render: (v: string) => <Tag>{KIND_LABEL[v] || '相互作用'}</Tag> },
            { title: '药 A', dataIndex: 'drugA' },
            { title: '药 B', dataIndex: 'drugB' },
            { title: '机制', dataIndex: 'mechanism', render: (v: string) => v || '—' },
            { title: '级别', dataIndex: 'severity', render: (v: string) => v ? <Tag color={SEV_COLOR[v] || 'default'}>{v}</Tag> : '—' },
            { title: '来源', dataIndex: 'source', render: (v: string, row: any) => row?.needs_kb_check ? <Tag color="orange">待查库</Tag> : <SourceTag src={v} /> },
          ]}
        />
        {duplicates.length > 0 && (
          <div style={{ marginTop: 10 }}>
            <div style={{ fontSize: 12, color: '#71717a', marginBottom: 4 }}>重复用药</div>
            <MiniTable
              rows={duplicates}
              columns={[
                { title: '药物', dataIndex: 'drugs', render: (v: string[]) => (v || []).join('、') },
                { title: '说明', dataIndex: 'reason', render: (v: string) => v || '—' },
                { title: '来源', dataIndex: 'source', render: (v: string) => <SourceTag src={v} /> },
              ]}
            />
          </div>
        )}
        {solventNotes.length > 0 && (
          <div style={{ marginTop: 10 }}>
            <div style={{ fontSize: 12, color: '#71717a', marginBottom: 4 }}>注射剂溶媒适宜性</div>
            <MiniTable
              rows={solventNotes}
              columns={[
                { title: '药物', dataIndex: 'drug' },
                { title: '溶媒提示', dataIndex: 'note', render: (v: string) => v || '—' },
                { title: '来源', dataIndex: 'source', render: (v: string) => <SourceTag src={v} /> },
              ]}
            />
          </div>
        )}
        {reconciliation.length > 0 && (
          <div style={{ marginTop: 10 }}>
            <div style={{ fontSize: 12, color: '#71717a', marginBottom: 4 }}>药物重整建议</div>
            <MiniTable
              rows={reconciliation}
              columns={[
                { title: '动作', dataIndex: 'action', render: (v: string) => <Tag>{v}</Tag> },
                { title: '药物', dataIndex: 'drug' },
                { title: '理由', dataIndex: 'reason', render: (v: string) => v || '—' },
              ]}
            />
          </div>
        )}
      </StepCard>

      {/* step4 有效性评估 —— 命门，高亮 */}
      <StepCard index={4} title="既往用药有效性评估 ★">
        <MiniTable
          rows={effectiveness}
          empty="无有效性评估"
          columns={[
            { title: '药物', dataIndex: 'drug' },
            { title: '适应症', dataIndex: 'indication', render: (v: string) => v || '—' },
            { title: '结论', dataIndex: 'verdict', render: (v: string) => {
              const m = VERDICT_META[v] ?? { label: v || '—', color: 'default' };
              return <Tag color={m.color}>{m.label}</Tag>;
            } },
            { title: '证据（指标/病程变化）', dataIndex: 'evidence', render: (v: string) => v || '—' },
            { title: '置信', dataIndex: 'confidence', render: (v: string) => v || '—' },
          ]}
        />
      </StepCard>

      {/* step5 不良反应 */}
      <StepCard index={5} title="不良反应排查（疑似，待药师判断）">
        <MiniTable
          rows={signals}
          empty="未发现疑似药源性问题"
          columns={[
            { title: '药物', dataIndex: 'drug' },
            { title: '疑似反应', dataIndex: 'suspected_reaction', render: (v: string) => v || '—' },
            { title: '异常指标', dataIndex: 'abnormal_finding', render: (v: string) => v || '—' },
            { title: '可能性', dataIndex: 'likelihood', render: (v: string) => v || '—' },
          ]}
        />
      </StepCard>

      {/* step6 建议 */}
      <StepCard index={6} title="建议">
        <div style={{ fontSize: 12, color: '#71717a', marginBottom: 4 }}>给医生</div>
        <MiniTable
          rows={doctorAdvice}
          empty="无医生建议"
          columns={[
            { title: '动作', dataIndex: 'action', render: (v: string) => <Tag color="blue">{v}</Tag> },
            { title: '药物', dataIndex: 'drug', render: (v: string) => v || '—' },
            { title: '理由', dataIndex: 'reason', render: (v: string) => v || '—' },
            { title: '来源', dataIndex: 'source', render: (v: string) => v ? <Tag>{v}</Tag> : '—' },
          ]}
        />
        <div style={{ fontSize: 12, color: '#71717a', margin: '12px 0 4px' }}>给患者（用药教育）</div>
        <MiniTable
          rows={patientAdvice}
          empty="无患者用药教育"
          columns={[
            { title: '药物', dataIndex: 'drug' },
            { title: '注意事项', dataIndex: 'note', render: (v: string) => v || '—' },
          ]}
        />
      </StepCard>

      {/* 药师复核区（合规：终审才出口） */}
      {r.status === 'pending_review' && (
        <Surface style={{ marginBottom: 12 }}>
          <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>药师复核</div>
          <TextArea rows={2} placeholder="复核意见（可选）" value={note} onChange={(e) => setNote(e.target.value)} style={{ marginBottom: 10 }} />
          <Space>
            <Button type="primary" icon={<CheckCircleFilled />} loading={reviewMut.isPending}
              onClick={() => reviewMut.mutate({ decision: 'approved' })}>通过并反馈医生</Button>
            <Button danger icon={<CloseCircleFilled />} loading={reviewMut.isPending}
              onClick={() => reviewMut.mutate({ decision: 'dismissed' })}>驳回</Button>
          </Space>
        </Surface>
      )}
      {(r.status === 'approved' || r.status === 'dismissed') && (
        <Surface style={{ marginBottom: 12 }}>
          <Space>
            <span style={{ color: '#71717a' }}>复核：</span>
            <Tag color={sm.color}>{sm.label}</Tag>
            {r.reviewer_name && <span>{r.reviewer_name}</span>}
            {r.reviewer_note && <span style={{ color: '#71717a' }}>· {r.reviewer_note}</span>}
          </Space>
        </Surface>
      )}
    </div>
  );
}
