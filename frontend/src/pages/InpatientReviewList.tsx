// 住院诊查 · 以患者为中心：药师选患者 → 启动审查 → 出报告 → 提醒医生
import { Button, Modal, Select, Spin, message } from 'antd';
import { PlusOutlined, ExperimentOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { Surface, PageTitle, StatusPill, RiskBadge, KeyValue } from '@/components/ui';
import { EmptyState, TableSkeleton } from '@/components/EmptyState';
import { useApiQuery } from '@/hooks/useApi';
import { inpatientReviewApi, type InpatientReviewListItem } from '@/api/inpatientReview';
import { patientApi } from '@/api/cdr';
import type { Patient } from '@/types';

const STATUS_META: Record<string, { label: string; tone: 'neutral' | 'success' | 'warning' | 'danger' | 'info' }> = {
  running:        { label: '分析中',     tone: 'info' },
  pending_review: { label: '待药师复核', tone: 'warning' },
  approved:       { label: '已通过 · 已提醒医生', tone: 'success' },
  dismissed:      { label: '已驳回',     tone: 'neutral' },
  failed:         { label: '失败',       tone: 'danger' },
};

const FILTERS: Array<{ key: string; label: string; color: string }> = [
  { key: 'all',            label: '全部',       color: '#52525b' },
  { key: 'pending_review', label: '待复核',     color: '#d97706' },
  { key: 'approved',       label: '已通过',     color: '#16a34a' },
  { key: 'dismissed',      label: '已驳回',     color: '#a1a1aa' },
  { key: 'failed',         label: '失败',       color: '#dc2626' },
];

function StepBar({ step }: { step: number }) {
  return (
    <div style={{ display: 'flex', gap: 3, alignItems: 'center' }}>
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} style={{
          width: 18, height: 4, borderRadius: 2,
          background: i < (step ?? 0) ? '#2563eb' : '#e4e4e7',
        }} />
      ))}
      <span style={{ fontSize: 11, color: '#71717a', marginLeft: 4 }}>{step ?? 0}/6</span>
    </div>
  );
}

export default function InpatientReviewList() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState('all');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [options, setOptions] = useState<Array<{ label: string; value: string; patient: Patient }>>([]);
  const [selected, setSelected] = useState<Patient | null>(null);
  const [searching, setSearching] = useState(false);
  const [starting, setStarting] = useState(false);

  const { data, isLoading, refetch } = useApiQuery(
    ['inpatient-reviews', 'list'],
    () => inpatientReviewApi.list(),
  );
  const all: InpatientReviewListItem[] = data ?? [];
  const counts: Record<string, number> = { all: all.length };
  FILTERS.forEach((f) => { if (f.key !== 'all') counts[f.key] = all.filter((r) => r.status === f.key).length; });
  const filtered = filter === 'all' ? all : all.filter((r) => r.status === filter);

  const searchPatients = async (q: string) => {
    if (!q || q.length < 1) { setOptions([]); return; }
    setSearching(true);
    try {
      const res = await patientApi.list({ q, size: 30 });
      setOptions((res.items ?? []).map((p) => ({
        label: `${p.name} · ${p.bedNo} · ${p.deptName}`,
        value: String(p.id),
        patient: p,
      })));
    } finally { setSearching(false); }
  };

  const startReview = async () => {
    if (!selected) { message.warning('请先选择患者'); return; }
    setStarting(true);
    try {
      await inpatientReviewApi.start(String(selected.id));
      // 同步跑完后，按患者取最新报告并跳转
      const reports = await inpatientReviewApi.list({ patientId: String(selected.id) });
      const latest = reports[0];
      message.success('诊查完成，已生成报告');
      setPickerOpen(false); setSelected(null); setOptions([]);
      refetch();
      if (latest) navigate(`/inpatient-reviews/${latest.id}`);
    } catch (e: any) {
      message.error(e?.message ?? '启动失败');
    } finally { setStarting(false); }
  };

  return (
    <div>
      <PageTitle
        eyebrow="住院诊查"
        title="重点患者六步整体用药分析"
        description="药师选患者 → 启动审查 → 六步分析出报告 → 复核通过后提醒医生"
        action={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setPickerOpen(true)}>
            发起诊查
          </Button>
        }
      />

      <div style={{ display: 'flex', gap: 6, margin: '14px 0', flexWrap: 'wrap' }}>
        {FILTERS.map((f) => {
          const active = filter === f.key;
          return (
            <button key={f.key} onClick={() => setFilter(f.key)} style={{
              padding: '5px 12px', background: active ? f.color : '#fff',
              color: active ? '#fff' : '#3f3f46',
              border: `1px solid ${active ? f.color : 'rgba(9,9,11,0.12)'}`,
              borderRadius: 999, fontSize: 12, fontWeight: 500, cursor: 'pointer',
              display: 'inline-flex', alignItems: 'center', gap: 6,
            }}>
              <span>{f.label}</span>
              <span style={{
                padding: '0 6px', minWidth: 18, height: 16, borderRadius: 8, fontSize: 11,
                background: active ? 'rgba(255,255,255,0.25)' : 'rgba(9,9,11,0.06)',
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              }}>{counts[f.key] ?? 0}</span>
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <TableSkeleton />
      ) : filtered.length === 0 ? (
        <Surface>
          <EmptyState
            title="暂无住院诊查报告"
            description="点击右上「发起诊查」选择一位重点患者，启动六步整体用药分析"
          />
        </Surface>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {filtered.map((r) => {
            const m = STATUS_META[r.status] ?? { label: r.status, tone: 'neutral' as const };
            return (
              <Surface key={r.id} hoverable onClick={() => navigate(`/inpatient-reviews/${r.id}`)}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
                    <div style={{
                      width: 40, height: 40, borderRadius: 10, flexShrink: 0,
                      background: 'linear-gradient(135deg,#2563eb,#1e40af)', color: '#fff',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16,
                    }}>
                      <ExperimentOutlined />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 15, fontWeight: 600, color: '#09090b' }}>
                        {r.patient_name || '患者'}
                      </div>
                      <div style={{ fontSize: 12, color: '#a1a1aa', marginTop: 2 }}>
                        {r.created_at ? new Date(r.created_at).toLocaleString('zh-CN') : '—'}
                        {r.reviewer_name ? ` · 复核 ${r.reviewer_name}` : ''}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
                    <StepBar step={r.current_step ?? 0} />
                    <StatusPill tone={m.tone} dot>{m.label}</StatusPill>
                  </div>
                </div>
              </Surface>
            );
          })}
        </div>
      )}

      <Modal
        title="发起住院诊查"
        open={pickerOpen}
        onCancel={() => { if (!starting) { setPickerOpen(false); setSelected(null); } }}
        footer={null}
        width={520}
      >
        <div style={{ fontSize: 12, color: '#71717a', marginBottom: 10 }}>
          选择一位重点住院患者，对其全病程用药做六步整体分析（约需 30–60 秒）
        </div>
        <Select
          showSearch
          placeholder="按姓名 / 床号搜索患者…"
          style={{ width: '100%' }}
          filterOption={false}
          onSearch={searchPatients}
          notFoundContent={searching ? <Spin size="small" /> : null}
          options={options}
          value={selected ? String(selected.id) : undefined}
          onChange={(v) => setSelected(options.find((o) => o.value === v)?.patient ?? null)}
        />
        {selected && (
          <Surface style={{ marginTop: 14 }} inset>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontSize: 14, fontWeight: 600 }}>{selected.name} · 床 {selected.bedNo}</span>
              <RiskBadge level={selected.riskLevel} />
            </div>
            <KeyValue label="科室">{selected.deptName}</KeyValue>
            <KeyValue label="主诊断">{selected.primaryDiagnosis}</KeyValue>
            <KeyValue label="在用药" mono>{selected.currentMedications?.length ?? 0} 项</KeyValue>
          </Surface>
        )}
        <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <Button onClick={() => { setPickerOpen(false); setSelected(null); }} disabled={starting}>取消</Button>
          <Button type="primary" loading={starting} disabled={!selected} onClick={startReview}>
            {starting ? '六步分析中…' : '启动诊查'}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
