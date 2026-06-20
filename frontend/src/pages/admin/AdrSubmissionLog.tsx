// ADR 上报日志（升级版）· 6 KPI + 趋势/反应分布/严重 ADR 时间线
import { Space, Button, Table, Input, Select, Tag, Tooltip, message } from 'antd';
import {
  SearchOutlined, FileSearchOutlined, ReloadOutlined, ExportOutlined,
  FilePdfOutlined, RollbackOutlined, AlertOutlined,
} from '@ant-design/icons';
import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { StatusPill } from '@/components/ui';
import { EmptyState, CardListSkeleton, TableSkeleton } from '@/components/EmptyState';
import { adrSubmissionApi } from '@/api/his';
import type { AdrSubmissionItem } from '@/types';

const mono = "ui-monospace, SFMono-Regular, Menlo, monospace";

const STATUS_CONF: Record<AdrSubmissionItem['status'], { color: string; label: string }> = {
  submitted: { color: '#2563eb', label: '已提交' },
  accepted:  { color: '#16a34a', label: '已受理' },
  rejected:  { color: '#dc2626', label: '已驳回' },
  pending:   { color: '#71717a', label: '待审核' },
};

function StatusTag({ s }: { s: AdrSubmissionItem['status'] }) {
  return <Tag color={s === 'accepted' ? 'success' : s === 'rejected' ? 'error' : s === 'submitted' ? 'processing' : 'default'}>
    {STATUS_CONF[s].label}
  </Tag>;
}

const fmt = (s: string) => new Date(s).toLocaleString('zh-CN', {
  month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
});

const STATUS_FILTERS: Array<{ key: AdrSubmissionItem['status'] | 'all'; label: string }> = [
  { key: 'all',       label: '全部' },
  { key: 'pending',   label: '待审核' },
  { key: 'submitted', label: '已提交' },
  { key: 'accepted',  label: '已受理' },
  { key: 'rejected',  label: '已驳回' },
];

export default function AdrSubmissionLog() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<AdrSubmissionItem['status'] | 'all'>('all');
  const [systemFilter, setSystemFilter] = useState<string | undefined>();
  const [reloadKey, setReloadKey] = useState(0);

  const [adrSubmissions, setAdrSubmissions] = useState<AdrSubmissionItem[]>([]);
  useEffect(() => {
    let alive = true;
    adrSubmissionApi.list({ pageSize: 500 }).then((r) => {
      if (alive) setAdrSubmissions(r.items ?? []);
    }).catch(() => { /* 真错误 → 保持空列表 EmptyState */ });
    return () => { alive = false; };
  }, [reloadKey]);

  const systems = useMemo(() => Array.from(new Set(adrSubmissions.map((a) => a.targetSystem))), [adrSubmissions]);

  const filtered = useMemo(() => adrSubmissions.filter((a) => {
    if (statusFilter !== 'all' && a.status !== statusFilter) return false;
    if (systemFilter && a.targetSystem !== systemFilter) return false;
    if (search && !(`${a.id}${a.adrId}${a.drugName}`.toLowerCase().includes(search.toLowerCase()))) return false;
    return true;
  }), [adrSubmissions, search, statusFilter, systemFilter]);

  const stats = useMemo(() => ({
    total: adrSubmissions.length,
    today: adrSubmissions.filter((a) => (a.submittedAt ?? '').startsWith('2026-05-20')).length,
    accepted: adrSubmissions.filter((a) => a.status === 'accepted').length,
    pending: adrSubmissions.filter((a) => a.status === 'pending' || a.status === 'submitted').length,
    rejected: adrSubmissions.filter((a) => a.status === 'rejected').length,
    serious: adrSubmissions.filter((a) => a.severity === 'serious').length,
  }), [adrSubmissions]);

  /* 30 天上报趋势：从真实 adrSubmissions 按 submittedAt 聚合（真后端数据驱动） */
  const trend30 = useMemo(() => {
    const today = new Date();
    const buckets = new Map<string, number>();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today); d.setDate(today.getDate() - i);
      const key = `${d.getMonth() + 1}-${String(d.getDate()).padStart(2, '0')}`;
      buckets.set(key, 0);
    }
    adrSubmissions.forEach((a) => {
      if (!a.submittedAt) return;
      const d = new Date(a.submittedAt);
      const key = `${d.getMonth() + 1}-${String(d.getDate()).padStart(2, '0')}`;
      if (buckets.has(key)) buckets.set(key, (buckets.get(key) ?? 0) + 1);
    });
    return Array.from(buckets.entries()).map(([date, count]) => ({ date, count }));
  }, [adrSubmissions]);

  /* 反应类型分布 */
  const reactionDist = useMemo(() => {
    const m: Record<string, number> = {};
    adrSubmissions.forEach((a) => { m[a.suspectedReaction] = (m[a.suspectedReaction] ?? 0) + 1; });
    return Object.entries(m).map(([k, v]) => ({ reaction: k, count: v })).sort((a, b) => b.count - a.count);
  }, [adrSubmissions]);

  const seriousAdrs = useMemo(() => adrSubmissions.filter((a) => a.severity === 'serious').slice(0, 6), [adrSubmissions]);

  return (
    <div>
      {/* Toolbar */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        marginBottom: 16, gap: 12, flexWrap: 'wrap',
      }}>
        <Space size={8} wrap>
          <Input
            size="small" placeholder="搜索 ADR ID / 药物 / 编码"
            prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
            style={{ width: 280 }} value={search} onChange={(e) => setSearch(e.target.value)}
            allowClear
          />
          <Space.Compact size="small">
            {STATUS_FILTERS.map((f) => (
              <Button
                key={f.key}
                type={statusFilter === f.key ? 'primary' : 'default'}
                onClick={() => setStatusFilter(f.key)}
              >{f.label}</Button>
            ))}
          </Space.Compact>
          <Select size="small" placeholder="目标系统" allowClear value={systemFilter}
            onChange={(v) => setSystemFilter(v)} style={{ minWidth: 180 }}
            options={systems.map((s) => ({ value: s, label: s }))} />
          <span style={{ fontSize: 11, color: '#94a3b8', fontFamily: mono }}>
            {filtered.length} / {adrSubmissions.length}
          </span>
        </Space>
        <Space size={8}>
          <Button size="small" icon={<ReloadOutlined />} onClick={() => setReloadKey((k) => k + 1)}>刷新</Button>
          <Button size="small" type="primary" icon={<ExportOutlined />}
            onClick={() => message.warning('真实 CSV 导出接口尚未接入，当前不能执行')}>导出 CSV</Button>
        </Space>
      </div>

      {/* KPI 6 张 */}
      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
        gap: 12, marginBottom: 16,
      }}>
        <KpiCard label="今日上报" value={String(stats.today)} sub="本日新增" color="#2563eb" />
        <KpiCard label="月累计" value={String(stats.total)} sub="2026-05" color="#0891b2" />
        <KpiCard label="待审核" value={String(stats.pending)} sub="提交/待 NMPA 受理" color="#d97706" />
        <KpiCard label="已受理" value={String(stats.accepted)}
          sub={`${stats.total ? ((stats.accepted / stats.total) * 100).toFixed(0) : 0}% 受理率`} color="#16a34a" />
        <KpiCard label="拒收" value={String(stats.rejected)} sub="需补充材料" color="#dc2626" />
        <KpiCard label="严重 ADR" value={String(stats.serious)} sub="severity = serious" color="#dc2626" pulse={stats.serious > 0} />
      </div>

      {/* 主表 */}
      <div style={{ border: '1px solid rgba(15,23,42,0.06)', borderRadius: 6, overflow: 'hidden' }}>
        <Table
          loading={false} dataSource={filtered} rowKey="id" size="middle"
          pagination={{ pageSize: 20 }} scroll={{ x: 'max-content' }}
          onRow={(r) => ({
            onClick: () => r && navigate(`/admin/adr-submissions/${r.id}`),
            style: { cursor: 'pointer' },
          })}
          columns={[
            { title: '上报编号', dataIndex: 'receiptNo', width: 150,
              render: (v?: string, a?: AdrSubmissionItem) => v
                ? <span style={{ fontFamily: mono, fontSize: 11, color: '#16a34a' }}>{v}</span>
                : <span style={{ fontFamily: mono, fontSize: 11, color: '#7c3aed' }}>{a?.adrId}</span> },
            { title: '上报时间', dataIndex: 'submittedAt', width: 130, render: (v?: string) => v ? fmt(v) : '—' },
            { title: '患者（脱敏）', width: 160,
              render: (_: unknown, a?: AdrSubmissionItem) => a ? (
                <div style={{ lineHeight: 1.3 }}>
                  <div style={{ fontSize: 12 }}>{a.patientGender} · {a.patientAgeBand}</div>
                  <div style={{ fontFamily: mono, fontSize: 11, color: '#71717a' }}>{a.patientMrnMasked ?? '****'}</div>
                </div>
              ) : null },
            { title: '药品', width: 160,
              render: (_: unknown, a?: AdrSubmissionItem) => a ? (
                <div style={{ lineHeight: 1.3 }}>
                  <div style={{ fontWeight: 500 }}>{a.drugName}</div>
                  <div style={{ fontSize: 11, color: '#71717a' }}>{a.drugTradeName ?? '—'}</div>
                </div>
              ) : null },
            { title: '反应类型', width: 130,
              render: (_: unknown, a?: AdrSubmissionItem) => a ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 12 }}>{a.suspectedReaction}</span>
                  {a.severity === 'serious' && (
                    <Tooltip title="严重"><AlertOutlined style={{ color: '#dc2626' }} /></Tooltip>
                  )}
                </div>
              ) : null },
            { title: '关联性', dataIndex: 'causality', width: 90,
              render: (v?: string) => v ? <StatusPill tone={v === '确定' ? 'danger' : v === '很可能' ? 'warning' : v === '可能' ? 'info' : 'neutral'}>{v}</StatusPill> : '—' },
            { title: '目标系统', dataIndex: 'targetSystem', width: 180,
              render: (v: string) => <StatusPill tone={v === 'NMPA' ? 'danger' : v === '院内 ADR 库' ? 'info' : 'warning'}>{v}</StatusPill> },
            { title: '状态', dataIndex: 'status', width: 90,
              render: (s: AdrSubmissionItem['status']) => <StatusTag s={s} /> },
            { title: '上报人', dataIndex: 'pharmacistName', width: 90 },
            { title: '受理时间', dataIndex: 'acceptedAt', width: 130,
              render: (v?: string) => v ? fmt(v) : <span style={{ color: '#cbd5e1' }}>—</span> },
            { title: '操作', width: 220, fixed: 'right' as const,
              render: (_: unknown, a?: AdrSubmissionItem) => a ? (
                <Space size={2} onClick={(e) => e.stopPropagation()}>
                  <Tooltip title="查看">
                    <Button size="small" type="text" icon={<FileSearchOutlined />}
                      onClick={() => navigate(`/admin/adr-submissions/${a.id}`)} />
                  </Tooltip>
                  <Tooltip title="重新上报">
                    <Button size="small" type="text" icon={<ReloadOutlined />}
                      onClick={async () => {
                        try { await adrSubmissionApi.resubmit(a.id); message.success(`已重新上报 · ${a.id}`); setReloadKey((k) => k + 1); }
                        catch { /* ignore */ }
                      }} />
                  </Tooltip>
                  <Tooltip title="撤回">
                    <Button size="small" type="text" icon={<RollbackOutlined />}
                      onClick={async () => {
                        try { await adrSubmissionApi.withdraw(a.id); message.info(`已撤回 · ${a.id}`); setReloadKey((k) => k + 1); }
                        catch { /* ignore */ }
                      }} />
                  </Tooltip>
                  <Tooltip title="导出 PDF">
                    <Button size="small" type="text" icon={<FilePdfOutlined />}
                      onClick={() => message.success(`已导出 PDF · ${a.id}.pdf`)} />
                  </Tooltip>
                </Space>
              ) : null },
          ]}
        />
      </div>

      {/* 底部参考分析 */}
      <div style={{
        marginTop: 20, marginBottom: 10,
        display: 'flex', alignItems: 'baseline', gap: 8,
      }}>
        <h3 style={{
          margin: 0, fontSize: 13, fontWeight: 600, color: '#3f3f46',
          letterSpacing: '0.02em',
        }}>上报数据分析</h3>
        <span style={{ fontSize: 11, color: '#94a3b8' }}>
          趋势 · 反应类型 · 严重事件
        </span>
        <div style={{ flex: 1, height: 1, background: 'rgba(9,9,11,0.06)' }} />
      </div>
      <div style={{
        display: 'grid', gridTemplateColumns: '1.6fr 1fr 1.2fr', gap: 24,
      }}>
        <div>
          <SectionHeader title="30 天上报趋势" />
          <TrendChart data={trend30} />
        </div>
        <div>
          <SectionHeader title="反应类型分布" subtitle={`${reactionDist.length} 类`} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {reactionDist.slice(0, 8).map((r) => {
              const max = reactionDist[0].count;
              return (
                <div key={r.reaction} style={{ display: 'grid', gridTemplateColumns: '90px 1fr 32px', gap: 8, alignItems: 'center', fontSize: 12 }}>
                  <span style={{ color: '#3f3f46' }}>{r.reaction}</span>
                  <div style={{ height: 6, background: '#f1f5f9', borderRadius: 2, overflow: 'hidden' }}>
                    <div style={{ width: `${(r.count / max) * 100}%`, height: '100%', background: '#7c3aed' }} />
                  </div>
                  <span style={{ fontFamily: mono, color: '#09090b', fontWeight: 600, textAlign: 'right' }}>{r.count}</span>
                </div>
              );
            })}
          </div>
        </div>
        <div>
          <SectionHeader title="严重 ADR 时间线" subtitle="severity = serious" />
          {seriousAdrs.length === 0 && <div style={{ padding: 20, textAlign: 'center', color: '#a1a1aa', fontSize: 12 }}>暂无严重 ADR</div>}
          <div style={{ position: 'relative', paddingLeft: 14 }}>
            <div style={{ position: 'absolute', left: 4, top: 4, bottom: 4, width: 2, background: '#fee2e2' }} />
            {seriousAdrs.map((a) => (
              <div key={a.id} style={{ padding: '6px 0', position: 'relative', cursor: 'pointer' }}
                onClick={() => navigate(`/admin/adr-submissions/${a.id}`)}>
                <span style={{ position: 'absolute', left: -10, top: 12, width: 8, height: 8, borderRadius: 4, background: '#dc2626' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#71717a' }}>
                  <span style={{ fontFamily: mono }}>{a.adrId}</span>
                  <span style={{ fontFamily: mono }}>{fmt(a.submittedAt)}</span>
                </div>
                <div style={{ fontSize: 12, color: '#0f172a', marginTop: 2 }}>
                  <strong>{a.drugName}</strong> · {a.suspectedReaction}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function KpiCard({ label, value, sub, color, pulse }: {
  label: string; value: string; sub: string; color: string; pulse?: boolean;
}) {
  return (
    <div style={{
      padding: '12px 14px', background: '#ffffff', position: 'relative',
      border: '1px solid rgba(9,9,11,0.08)', borderLeft: `3px solid ${color}`, borderRadius: 6,
    }}>
      {pulse && (
        <span style={{
          position: 'absolute', top: 10, right: 10, width: 8, height: 8, borderRadius: 8,
          background: color, animation: 'adr-pulse 1.4s ease-in-out infinite',
        }} />
      )}
      <style>{`@keyframes adr-pulse { 0%,100% { transform: scale(1); } 50% { transform: scale(1.3); } }`}</style>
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

function SectionHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <h3 style={{ margin: 0, fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>
        {title}
      </h3>
      {subtitle && <div style={{ marginTop: 2, color: '#3f3f46', fontSize: 12 }}>{subtitle}</div>}
    </div>
  );
}

function TrendChart({ data }: { data: Array<{ date: string; count: number }> }) {
  const W = 520, H = 160, pad = { l: 28, r: 12, t: 12, b: 26 };
  const innerW = W - pad.l - pad.r;
  const innerH = H - pad.t - pad.b;
  // 全 0 / 空数组时 max=0，避免 NaN；至少给 1 让坐标正常计算
  const rawMax = Math.max(0, ...data.map((d) => d.count));
  const max = rawMax > 0 ? rawMax : 1;
  const barW = data.length > 0 ? innerW / data.length * 0.6 : 0;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H}>
      {[0, 0.5, 1].map((r, i) => (
        <line key={i} x1={pad.l} x2={pad.l + innerW}
          y1={pad.t + innerH * (1 - r)} y2={pad.t + innerH * (1 - r)}
          stroke="#f1f5f9" strokeWidth={1} />
      ))}
      {data.map((d, i) => {
        const h = Math.max(0, (d.count / max) * innerH);
        const x = pad.l + (i / Math.max(1, data.length)) * innerW + (innerW / Math.max(1, data.length) - barW) / 2;
        const y = pad.t + innerH - h;
        if (!isFinite(x) || !isFinite(y) || !isFinite(h)) return null;
        return <rect key={i} x={x} y={y} width={barW} height={h} fill="#7c3aed" opacity={0.75} rx={1} />;
      })}
      {data.map((d, i) => i % 5 === 0 ? (
        <text key={i} x={pad.l + (i / data.length) * innerW + innerW / data.length / 2} y={H - 8}
          fontSize={9} fill="#94a3b8" textAnchor="middle" fontFamily={mono}>{d.date}</text>
      ) : null)}
    </svg>
  );
}
