// 审方列表 v3 · 7 状态过滤 + 流程进度 + 三方签字 + HIS 回写
import { Space, Button, Table, Tooltip, message } from 'antd';
import {
  ExportOutlined, RobotOutlined, UserOutlined, MedicineBoxOutlined,
  CheckOutlined, ReloadOutlined, BellOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { prescriptionReviews as mockPrescriptionReviews } from '@/mock';
import { RiskBadge, Surface } from '@/components/ui';
import { EmptyState, CardListSkeleton, TableSkeleton } from '@/components/EmptyState';
import { useApiQuery } from '@/hooks/useApi';
import { prescriptionApi } from '@/api/workbench';
import { billingChargeApi } from '@/api/his';
import type { PrescriptionReview, SignoffStatus, HisPushStatus } from '@/types';

const mono = "ui-monospace, SFMono-Regular, Menlo, monospace";

const STATUS_LIST: Array<{ key: SignoffStatus | 'all'; label: string; color: string }> = [
  { key: 'all',                 label: '全部',          color: '#71717a' },
  { key: 'ai_flagged',          label: 'AI 已标红',     color: '#dc2626' },
  { key: 'pharmacist_decided',  label: '药师已决策',    color: '#2563eb' },
  { key: 'physician_replied',   label: '医生已回复',    color: '#7c3aed' },
  { key: 'signoff_complete',    label: '三方齐全',      color: '#16a34a' },
  { key: 'billing_charged',     label: '已加收',        color: '#16a34a' },
  { key: 'writeback_done',      label: '已写病程',      color: '#16a34a' },
  { key: 'closed_no_charge',    label: '未收费',        color: '#a1a1aa' },
];

// 5 步进度索引（用于绘制流程进度条）
const STAGE_INDEX: Record<SignoffStatus, number> = {
  ai_flagged: 1,
  pharmacist_decided: 2,
  physician_replied: 3,
  signoff_complete: 3,    // 三方齐 = 完成第 3 步
  billing_charged: 4,
  writeback_done: 5,
  closed_no_charge: 2,
};

const hisStatusColor: Record<HisPushStatus, { color: string; label: string }> = {
  pending: { color: '#71717a', label: 'pending' },
  sent:    { color: '#2563eb', label: 'sent' },
  acked:   { color: '#16a34a', label: 'acked' },
  failed:  { color: '#dc2626', label: 'failed' },
  dead:    { color: '#dc2626', label: 'dead' },
};

function HisBadge({ status }: { status?: HisPushStatus }) {
  if (!status) return <span style={{ color: '#d4d4d8', fontFamily: mono, fontSize: 11 }}>—</span>;
  const c = hisStatusColor[status];
  return (
    <span style={{
      padding: '1px 6px', borderRadius: 4, fontSize: 10, fontWeight: 600,
      fontFamily: mono, letterSpacing: '0.04em', textTransform: 'uppercase',
      background: `${c.color}14`, color: c.color, border: `1px solid ${c.color}33`,
      display: 'inline-flex', alignItems: 'center', gap: 3,
    }}>
      {status === 'dead' && <span style={{ fontWeight: 700 }}>!</span>}
      {c.label}
    </span>
  );
}

function SignoffIcons({ r }: { r: PrescriptionReview }) {
  const s = r.signoff;
  const aiDone = !!s?.aiFlagged?.signatureHash;
  const pharmDone = !!s?.pharmacistDecided?.signatureHash;
  const physDone = !!s?.physicianReplied?.signatureHash;
  const Item = ({ ok, Icon, tip }: { ok: boolean; Icon: any; tip: string }) => (
    <Tooltip title={tip}>
      <span style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        width: 22, height: 22, borderRadius: 11,
        background: ok ? '#f0fdf4' : '#fafaf9',
        color: ok ? '#16a34a' : '#d4d4d8',
        border: `1px solid ${ok ? '#16a34a55' : 'rgba(9,9,11,0.06)'}`,
        fontSize: 11,
      }}>
        <Icon style={{ fontSize: 11 }} />
        {ok && <CheckOutlined style={{ fontSize: 8, marginLeft: 1 }} />}
      </span>
    </Tooltip>
  );
  return (
    <Space size={4}>
      <Item ok={aiDone} Icon={RobotOutlined} tip={aiDone ? `AI 已签 · ${s?.aiFlagged?.actorName}` : 'AI 待签'} />
      <Item ok={pharmDone} Icon={UserOutlined} tip={pharmDone ? `药师 ${s?.pharmacistDecided?.actorName} 已签` : '药师待签'} />
      <Item ok={physDone} Icon={MedicineBoxOutlined} tip={physDone ? `医生 ${s?.physicianReplied?.actorName} 已签` : '医生待签'} />
    </Space>
  );
}

function medicationStatusInfo(status?: string, endedAt?: string, deletedAt?: string) {
  const s = String(status ?? '').toLowerCase();
  if (deletedAt) return { kind: 'deleted', label: '医嘱已删除', color: '#991b1b', bg: '#fee2e2', border: '#fecaca' };
  if (s === 'cancelled') return { kind: 'cancelled', label: '医嘱已撤销', color: '#991b1b', bg: '#fee2e2', border: '#fecaca' };
  if (s === 'completed' || endedAt) return { kind: 'completed', label: '医嘱已停用', color: '#9a3412', bg: '#ffedd5', border: '#fed7aa' };
  if (s === 'on_hold') return { kind: 'on_hold', label: '医嘱暂停', color: '#854d0e', bg: '#fef3c7', border: '#fde68a' };
  if (s === 'active') return { kind: 'active', label: '医嘱执行中', color: '#166534', bg: '#dcfce7', border: '#bbf7d0' };
  return null;
}

function FlowProgress({ status }: { status?: SignoffStatus }) {
  const step = status ? STAGE_INDEX[status] : 0;
  const total = 5;
  const failed = status === 'closed_no_charge';
  return (
    <div style={{ minWidth: 110 }}>
      <div style={{ display: 'flex', gap: 2 }}>
        {Array.from({ length: total }).map((_, i) => {
          const reached = i < step;
          const color = failed && reached ? '#a1a1aa'
                       : reached ? (step === total ? '#16a34a' : '#2563eb')
                       : '#e4e4e7';
          return (
            <div key={i} style={{
              flex: 1, height: 4, borderRadius: 2, background: color,
              transition: 'background 200ms ease',
            }} />
          );
        })}
      </div>
      <div style={{ marginTop: 4, fontSize: 10, color: '#71717a', fontFamily: mono }}>
        {step}/{total} 步
      </div>
    </div>
  );
}

function isStale(r: PrescriptionReview): boolean {
  // 药师已决策 > 2h，医生未回复
  if (r.signoffStatus !== 'pharmacist_decided') return false;
  const at = r.signoff?.pharmacistDecided?.occurredAt;
  if (!at) return false;
  return (Date.now() - new Date(at).getTime()) > 2 * 3600 * 1000;
}

export default function PrescriptionList() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<SignoffStatus | 'all'>('all');

  const { data: pageData, isLoading } = useApiQuery(
    ['prescription-reviews', 'list'],
    () => prescriptionApi.list(),
  );
  const prescriptionReviews: PrescriptionReview[] = pageData?.items ?? [];
  const all = prescriptionReviews;
  const counts: Record<string, number> = { all: all.length };
  STATUS_LIST.forEach((s) => {
    if (s.key === 'all') return;
    counts[s.key] = all.filter((r) => r.signoffStatus === s.key).length;
  });

  const filtered = filter === 'all' ? all : all.filter((r) => r.signoffStatus === filter);

  return (
    <div>
      {/* Toolbar - 状态 chip */}
      <div style={{ marginBottom: 10, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <Space size={6} wrap>
          {STATUS_LIST.map((s) => {
            const active = filter === s.key;
            const count = counts[s.key as string] ?? 0;
            return (
              <button key={s.key as string}
                onClick={() => setFilter(s.key)}
                style={{
                  padding: '5px 12px',
                  background: active ? s.color : '#ffffff',
                  color: active ? '#ffffff' : '#3f3f46',
                  border: `1px solid ${active ? s.color : 'rgba(9,9,11,0.12)'}`,
                  borderRadius: 999,
                  fontSize: 12, fontWeight: 500, cursor: 'pointer',
                  display: 'inline-flex', alignItems: 'center', gap: 6,
                  transition: 'all 140ms ease',
                }}>
                <span>{s.label}</span>
                <span style={{
                  padding: '0 6px', minWidth: 18, height: 16, borderRadius: 8,
                  background: active ? 'rgba(255,255,255,0.25)' : '#f4f4f5',
                  color: active ? '#ffffff' : '#71717a',
                  fontSize: 10, fontFamily: mono, lineHeight: '16px', textAlign: 'center',
                }}>{count}</span>
              </button>
            );
          })}
        </Space>
        <Space size={8}>
          <Button icon={<ExportOutlined />}>导出 PDF</Button>
          <Button type="primary">批量审方</Button>
        </Space>
      </div>

      <Surface padding={0}>
        <Table loading={isLoading}
          dataSource={filtered}
          rowKey="id"
          size="middle"
          pagination={{ pageSize: 20 }}
          scroll={{ x: 'max-content' }}
          onRow={(r) => ({ onClick: () => navigate(`/prescription-review/${r.id}`), style: { cursor: 'pointer' } })}
          columns={[
            {
              title: '#', dataIndex: 'id', width: 70,
              render: (v: number) => <span style={{ fontFamily: mono, fontSize: 11, color: '#71717a' }}>#{v}</span>,
            },
            {
              title: '风险', dataIndex: 'aiRiskLevel', width: 76,
              render: (l: any) => <RiskBadge level={l} />,
            },
            {
              title: '患者', width: 150,
              render: (_, r: PrescriptionReview) => (
                <div>
                  <div style={{ fontWeight: 500 }}>{r.patientName}</div>
                  <div style={{ fontFamily: mono, fontSize: 11, color: '#71717a' }}>{r.bedNo} · {r.deptName}</div>
                </div>
              ),
            },
            {
              title: '医嘱', width: 180,
              render: (_, r: PrescriptionReview) => {
                const medStatus = medicationStatusInfo(r.medicationStatus, r.medicationEndedAt, r.medicationDeletedAt);
                return (
                  <div>
                    <div style={{ fontWeight: 500 }}>{r.drugName}</div>
                    <div style={{ fontFamily: mono, fontSize: 11, color: '#475569' }}>{r.dosageText}</div>
                    {medStatus && medStatus.kind !== 'active' && (
                      <span style={{
                        marginTop: 3,
                        display: 'inline-flex',
                        padding: '1px 6px',
                        borderRadius: 4,
                        border: `1px solid ${medStatus.border}`,
                        background: medStatus.bg,
                        color: medStatus.color,
                        fontSize: 10,
                        fontWeight: 700,
                      }}>
                        {medStatus.label}
                      </span>
                    )}
                  </div>
                );
              },
            },
            {
              title: '流程状态', width: 200,
              render: (_, r: PrescriptionReview) => {
                const s = STATUS_LIST.find((x) => x.key === r.signoffStatus);
                return (
                  <div>
                    <div style={{ fontSize: 11, fontWeight: 600, color: s?.color ?? '#71717a', marginBottom: 4 }}>
                      {s?.label ?? '—'}
                    </div>
                    <FlowProgress status={r.signoffStatus} />
                  </div>
                );
              },
            },
            {
              title: '三方签字', width: 110,
              render: (_, r) => <SignoffIcons r={r} />,
            },
            {
              title: 'HIS 回写', width: 170,
              render: (_, r: PrescriptionReview) => (
                <div>
                  <div style={{ fontSize: 10, color: '#71717a', marginBottom: 3 }}>
                    加收 <HisBadge status={r.billingCharge?.hisPushStatus} />
                    {r.billingCharge && r.billingCharge.retryCount > 0 && (
                      <span style={{ marginLeft: 6, fontSize: 10, fontFamily: mono, color: '#dc2626' }}>
                        重试 {r.billingCharge.retryCount}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 10, color: '#71717a' }}>
                    病程 <HisBadge status={r.progressNoteWriteback?.hisPushStatus} />
                  </div>
                </div>
              ),
            },
            {
              title: '提交时间', dataIndex: 'submittedAt', width: 100,
              render: (v: string) => {
                const m = Math.floor((Date.now() - new Date(v).getTime()) / 60000);
                return <span style={{ fontFamily: mono, fontSize: 11, color: '#71717a' }}>
                  {m < 60 ? `${m}m` : m < 1440 ? `${Math.floor(m / 60)}h${m % 60}m` : `${Math.floor(m / 1440)}d`} ago
                </span>;
              },
            },
            {
              title: '操作', width: 140, align: 'right' as const, fixed: 'right' as const,
              render: (_, r: PrescriptionReview) => {
                const stale = isStale(r);
                const billingFailed = r.billingCharge?.hisPushStatus === 'failed' || r.billingCharge?.hisPushStatus === 'dead';
                return (
                  <Space size={4} onClick={(e) => e.stopPropagation()}>
                    {stale && (
                      <Tooltip title="催办需 SMS/IM 通道，将在后台告警出口完成后启用">
                        <Button size="small" icon={<BellOutlined />} disabled>催办</Button>
                      </Tooltip>
                    )}
                    {billingFailed && r.billingCharge && (
                      <Button size="small" type="primary" danger icon={<ReloadOutlined />}
                        onClick={async () => {
                          try {
                            await billingChargeApi.retry(r.billingCharge!.id);
                            message.success(`已加入重试队列 · ${r.billingCharge!.id}`);
                          } catch (e: any) {
                            message.error(e?.message || '重试失败');
                          }
                        }}>
                        重试回写
                      </Button>
                    )}
                    {!stale && !billingFailed && (
                      <a style={{ color: '#2563eb' }} onClick={() => navigate(`/prescription-review/${r.id}`)}>查看</a>
                    )}
                  </Space>
                );
              },
            },
          ]}
        />
      </Surface>
    </div>
  );
}
