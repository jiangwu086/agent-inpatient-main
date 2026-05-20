// ADR 上报日志 · 到 NMPA / 省药监 / 院内 ADR 库
import { Space, Button, Table, Input, Select, Drawer, Tag } from 'antd';
import { SearchOutlined, FileSearchOutlined } from '@ant-design/icons';
import { useState, useMemo } from 'react';
import { adrSubmissions } from '@/mock';
import { Surface } from '@/components/ui';
import { useHideChromeOnMount } from '@/stores/ui';
import type { AdrSubmissionItem } from '@/types';

const mono = "ui-monospace, SFMono-Regular, Menlo, monospace";

const STATUS_CONF: Record<AdrSubmissionItem['status'], { color: string; label: string }> = {
  submitted: { color: '#2563eb', label: '已提交' },
  accepted:  { color: '#16a34a', label: '已受理' },
  rejected:  { color: '#dc2626', label: '已驳回' },
  pending:   { color: '#71717a', label: '待审核' },
};

function StatusTag({ s }: { s: AdrSubmissionItem['status'] }) {
  const c = STATUS_CONF[s];
  return <Tag color={s === 'accepted' ? 'success' : s === 'rejected' ? 'error' : s === 'submitted' ? 'processing' : 'default'}>
    {c.label}
  </Tag>;
}

const fmt = (s: string) => new Date(s).toLocaleString('zh-CN', {
  month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
});

export default function AdrSubmissionLog() {
  useHideChromeOnMount();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<AdrSubmissionItem['status'] | 'all'>('all');
  const [systemFilter, setSystemFilter] = useState<string | undefined>();
  const [drawerItem, setDrawerItem] = useState<AdrSubmissionItem | null>(null);

  const systems = useMemo(() => Array.from(new Set(adrSubmissions.map((a) => a.targetSystem))), []);

  const filtered = useMemo(() => adrSubmissions.filter((a) => {
    if (statusFilter !== 'all' && a.status !== statusFilter) return false;
    if (systemFilter && a.targetSystem !== systemFilter) return false;
    if (search && !(`${a.id}${a.adrId}${a.drugName}`.toLowerCase().includes(search.toLowerCase()))) return false;
    return true;
  }), [search, statusFilter, systemFilter]);

  const stats = useMemo(() => ({
    total: adrSubmissions.length,
    accepted: adrSubmissions.filter((a) => a.status === 'accepted').length,
    pending: adrSubmissions.filter((a) => a.status === 'pending' || a.status === 'submitted').length,
    rejected: adrSubmissions.filter((a) => a.status === 'rejected').length,
  }), []);

  return (
    <div style={{ margin: -24, minHeight: '100vh', background: '#fafaf9' }}>
      <div style={{ padding: '20px 32px 16px', background: '#ffffff', borderBottom: '1px solid rgba(9,9,11,0.08)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <div>
            <div style={{
              fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
              textTransform: 'uppercase', color: '#7c3aed', marginBottom: 4,
            }}>院内集成 · ADR</div>
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 600, letterSpacing: '-0.02em' }}>
              ADR 上报日志
            </h1>
            <div style={{ marginTop: 4, fontSize: 12, color: '#71717a' }}>
              到 NMPA / 省药监 / 院内 ADR 库 · 患者信息脱敏 · 含国家系统回执
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
          <KpiCard label="累计上报" value={stats.total.toString()} sub="本月" color="#7c3aed" />
          <KpiCard label="已受理" value={stats.accepted.toString()} sub={`${((stats.accepted / stats.total) * 100).toFixed(0)}% 受理率`} color="#16a34a" />
          <KpiCard label="处理中" value={stats.pending.toString()} sub="待 NMPA 受理" color="#2563eb" />
          <KpiCard label="被驳回" value={stats.rejected.toString()} sub="需补充材料" color="#dc2626" />
        </div>
      </div>

      <div style={{ padding: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 12, flexWrap: 'wrap' }}>
          <Space size={8} wrap>
            <Select size="small" placeholder="状态" allowClear value={statusFilter === 'all' ? undefined : statusFilter}
              onChange={(v) => setStatusFilter(v ?? 'all')} style={{ minWidth: 120 }}
              options={Object.entries(STATUS_CONF).map(([k, v]) => ({ value: k, label: v.label }))} />
            <Select size="small" placeholder="目标系统" allowClear value={systemFilter}
              onChange={(v) => setSystemFilter(v)} style={{ minWidth: 180 }}
              options={systems.map((s) => ({ value: s, label: s }))} />
            <Input size="small" placeholder="ADR ID / 药物 / 编码" prefix={<SearchOutlined />}
              style={{ width: 220 }} value={search} onChange={(e) => setSearch(e.target.value)} allowClear />
          </Space>
          <span style={{ fontSize: 11, fontFamily: mono, color: '#71717a' }}>
            {filtered.length} / {adrSubmissions.length}
          </span>
        </div>

        <Surface padding={0}>
          <Table
            dataSource={filtered} rowKey="id" size="middle"
            pagination={{ pageSize: 20 }} scroll={{ x: 'max-content' }}
            columns={[
              { title: '上报时间', dataIndex: 'submittedAt', width: 140, render: fmt },
              { title: 'ADR ID', dataIndex: 'adrId', width: 160,
                render: (v: string) => <span style={{ fontFamily: mono, fontSize: 11, color: '#7c3aed' }}>{v}</span> },
              { title: '患者（脱敏）', width: 130,
                render: (_, a: AdrSubmissionItem) => (
                  <span style={{ fontSize: 12 }}>{a.patientGender} · {a.patientAgeBand}</span>
                ) },
              { title: '可疑药物', dataIndex: 'drugName', width: 120,
                render: (v: string) => <span style={{ fontWeight: 500 }}>{v}</span> },
              { title: '不良反应', dataIndex: 'suspectedReaction', width: 130 },
              { title: '目标系统', dataIndex: 'targetSystem', width: 180 },
              { title: '受理号', dataIndex: 'receiptNo', width: 150,
                render: (v?: string) => v ? <span style={{ fontFamily: mono, fontSize: 11, color: '#16a34a' }}>{v}</span> : <span style={{ color: '#d4d4d8' }}>—</span> },
              { title: '状态', dataIndex: 'status', width: 90,
                render: (s: AdrSubmissionItem['status']) => <StatusTag s={s} /> },
              { title: '备注', dataIndex: 'remark', ellipsis: true,
                render: (v?: string) => v ?? <span style={{ color: '#d4d4d8' }}>—</span> },
              { title: '操作', width: 110, fixed: 'right' as const,
                render: (_, a: AdrSubmissionItem) => (
                  <Button size="small" icon={<FileSearchOutlined />} onClick={() => setDrawerItem(a)}>详情</Button>
                ) },
            ]}
          />
        </Surface>
      </div>

      <Drawer open={!!drawerItem} onClose={() => setDrawerItem(null)} width={620}
        title={drawerItem && <span style={{ fontFamily: mono, fontSize: 13 }}>{drawerItem.id}</span>}>
        {drawerItem && (
          <div>
            <div style={{ marginBottom: 14 }}>
              <StatusTag s={drawerItem.status} />
              <span style={{ marginLeft: 8, fontSize: 12, color: '#71717a' }}>
                → {drawerItem.targetSystem}
              </span>
            </div>
            <div style={{
              fontSize: 11, fontWeight: 600, letterSpacing: '0.05em',
              textTransform: 'uppercase', color: '#71717a', marginBottom: 8,
            }}>上报数据（脱敏后）</div>
            <pre style={{
              background: '#0f172a', color: '#cbd5e1', padding: 12,
              borderRadius: 6, fontSize: 11, fontFamily: mono,
              maxHeight: 280, overflow: 'auto', margin: 0,
            }}>{drawerItem.payloadPreview}</pre>

            {drawerItem.responseEcho && (
              <>
                <div style={{
                  fontSize: 11, fontWeight: 600, letterSpacing: '0.05em',
                  textTransform: 'uppercase', color: '#71717a', marginTop: 16, marginBottom: 8,
                }}>国家系统回执</div>
                <pre style={{
                  background: '#f0fdf4', color: '#15803d', padding: 12,
                  borderRadius: 6, fontSize: 11, fontFamily: mono,
                  border: '1px solid #bbf7d0', margin: 0,
                }}>{drawerItem.responseEcho}</pre>
              </>
            )}

            {drawerItem.remark && (
              <div style={{
                marginTop: 14, padding: '10px 12px',
                background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 6,
              }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: '#92400e', marginBottom: 4 }}>备注</div>
                <div style={{ fontSize: 12, color: '#78350f' }}>{drawerItem.remark}</div>
              </div>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}

function KpiCard({ label, value, sub, color }: { label: string; value: string; sub: string; color: string }) {
  return (
    <div style={{
      padding: '14px 16px', background: '#ffffff',
      border: '1px solid rgba(9,9,11,0.08)', borderLeft: `3px solid ${color}`,
      borderRadius: 6,
    }}>
      <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.05em', color: '#71717a', marginBottom: 6 }}>
        {label}
      </div>
      <div style={{ fontSize: 22, fontWeight: 700, color, letterSpacing: '-0.02em', fontFamily: mono }}>
        {value}
      </div>
      <div style={{ marginTop: 4, fontSize: 11, color: '#71717a' }}>{sub}</div>
    </div>
  );
}
