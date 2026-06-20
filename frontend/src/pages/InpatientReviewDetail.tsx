// 住院诊查报告详情 · 六步整体用药分析 + 药师复核 → 提醒医生
// 布局：顶部患者信息条（含复核操作）+ 左侧目录导航 + 右侧主报告（摘要 + 六步发现卡）
import { Space, Button, Tag, Table, Input, message, Empty } from 'antd';
import { ArrowLeftOutlined, CheckCircleFilled, CloseCircleFilled, BellFilled, SyncOutlined } from '@ant-design/icons';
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
  effective:         { label: '有效',     color: '#16a34a' },
  ineffective:       { label: '无效',     color: '#dc2626' },
  uncertain:         { label: '难判定',   color: '#d97706' },
  insufficient_data: { label: '证据不足', color: '#71717a' },
};
const SEV: Record<string, { label: string; color: string }> = {
  high:   { label: '高', color: '#dc2626' },
  medium: { label: '中', color: '#d97706' },
  low:    { label: '低', color: '#2563eb' },
};
const KIND_LABEL: Record<string, string> = { incompatibility: '配伍禁忌', sequence: '给药顺序', interaction: '相互作用' };

const STEPS = [
  { idx: 1, short: '信息梳理',   title: '信息梳理（诊断 / 用药区间）' },
  { idx: 2, short: '单药合理性', title: '单药合理性' },
  { idx: 3, short: '联合用药',   title: '联合用药（相互作用 / 配伍 / 重复 / 溶媒 / 重整）' },
  { idx: 4, short: '有效性评估', title: '既往用药有效性评估' },
  { idx: 5, short: '不良反应',   title: '不良反应排查（疑似，待药师判断）' },
  { idx: 6, short: '处置建议',   title: '建议（给医生 / 给患者）' },
];

function SourceTag({ src }: { src?: string }) {
  if (!src) return null;
  const kb = src !== 'LLM推断';
  return <Tag color={kb ? 'green' : 'blue'} style={{ marginInlineEnd: 0 }}>{kb ? `${src}·确定` : 'LLM疑似'}</Tag>;
}

function StepCard({ idx, count, children }: { idx: number; count?: number; children: React.ReactNode }) {
  const meta = STEPS[idx - 1];
  const hot = idx === 4;
  return (
    <Surface id={`step-${idx}`} style={{ marginBottom: 14, scrollMarginTop: 16, ...(hot ? { borderColor: '#2563eb55', boxShadow: '0 0 0 1px #2563eb22' } : {}) }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
        <span style={{
          width: 24, height: 24, borderRadius: 7, flexShrink: 0,
          background: hot ? '#2563eb' : '#1e293b', color: '#fff',
          fontSize: 12, fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        }}>{idx}</span>
        <span style={{ fontSize: 14, fontWeight: 600 }}>{meta.title}</span>
        {count != null && count > 0 && <span style={{ fontSize: 12, color: '#a1a1aa' }}>· {count} 项</span>}
        {hot && <Tag color="blue" style={{ marginLeft: 'auto', marginInlineEnd: 0 }}>关键演示点</Tag>}
      </div>
      {children}
    </Surface>
  );
}

// 发现卡：左侧严重度色条 + 标题 + 描述 + 证据 + 来源
function Finding({ accent, title, tags, body, evidence }: {
  accent: string; title: React.ReactNode; tags?: React.ReactNode; body?: React.ReactNode; evidence?: string;
}) {
  return (
    <div style={{
      display: 'flex', gap: 12, padding: '12px 14px', marginBottom: 8,
      background: '#fafafa', borderRadius: 8, border: '1px solid rgba(9,9,11,0.05)',
      borderLeft: `3px solid ${accent}`,
    }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontWeight: 600, color: '#18181b' }}>{title}</span>
          {tags}
        </div>
        {body && <div style={{ fontSize: 13, color: '#3f3f46', marginTop: 6, lineHeight: 1.6 }}>{body}</div>}
        {evidence && (
          <div style={{ fontSize: 12, color: '#71717a', marginTop: 6, paddingLeft: 10, borderLeft: '2px solid #e4e4e7' }}>
            证据：{evidence}
          </div>
        )}
      </div>
    </div>
  );
}

function EmptyHint({ text }: { text: string }) {
  return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={text} style={{ margin: '6px 0' }} />;
}

function SubLabel({ children }: { children: React.ReactNode }) {
  return <div style={{ fontSize: 12, fontWeight: 600, color: '#52525b', margin: '16px 0 8px' }}>{children}</div>;
}

function StatCard({ label, value, tone, active }: { label: string; value: number; tone: string; active: boolean }) {
  return (
    <div style={{
      flex: 1, minWidth: 0, padding: '10px 12px', borderRadius: 8,
      background: active ? `${tone}10` : '#fafafa',
      border: `1px solid ${active ? `${tone}33` : 'rgba(9,9,11,0.06)'}`,
    }}>
      <div style={{ fontSize: 22, fontWeight: 700, lineHeight: 1.1, color: active ? tone : '#a1a1aa' }}>{value}</div>
      <div style={{ fontSize: 11, color: '#71717a', marginTop: 2 }}>{label}</div>
    </div>
  );
}

function Meta({ label, value }: { label: string; value?: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <span style={{ fontSize: 11, color: '#a1a1aa' }}>{label}</span>
      <span style={{ fontSize: 13, color: '#27272a', fontWeight: 500 }}>{value ?? '—'}</span>
    </div>
  );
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
    {
      enabled: reportId !== '',
      // 运行中每 3s 轮询，跑完自动停
      refetchInterval: (q: any) => (q.state.data?.status === 'running' ? 3000 : false),
    },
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

  const effIssues = effectiveness.filter((e) => e.verdict && e.verdict !== 'effective').length;
  const jumpTo = (idx: number) => document.getElementById(`step-${idx}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const genderAge = `${r.patient_gender === 'male' ? '男' : r.patient_gender === 'female' ? '女' : ''}${r.patient_age ? ` ${r.patient_age}岁` : ''}`.trim();

  return (
    <div>
      {/* 顶部患者信息条 */}
      <Surface style={{ marginBottom: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
            <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/inpatient-reviews')} />
            <div style={{
              width: 40, height: 40, borderRadius: 10, flexShrink: 0,
              background: 'linear-gradient(135deg,#2563eb,#1e40af)', color: '#fff',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17, fontWeight: 600,
            }}>{(r.patient_name ?? '患')[0]}</div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 18, fontWeight: 700 }}>{r.patient_name || '患者'}</span>
                {genderAge && <span style={{ fontSize: 12, color: '#71717a' }}>{genderAge}</span>}
                <StatusPill tone={sm.tone} dot>{sm.label}</StatusPill>
              </div>
              <div style={{ fontSize: 12, color: '#a1a1aa', marginTop: 2 }}>住院诊查报告 · 六步整体用药分析</div>
            </div>
          </div>
          {r.status === 'pending_review' && (
            <Space>
              <Button type="primary" icon={<BellFilled />} loading={reviewMut.isPending}
                onClick={() => reviewMut.mutate({ decision: 'approved' })}>通过并提醒医生</Button>
              <Button danger icon={<CloseCircleFilled />} loading={reviewMut.isPending}
                onClick={() => reviewMut.mutate({ decision: 'dismissed' })}>驳回</Button>
            </Space>
          )}
        </div>
        {/* 信息网格 */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14, marginTop: 14, paddingTop: 14, borderTop: '1px solid rgba(9,9,11,0.06)' }}>
          <Meta label="床号" value={r.bed_no} />
          <Meta label="科室" value={r.dept_name} />
          <Meta label="主治医师" value={r.attending} />
          <Meta label="入院日期" value={r.admitted_at ? String(r.admitted_at).slice(0, 10) : undefined} />
        </div>
        <div style={{ marginTop: 12 }}>
          <Space size={[6, 6]} wrap>
            <span style={{ fontSize: 12, color: '#a1a1aa', marginRight: 4 }}>诊断</span>
            {diagnoses.length === 0
              ? <span style={{ color: '#a1a1aa', fontSize: 12 }}>—</span>
              : diagnoses.slice(0, 10).map((d: any, i: number) => <Tag key={i}>{d.source_label || d.source_code}</Tag>)}
          </Space>
        </div>
      </Surface>

      {/* 运行中提示 */}
      {running && (
        <Surface style={{ marginBottom: 14, background: '#ecfeff', borderColor: '#06b6d433' }}>
          <Space>
            <SyncOutlined spin style={{ color: '#0891b2' }} />
            <span style={{ color: '#0e7490', fontWeight: 500 }}>六步分析进行中（{step}/6），页面将自动刷新…</span>
          </Space>
        </Surface>
      )}
      {r.status === 'failed' && (
        <Surface style={{ marginBottom: 14, background: '#fef2f2', borderColor: '#dc262633' }}>
          <span style={{ color: '#b91c1c' }}>分析失败：{r.error_message || '未知错误'}</span>
        </Surface>
      )}

      <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
        {/* 左侧目录 */}
        <div style={{ width: 168, flexShrink: 0, position: 'sticky', top: 12 }}>
          <Surface padding={10}>
            <div style={{ fontSize: 11, fontWeight: 600, color: '#71717a', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>报告目录</div>
            {STEPS.map((s) => (
              <div key={s.idx} onClick={() => jumpTo(s.idx)} style={{
                padding: '6px 8px', borderRadius: 6, cursor: 'pointer', fontSize: 12,
                color: s.idx === 4 ? '#2563eb' : '#3f3f46', fontWeight: s.idx === 4 ? 600 : 400,
                display: 'flex', alignItems: 'center', gap: 8,
              }}
                onMouseEnter={(e) => (e.currentTarget.style.background = '#f4f4f5')}
                onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}>
                <span style={{ color: '#a1a1aa', fontFamily: "'JetBrains Mono'" }}>{s.idx}</span>{s.short}
              </div>
            ))}
          </Surface>
        </div>

        {/* 右侧主报告 */}
        <div style={{ flex: 1, minWidth: 0 }}>
          {/* 关键发现摘要 */}
          <Surface style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 10 }}>关键发现摘要</div>
            <div style={{ display: 'flex', gap: 8 }}>
              <StatCard label="单药问题" value={findings.length} tone="#d97706" active={findings.length > 0} />
              <StatCard label="相互作用·配伍" value={interactions.length + duplicates.length + solventNotes.length} tone="#dc2626" active={interactions.length + duplicates.length > 0} />
              <StatCard label="有效性存疑" value={effIssues} tone="#7c3aed" active={effIssues > 0} />
              <StatCard label="疑似不良反应" value={signals.length} tone="#db2777" active={signals.length > 0} />
              <StatCard label="给医生建议" value={doctorAdvice.length} tone="#2563eb" active={doctorAdvice.length > 0} />
            </div>
          </Surface>

          {/* step1：用药区间表 */}
          <StepCard idx={1} count={drugPeriods.length}>
            {drugPeriods.length === 0 ? <EmptyHint text="无用药记录" /> : (
              <Table size="small" rowKey={(_, i) => String(i)} dataSource={drugPeriods} pagination={false} columns={[
                { title: '药物', dataIndex: 'drug_name' },
                { title: '医嘱数', dataIndex: 'count', width: 80, render: (v: number) => v > 1 ? <Tag color="orange">×{v}</Tag> : v },
                { title: '起', dataIndex: 'start_at', width: 110, render: (v: string) => (v ? v.slice(0, 10) : '—') },
                { title: '止', dataIndex: 'end_at', width: 110, render: (v: string) => (v ? v.slice(0, 10) : '—') },
                { title: '状态', dataIndex: 'status', width: 80, render: (v: string) => v || '—' },
              ]} />
            )}
          </StepCard>

          {/* step2：单药合理性发现卡 */}
          <StepCard idx={2} count={findings.length}>
            {findings.length === 0 ? <EmptyHint text="未发现单药问题" />
              : findings.map((f, i) => {
                const s = f.severity ? SEV[f.severity] : null;
                return (
                  <Finding key={i} accent={s?.color ?? '#94a3b8'}
                    title={f.drug || '药物'}
                    tags={<>{s && <Tag color={s.color === '#dc2626' ? 'error' : s.color === '#d97706' ? 'warning' : 'blue'}>{s.label}危</Tag>}<SourceTag src={f.source} /></>}
                    body={f.issue}
                    evidence={f.evidence}
                  />
                );
              })}
          </StepCard>

          {/* step3：相互作用 / 配伍 / 重复 / 溶媒 / 重整 */}
          <StepCard idx={3} count={interactions.length + duplicates.length + solventNotes.length + reconciliation.length}>
            {interactions.length === 0 && duplicates.length === 0 && solventNotes.length === 0 && reconciliation.length === 0
              ? <EmptyHint text="未发现联合用药问题" /> : null}
            {interactions.map((it, i) => {
              const s = it.severity ? SEV[it.severity] : null;
              return (
                <Finding key={`i${i}`} accent={s?.color ?? '#94a3b8'}
                  title={<>{it.drugA} <span style={{ color: '#a1a1aa' }}>＋</span> {it.drugB}</>}
                  tags={<><Tag>{KIND_LABEL[(it as any).kind] || '相互作用'}</Tag>{s && <Tag color={s.color === '#dc2626' ? 'error' : s.color === '#d97706' ? 'warning' : 'blue'}>{s.label}危</Tag>}{it.needs_kb_check ? <Tag color="orange">待查库</Tag> : <SourceTag src={it.source} />}</>}
                  body={it.mechanism}
                />
              );
            })}
            {duplicates.length > 0 && <SubLabel>重复用药</SubLabel>}
            {duplicates.map((d, i) => (
              <Finding key={`d${i}`} accent="#d97706" title={(d.drugs || []).join(' ＋ ')}
                tags={<SourceTag src={(d as any).source} />} body={d.reason} />
            ))}
            {solventNotes.length > 0 && <SubLabel>注射剂溶媒适宜性</SubLabel>}
            {solventNotes.map((sn, i) => (
              <Finding key={`s${i}`} accent="#0891b2" title={sn.drug || '药物'}
                tags={<SourceTag src={sn.source} />} body={sn.note} />
            ))}
            {reconciliation.length > 0 && <SubLabel>药物重整建议</SubLabel>}
            {reconciliation.map((rc, i) => (
              <Finding key={`r${i}`} accent="#2563eb" title={rc.drug || '药物'}
                tags={<Tag color="blue">{rc.action}</Tag>} body={rc.reason} />
            ))}
          </StepCard>

          {/* step4：有效性评估卡（关键演示点）*/}
          <StepCard idx={4} count={effectiveness.length}>
            {effectiveness.length === 0 ? <EmptyHint text="无有效性评估" />
              : effectiveness.map((e, i) => {
                const v = VERDICT_META[e.verdict ?? ''] ?? { label: e.verdict || '—', color: '#71717a' };
                return (
                  <div key={i} style={{
                    display: 'flex', gap: 14, padding: '12px 14px', marginBottom: 8,
                    background: '#fff', borderRadius: 8, border: '1px solid rgba(9,9,11,0.08)', borderLeft: `3px solid ${v.color}`,
                  }}>
                    <div style={{
                      flexShrink: 0, alignSelf: 'flex-start', padding: '3px 10px', borderRadius: 6,
                      background: `${v.color}14`, color: v.color, fontWeight: 700, fontSize: 13,
                    }}>{v.label}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600 }}>
                        {e.drug || '药物'}
                        {e.indication && <span style={{ fontSize: 12, color: '#71717a', fontWeight: 400 }}>　适应症：{e.indication}</span>}
                        {e.confidence && <Tag style={{ marginLeft: 8 }}>置信 {e.confidence}</Tag>}
                      </div>
                      {e.evidence && <div style={{ fontSize: 13, color: '#3f3f46', marginTop: 6, lineHeight: 1.6 }}>{e.evidence}</div>}
                    </div>
                  </div>
                );
              })}
          </StepCard>

          {/* step5：不良反应 */}
          <StepCard idx={5} count={signals.length}>
            {signals.length === 0 ? <EmptyHint text="未发现疑似药源性问题" />
              : signals.map((sg, i) => (
                <Finding key={i} accent="#db2777" title={sg.drug || '药物'}
                  tags={<>{sg.likelihood && <Tag color="magenta">可能性 {sg.likelihood}</Tag>}<SourceTag src={sg.source} /></>}
                  body={sg.suspected_reaction}
                  evidence={sg.abnormal_finding}
                />
              ))}
          </StepCard>

          {/* step6：建议 */}
          <StepCard idx={6} count={doctorAdvice.length + patientAdvice.length}>
            <SubLabel>给医生</SubLabel>
            {doctorAdvice.length === 0 ? <EmptyHint text="无医生建议" />
              : doctorAdvice.map((a, i) => (
                <Finding key={`md${i}`} accent="#2563eb" title={a.drug || '用药调整'}
                  tags={<>{a.action && <Tag color="blue">{a.action}</Tag>}{a.source && <Tag>{a.source}</Tag>}</>}
                  body={a.reason} />
              ))}
            <SubLabel>给患者（用药教育）</SubLabel>
            {patientAdvice.length === 0 ? <EmptyHint text="无患者用药教育" />
              : patientAdvice.map((a, i) => (
                <Finding key={`pt${i}`} accent="#16a34a" title={a.drug || '用药'} body={a.note} />
              ))}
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
      </div>
    </div>
  );
}
