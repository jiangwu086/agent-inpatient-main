// HIS 对接监控 · push log + 7d 趋势 + 资源分布
import { Space, Button, Table, Input, Select, message, Tooltip } from 'antd';
import {
  SearchOutlined, ReloadOutlined, ApiOutlined, WarningOutlined,
} from '@ant-design/icons';
import { useState, useMemo } from 'react';
import { hisPushLogs, hisPush7dTrend, hisResourceTypeDist } from '@/mock';
import { Surface } from '@/components/ui';
import { useHideChromeOnMount } from '@/stores/ui';
import type { ConnectorPushLog, HisPushStatus } from '@/types';

const mono = "ui-monospace, SFMono-Regular, Menlo, monospace";

const HIS_CONF: Record<HisPushStatus, { color: string; label: string }> = {
  pending: { color: '#71717a', label: 'PENDING' },
  sent:    { color: '#2563eb', label: 'SENT' },
  acked:   { color: '#16a34a', label: 'ACKED' },
  failed:  { color: '#dc2626', label: 'FAILED' },
  dead:    { color: '#dc2626', label: 'DEAD' },
};

function HisBadge({ status }: { status: HisPushStatus }) {
  const c = HIS_CONF[status];
  return (
    <span style={{
      padding: '2px 8px', borderRadius: 4, fontSize: 10, fontWeight: 600,
      fontFamily: mono, letterSpacing: '0.05em',
      background: `${c.color}14`, color: c.color, border: `1px solid ${c.color}33`,
      display: 'inline-flex', alignItems: 'center', gap: 4,
    }}>
      {status === 'dead' && <span style={{ fontWeight: 700 }}>!</span>}
      {c.label}
    </span>
  );
}

const fmt = (s?: string) => s ? new Date(s).toLocaleString('zh-CN', {
  month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
}) : '—';

const RES_LABEL: Record<ConnectorPushLog['resourceType'], string> = {
  billing_charge: '15 元加收',
  progress_note: '病程回写',
  order_amendment: '医嘱修改',
  adr_notification: 'ADR 上报',
};

export default function HisIntegrationMonitor() {
  useHideChromeOnMount();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<HisPushStatus | 'all'>('all');
  const [resFilter, setResFilter] = useState<ConnectorPushLog['resourceType'] | 'all'>('all');

  const filtered = useMemo(() => hisPushLogs.filter((l) => {
    if (statusFilter !== 'all' && l.status !== statusFilter) return false;
    if (resFilter !== 'all' && l.resourceType !== resFilter) return false;
    if (search && !(`${l.id}${l.resourceId}${l.targetEndpoint}`.toLowerCase().includes(search.toLowerCase()))) return false;
    return true;
  }), [search, statusFilter, resFilter]);

  const stats = useMemo(() => {
    const total = hisPushLogs.length;
    const acked = hisPushLogs.filter((l) => l.status === 'acked').length;
    const failed = hisPushLogs.filter((l) => l.status === 'failed').length;
    const dead = hisPushLogs.filter((l) => l.status === 'dead').length;
    const avgMs = Math.round(
      hisPushLogs.filter((l) => l.durationMs).reduce((s, l) => s + (l.durationMs ?? 0), 0) /
      Math.max(1, hisPushLogs.filter((l) => l.durationMs).length)
    );
    return { total, acked, failed, dead, avgMs, successRate: acked / total };
  }, []);

  return (
    <div style={{ margin: -24, minHeight: '100vh', background: '#fafaf9' }}>
      {/* Banner */}
      <div style={{ padding: '20px 32px 16px', background: '#ffffff', borderBottom: '1px solid rgba(9,9,11,0.08)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <div>
            <div style={{
              fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
              textTransform: 'uppercase', color: '#2563eb', marginBottom: 4,
            }}>院内集成 · HIS PUSH</div>
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 600, letterSpacing: '-0.02em' }}>
              HIS 对接监控
            </h1>
            <div style={{ marginTop: 4, fontSize: 12, color: '#71717a' }}>
              加收 / 病程 / 医嘱修改 / ADR 通用 push 通道 · 失败自动重试 · 6 次后转死信
            </div>
          </div>
        </div>

        {/* 5 头部小卡 */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 12 }}>
          <KpiCard label="今日 push 总数" value={stats.total.toString()} sub="全部资源类型" color="#2563eb" />
          <KpiCard label="成功率" value={`${(stats.successRate * 100).toFixed(1)}%`} sub={`${stats.acked} ACKED`} color="#16a34a" />
          <KpiCard label="平均延迟" value={`${stats.avgMs}ms`} sub="P50 ~400ms" color="#7c3aed" />
          <KpiCard label="失败数" value={stats.failed.toString()} sub="待重试" color="#d97706" />
          <KpiCard label="死信数" value={stats.dead.toString()} sub="需人工处理" color="#dc2626" />
        </div>
      </div>

      <div style={{ padding: 24 }}>
        {/* 趋势 + 资源分布 */}
        <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: 12, marginBottom: 12 }}>
          <Surface padding={16}>
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 12 }}>
              近 7 日 PUSH 趋势 · 成功 / 失败 / 死信
            </div>
            <TrendChart data={hisPush7dTrend} />
          </Surface>

          <Surface padding={16}>
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 12 }}>
              资源类型分布
            </div>
            <ResourceDist data={hisResourceTypeDist} />
          </Surface>
        </div>

        {/* Toolbar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 12, flexWrap: 'wrap' }}>
          <Space size={8} wrap>
            <Select size="small" placeholder="状态" allowClear value={statusFilter === 'all' ? undefined : statusFilter}
              onChange={(v) => setStatusFilter(v ?? 'all')} style={{ minWidth: 130 }}
              options={[
                { value: 'pending', label: 'PENDING' },
                { value: 'sent', label: 'SENT' },
                { value: 'acked', label: 'ACKED' },
                { value: 'failed', label: 'FAILED' },
                { value: 'dead', label: 'DEAD' },
              ]} />
            <Select size="small" placeholder="资源类型" allowClear value={resFilter === 'all' ? undefined : resFilter}
              onChange={(v) => setResFilter(v ?? 'all')} style={{ minWidth: 140 }}
              options={[
                { value: 'billing_charge', label: '15 元加收' },
                { value: 'progress_note', label: '病程回写' },
                { value: 'order_amendment', label: '医嘱修改' },
                { value: 'adr_notification', label: 'ADR 上报' },
              ]} />
            <Input size="small" placeholder="搜索 push id / resource id / endpoint" prefix={<SearchOutlined />}
              style={{ width: 280 }} value={search} onChange={(e) => setSearch(e.target.value)} allowClear />
          </Space>
          <span style={{ fontSize: 11, fontFamily: mono, color: '#71717a' }}>
            {filtered.length} / {hisPushLogs.length}
          </span>
        </div>

        <Surface padding={0}>
          <Table
            dataSource={filtered} rowKey="id" size="middle"
            pagination={{ pageSize: 20 }} scroll={{ x: 'max-content' }}
            columns={[
              { title: '时间', dataIndex: 'ts', width: 140, render: fmt },
              { title: '资源类型', dataIndex: 'resourceType', width: 100,
                render: (v: ConnectorPushLog['resourceType']) => (
                  <span style={{ fontSize: 11, fontWeight: 500 }}>{RES_LABEL[v]}</span>
                ) },
              { title: '资源 ID', dataIndex: 'resourceId', width: 160,
                render: (v: string) => <span style={{ fontFamily: mono, fontSize: 11, color: '#2563eb' }}>{v}</span> },
              { title: '目标系统', dataIndex: 'targetSystem', width: 120 },
              { title: 'Endpoint', dataIndex: 'targetEndpoint', ellipsis: true,
                render: (v: string) => (
                  <Tooltip title={v}>
                    <span style={{ fontFamily: mono, fontSize: 11, color: '#71717a' }}>{v}</span>
                  </Tooltip>
                ) },
              { title: '状态', dataIndex: 'status', width: 90,
                render: (s: HisPushStatus) => <HisBadge status={s} /> },
              { title: '重试', dataIndex: 'retryCount', width: 60, align: 'right' as const,
                render: (v: number) => (
                  <span style={{ fontFamily: mono, fontSize: 11, color: v > 0 ? '#dc2626' : '#71717a' }}>{v}</span>
                ) },
              { title: '下次重试', dataIndex: 'nextRetryAt', width: 140, render: fmt },
              { title: '错误信息', dataIndex: 'errorMessage', ellipsis: true,
                render: (v?: string) => v ? (
                  <Tooltip title={v}>
                    <span style={{ fontSize: 11, color: '#dc2626', fontFamily: mono }}>{v}</span>
                  </Tooltip>
                ) : <span style={{ color: '#d4d4d8' }}>—</span> },
              { title: '操作', width: 160, fixed: 'right' as const,
                render: (_, l: ConnectorPushLog) => (
                  <Space size={4}>
                    {(l.status === 'failed' || l.status === 'dead') && (
                      <>
                        <Button size="small" type="primary" danger icon={<ReloadOutlined />}
                          onClick={() => message.success(`已重试 · ${l.id}`)}>
                          重试
                        </Button>
                        {l.status === 'dead' && (
                          <Button size="small" icon={<WarningOutlined />}
                            onClick={() => message.info(`已转人工处理 · ${l.id}`)}>
                            死信
                          </Button>
                        )}
                      </>
                    )}
                    {l.status === 'acked' && (
                      <Tooltip title={`耗时 ${l.durationMs ?? 0}ms`}>
                        <span style={{ fontFamily: mono, fontSize: 11, color: '#16a34a' }}>OK</span>
                      </Tooltip>
                    )}
                  </Space>
                ) },
            ]}
          />
        </Surface>
      </div>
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

// 简易折线图（成功 + 失败 + 死信 3 条线）
function TrendChart({ data }: { data: { dates: string[]; ok: number[]; failed: number[]; dead: number[] } }) {
  const w = 520; const h = 150; const pad = 20;
  const maxV = Math.max(...data.ok, ...data.failed, ...data.dead, 10) * 1.1;
  const stepX = (w - pad * 2) / (data.dates.length - 1);
  const toPath = (vals: number[]) => vals.map((v, i) => `${i === 0 ? 'M' : 'L'} ${pad + i * stepX} ${h - pad - (v / maxV) * (h - pad * 2)}`).join(' ');

  return (
    <div>
      <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: h }}>
        {/* 网格 */}
        {[0, 0.5, 1].map((p) => (
          <line key={p} x1={pad} y1={h - pad - p * (h - pad * 2)} x2={w - pad} y2={h - pad - p * (h - pad * 2)}
            stroke="rgba(9,9,11,0.06)" strokeDasharray="2,3" />
        ))}
        <path d={toPath(data.ok)} stroke="#16a34a" strokeWidth={2} fill="none" />
        <path d={toPath(data.failed)} stroke="#d97706" strokeWidth={2} fill="none" />
        <path d={toPath(data.dead)} stroke="#dc2626" strokeWidth={2} fill="none" />
        {data.ok.map((v, i) => (
          <circle key={`o${i}`} cx={pad + i * stepX} cy={h - pad - (v / maxV) * (h - pad * 2)} r={3} fill="#16a34a" />
        ))}
        {data.dates.map((d, i) => (
          <text key={`x${i}`} x={pad + i * stepX} y={h - 4} fontSize={9} fill="#71717a" textAnchor="middle" fontFamily={mono}>{d}</text>
        ))}
      </svg>
      <div style={{ display: 'flex', gap: 14, fontSize: 11, color: '#71717a', justifyContent: 'center', marginTop: 8 }}>
        <span><span style={{ display: 'inline-block', width: 10, height: 2, background: '#16a34a', marginRight: 4, verticalAlign: 'middle' }} />成功</span>
        <span><span style={{ display: 'inline-block', width: 10, height: 2, background: '#d97706', marginRight: 4, verticalAlign: 'middle' }} />失败</span>
        <span><span style={{ display: 'inline-block', width: 10, height: 2, background: '#dc2626', marginRight: 4, verticalAlign: 'middle' }} />死信</span>
      </div>
    </div>
  );
}

// 简易饼图
function ResourceDist({ data }: { data: { type: string; count: number; color: string }[] }) {
  const total = data.reduce((s, d) => s + d.count, 0);
  const cx = 70, cy = 70, r = 56;
  let acc = 0;
  const arcs = data.map((d) => {
    const start = (acc / total) * Math.PI * 2 - Math.PI / 2;
    acc += d.count;
    const end = (acc / total) * Math.PI * 2 - Math.PI / 2;
    const large = end - start > Math.PI ? 1 : 0;
    const x1 = cx + r * Math.cos(start), y1 = cy + r * Math.sin(start);
    const x2 = cx + r * Math.cos(end),   y2 = cy + r * Math.sin(end);
    return { d: `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z`, color: d.color, type: d.type, pct: d.count / total };
  });
  return (
    <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
      <svg viewBox="0 0 140 140" width={140} height={140} style={{ flexShrink: 0 }}>
        {arcs.map((a, i) => <path key={i} d={a.d} fill={a.color} opacity={0.85} stroke="#ffffff" strokeWidth={1.5} />)}
        <circle cx={cx} cy={cy} r={28} fill="#ffffff" />
        <text x={cx} y={cy - 2} fontSize={9} fill="#71717a" textAnchor="middle">本周总</text>
        <text x={cx} y={cy + 12} fontSize={14} fontFamily={mono} fontWeight={700} fill="#09090b" textAnchor="middle">{total}</text>
      </svg>
      <div style={{ flex: 1 }}>
        {data.map((d) => (
          <div key={d.type} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, fontSize: 11 }}>
            <span style={{ width: 10, height: 10, background: d.color, borderRadius: 2 }} />
            <span style={{ flex: 1, color: '#3f3f46' }}>{d.type}</span>
            <span style={{ fontFamily: mono, color: '#09090b', fontWeight: 600 }}>{d.count}</span>
            <span style={{ fontFamily: mono, color: '#71717a', minWidth: 36, textAlign: 'right' }}>
              {((d.count / total) * 100).toFixed(0)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// silence unused import
void ApiOutlined;
