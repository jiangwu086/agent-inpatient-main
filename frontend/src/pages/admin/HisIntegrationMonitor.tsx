// HIS 对接监控（升级版）· 6 KPI + 趋势/分布/Top 失败 + 主表
import { Space, Button, Table, Input, Select, message, Tooltip } from 'antd';
import {
  SearchOutlined, ReloadOutlined, ExportOutlined, WarningOutlined,
  CopyOutlined, SettingOutlined, FileSearchOutlined,
} from '@ant-design/icons';
import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { hisPushLogs, hisPush7dTrend, hisResourceTypeDist } from '@/mock';
import { Surface, StatusPill } from '@/components/ui';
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

function MethodPill({ method }: { method?: string }) {
  if (!method) return null;
  const color = method === 'GET' ? '#16a34a' : method === 'POST' ? '#2563eb' : method === 'PUT' ? '#d97706' : '#dc2626';
  return (
    <span style={{
      fontFamily: mono, fontSize: 10, fontWeight: 600,
      padding: '1px 5px', borderRadius: 3,
      background: `${color}14`, color, border: `1px solid ${color}33`,
    }}>{method}</span>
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

const STATUS_FILTERS: Array<{ key: HisPushStatus | 'all'; label: string }> = [
  { key: 'all',      label: '全部' },
  { key: 'pending',  label: 'QUEUED' },
  { key: 'sent',     label: 'SENDING' },
  { key: 'acked',    label: 'ACKED' },
  { key: 'failed',   label: 'FAILED' },
  { key: 'dead',     label: 'DEAD' },
];

/* ─── 内联 mini sparkline ─── */
function Sparkline({ values, color = '#2563eb', width = 70, height = 22 }: {
  values: number[]; color?: string; width?: number; height?: number;
}) {
  if (values.length < 2) return null;
  const min = Math.min(...values), max = Math.max(...values), span = max - min || 1;
  const step = width / (values.length - 1);
  const pts = values.map((v, i) => [i * step, height - 2 - ((v - min) / span) * (height - 4)] as const);
  const path = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} style={{ display: 'block' }}>
      <path d={path} stroke={color} strokeWidth={1.4} fill="none" />
    </svg>
  );
}

export default function HisIntegrationMonitor() {
  const navigate = useNavigate();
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
    const pending = hisPushLogs.filter((l) => l.status === 'pending').length;
    const sent = hisPushLogs.filter((l) => l.status === 'sent').length;
    const durations = hisPushLogs.filter((l) => l.durationMs).map((l) => l.durationMs!) as number[];
    durations.sort((a, b) => a - b);
    const p50 = durations[Math.floor(durations.length * 0.5)] ?? 0;
    const p95 = durations[Math.floor(durations.length * 0.95)] ?? 0;
    return {
      total, acked, failed, dead, pending, sent, p50, p95,
      successRate: acked / Math.max(1, total),
      queueDepth: pending + sent,
    };
  }, []);

  const endpointFailTop = useMemo(() => {
    const groups: Record<string, { endpoint: string; count: number; lastError?: string }> = {};
    hisPushLogs.filter((l) => l.status === 'failed' || l.status === 'dead').forEach((l) => {
      const key = l.targetEndpoint;
      groups[key] = groups[key] ?? { endpoint: key, count: 0 };
      groups[key].count += 1;
      groups[key].lastError = l.errorMessage;
    });
    return Object.values(groups).sort((a, b) => b.count - a.count).slice(0, 5);
  }, []);

  const retryingTasks = useMemo(
    () => hisPushLogs.filter((l) => l.status === 'failed' && l.nextRetryAt).slice(0, 6),
    [],
  );

  return (
    <div>
      {/* Toolbar */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        marginBottom: 16, gap: 12, flexWrap: 'wrap',
      }}>
        <Space size={8} wrap>
          <Input
            size="small" placeholder="搜索 push id / resource id / endpoint"
            prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
            style={{ width: 320 }} value={search} onChange={(e) => setSearch(e.target.value)}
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
          <Select size="small" placeholder="资源类型" allowClear value={resFilter === 'all' ? undefined : resFilter}
            onChange={(v) => setResFilter(v ?? 'all')} style={{ minWidth: 140 }}
            options={[
              { value: 'billing_charge', label: '15 元加收' },
              { value: 'progress_note', label: '病程回写' },
              { value: 'order_amendment', label: '医嘱修改' },
              { value: 'adr_notification', label: 'ADR 上报' },
            ]} />
          <span style={{ fontSize: 11, color: '#94a3b8', fontFamily: mono }}>
            {filtered.length} / {hisPushLogs.length}
          </span>
        </Space>
        <Space size={8}>
          <Button size="small" icon={<SettingOutlined />} onClick={() => navigate('/admin/his-connector-config')}>
            HIS 连接器配置
          </Button>
          <Button size="small" icon={<ReloadOutlined />}>刷新</Button>
          <Button size="small" type="primary" icon={<ExportOutlined />}>导出 CSV</Button>
        </Space>
      </div>

      {/* KPI 6 张 */}
      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
        gap: 12, marginBottom: 16,
      }}>
        <KpiCard label="今日 PUSH" value={stats.total.toString()} sub="全部资源" color="#2563eb"
          spark={hisPush7dTrend.ok} sparkColor="#2563eb" />
        <KpiCard label="成功率" value={`${(stats.successRate * 100).toFixed(1)}%`}
          sub={`↑ ${(stats.successRate * 100 - 95).toFixed(1)}% vs 周一`} color="#16a34a" />
        <KpiCard label="P50 / P95 延迟" value={`${stats.p50} / ${stats.p95}`} sub="ms · 端到端" color="#7c3aed" />
        <KpiCard label="失败数" value={stats.failed.toString()} sub="待重试"
          color={stats.failed >= 10 ? '#dc2626' : stats.failed >= 5 ? '#d97706' : '#16a34a'} />
        <KpiCard label="死信数" value={stats.dead.toString()} sub="需人工处理" color="#dc2626"
          pulse={stats.dead > 0} />
        <KpiCard label="队列积压" value={stats.queueDepth.toString()}
          sub={`pending ${stats.pending} / sending ${stats.sent}`} color="#d97706" />
      </div>

      {/* 第二行：趋势 + 资源分布 + 状态分布 */}
      <div style={{
        display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 12, marginBottom: 16,
      }}>
        <Surface padding={16}>
          <SectionHeader title="近 7 日 PUSH 趋势" subtitle="成功 / 失败 / 死信" />
          <TrendChart data={hisPush7dTrend} />
        </Surface>

        <Surface padding={12}>
          <SectionHeader title="资源类型分布" />
          <ResourceDist data={hisResourceTypeDist} />
        </Surface>

        <Surface padding={12}>
          <SectionHeader title="状态分布矩阵" />
          <StatusMatrix stats={stats} />
        </Surface>
      </div>

      {/* 第三行：失败 Top 5 + 重试中任务 */}
      <div style={{
        display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 12, marginBottom: 16,
      }}>
        <Surface padding={16}>
          <SectionHeader title="失败 Top 5 endpoint" subtitle="按错误聚类降序" />
          {endpointFailTop.length === 0 && <div style={{ padding: 20, textAlign: 'center', color: '#a1a1aa', fontSize: 12 }}>暂无失败</div>}
          {endpointFailTop.map((e, i) => {
            const max = endpointFailTop[0].count;
            return (
              <div key={i} style={{ display: 'grid', gridTemplateColumns: '20px 1fr 60px', gap: 10, alignItems: 'center', padding: '6px 0', borderBottom: '1px solid rgba(9,9,11,0.04)' }}>
                <span style={{ fontFamily: mono, color: '#dc2626', fontWeight: 700 }}>{i + 1}</span>
                <div style={{ minWidth: 0 }}>
                  <code style={{ fontFamily: mono, fontSize: 11, color: '#0f172a', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {e.endpoint}
                  </code>
                  {e.lastError && (
                    <div style={{ fontSize: 11, color: '#dc2626', marginTop: 2, fontFamily: mono, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {e.lastError}
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <div style={{ flex: 1, height: 4, background: '#fef2f2', borderRadius: 2, overflow: 'hidden' }}>
                    <div style={{ width: `${(e.count / max) * 100}%`, height: '100%', background: '#dc2626' }} />
                  </div>
                  <span style={{ fontFamily: mono, color: '#dc2626', fontWeight: 600 }}>{e.count}</span>
                </div>
              </div>
            );
          })}
        </Surface>

        <Surface padding={16}>
          <SectionHeader title="重试中任务" subtitle="即将触发的下次重试" />
          {retryingTasks.length === 0 && <div style={{ padding: 20, textAlign: 'center', color: '#a1a1aa', fontSize: 12 }}>暂无重试任务</div>}
          {retryingTasks.map((t) => (
            <div key={t.id} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '6px 0', borderBottom: '1px solid rgba(9,9,11,0.04)', fontSize: 11 }}>
              <span style={{ fontFamily: mono, color: '#2563eb', cursor: 'pointer' }}
                onClick={() => navigate(`/admin/his-integration/${t.id}`)}>{t.id}</span>
              <span style={{ flex: 1, fontFamily: mono, color: '#71717a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {RES_LABEL[t.resourceType]}
              </span>
              <span style={{ fontFamily: mono, color: '#d97706' }}>{t.retryCount}/6</span>
              <span style={{ fontFamily: mono, color: '#dc2626' }}>{fmt(t.nextRetryAt).split(' ')[1]}</span>
            </div>
          ))}
        </Surface>
      </div>

      {/* 主表 */}
      <Surface padding={0}>
        <Table
          dataSource={filtered} rowKey="id" size="middle"
          pagination={{ pageSize: 20 }} scroll={{ x: 'max-content' }}
          onRow={(r) => ({
            onClick: () => navigate(`/admin/his-integration/${r.id}`),
            style: { cursor: 'pointer' },
          })}
          columns={[
            { title: 'request_id', dataIndex: 'id', width: 130,
              render: (v: string) => <span style={{ fontFamily: mono, fontSize: 11, color: '#2563eb' }}>{v}</span> },
            { title: '时间', dataIndex: 'ts', width: 140,
              render: (v: string) => <span style={{ fontFamily: mono, fontSize: 11, color: '#64748b' }}>{fmt(v)}</span> },
            { title: '资源类型', dataIndex: 'resourceType', width: 100,
              render: (v: ConnectorPushLog['resourceType']) => <StatusPill tone="info">{RES_LABEL[v]}</StatusPill> },
            { title: '资源 ID', dataIndex: 'resourceId', width: 160,
              render: (v: string, l: ConnectorPushLog) => (
                <span style={{ fontFamily: mono, fontSize: 11, color: '#2563eb', cursor: 'pointer' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (l.resourceType === 'billing_charge') navigate(`/admin/billing-charges/${v}`);
                    else if (l.resourceType === 'adr_notification') navigate(`/admin/adr-submissions/${v}`);
                  }}>{v}</span>
              ) },
            { title: 'Method', dataIndex: 'method', width: 70, render: (v) => <MethodPill method={v} /> },
            { title: 'Endpoint', dataIndex: 'targetEndpoint', ellipsis: true, width: 280,
              render: (v: string) => (
                <Tooltip title={v}>
                  <span style={{ fontFamily: mono, fontSize: 11, color: '#71717a' }}>{v}</span>
                </Tooltip>
              ) },
            { title: '状态', dataIndex: 'status', width: 90,
              render: (s: HisPushStatus) => <HisBadge status={s} /> },
            { title: '重试', dataIndex: 'retryCount', width: 60, align: 'right' as const,
              render: (v: number) => (
                <span style={{ fontFamily: mono, fontSize: 11, color: v >= 6 ? '#dc2626' : v >= 3 ? '#d97706' : v > 0 ? '#7c3aed' : '#71717a' }}>{v}</span>
              ) },
            { title: '下次重试', dataIndex: 'nextRetryAt', width: 140,
              render: (v?: string) => <span style={{ fontFamily: mono, fontSize: 11, color: v ? '#dc2626' : '#cbd5e1' }}>{fmt(v)}</span> },
            { title: '延迟', dataIndex: 'durationMs', width: 80, align: 'right' as const,
              render: (v?: number) => v === undefined ? <span style={{ color: '#cbd5e1' }}>—</span> : (
                <span style={{ fontFamily: mono, fontSize: 11, color: v > 1000 ? '#dc2626' : v > 500 ? '#d97706' : '#16a34a' }}>
                  {v}ms
                </span>
              ) },
            { title: '操作', width: 200, fixed: 'right' as const,
              render: (_, l: ConnectorPushLog) => (
                <Space size={2} onClick={(e) => e.stopPropagation()}>
                  <Tooltip title="详情">
                    <Button size="small" type="text" icon={<FileSearchOutlined />}
                      onClick={() => navigate(`/admin/his-integration/${l.id}`)} />
                  </Tooltip>
                  <Tooltip title="复制 payload">
                    <Button size="small" type="text" icon={<CopyOutlined />}
                      onClick={() => message.success('payload 已复制')} />
                  </Tooltip>
                  {(l.status === 'failed' || l.status === 'dead') && (
                    <>
                      <Tooltip title="重试">
                        <Button size="small" type="text"
                          icon={<ReloadOutlined style={{ color: '#dc2626' }} />}
                          onClick={() => message.success(`已重试 · ${l.id}`)} />
                      </Tooltip>
                      {l.status === 'failed' && (
                        <Tooltip title="标记死信">
                          <Button size="small" type="text" icon={<WarningOutlined />}
                            onClick={() => message.info(`已转死信队列 · ${l.id}`)} />
                        </Tooltip>
                      )}
                    </>
                  )}
                </Space>
              ) },
          ]}
        />
      </Surface>
    </div>
  );
}

// ─── 小组件 ─────────────────────────────────────────
function KpiCard({ label, value, sub, color, spark, sparkColor, pulse }: {
  label: string; value: string; sub: string; color: string;
  spark?: number[]; sparkColor?: string; pulse?: boolean;
}) {
  return (
    <div style={{
      padding: '12px 14px', background: '#ffffff',
      border: '1px solid rgba(9,9,11,0.08)', borderLeft: `3px solid ${color}`,
      borderRadius: 6, position: 'relative',
    }}>
      {pulse && (
        <span style={{
          position: 'absolute', top: 10, right: 10, width: 8, height: 8, borderRadius: 8,
          background: color, animation: 'his-pulse 1.4s ease-in-out infinite', boxShadow: `0 0 0 4px ${color}22`,
        }} />
      )}
      <style>{`@keyframes his-pulse { 0%,100% { transform: scale(1); } 50% { transform: scale(1.3); } }`}</style>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 6 }}>
        <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.06em', color: '#71717a', textTransform: 'uppercase' }}>{label}</div>
        {spark && <Sparkline values={spark} color={sparkColor ?? color} />}
      </div>
      <div style={{ fontSize: 20, fontWeight: 700, color, letterSpacing: '-0.02em', fontFamily: mono }}>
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

// 简易折线图
function TrendChart({ data }: { data: { dates: string[]; ok: number[]; failed: number[]; dead: number[] } }) {
  const w = 520; const h = 150; const pad = 22;
  const maxV = Math.max(...data.ok, ...data.failed, ...data.dead, 10) * 1.1;
  const stepX = (w - pad * 2) / (data.dates.length - 1);
  const toPath = (vals: number[]) => vals.map((v, i) => `${i === 0 ? 'M' : 'L'} ${pad + i * stepX} ${h - pad - (v / maxV) * (h - pad * 2)}`).join(' ');

  return (
    <div>
      <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: h }}>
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

function ResourceDist({ data }: { data: { type: string; count: number; color: string }[] }) {
  const total = data.reduce((s, d) => s + d.count, 0);
  const cx = 80, cy = 80, rOuter = 80, rInner = 50;
  let acc = 0;
  const arcs = data.map((d) => {
    const start = (acc / total) * Math.PI * 2 - Math.PI / 2;
    acc += d.count;
    const end = (acc / total) * Math.PI * 2 - Math.PI / 2;
    const large = end - start > Math.PI ? 1 : 0;
    const x1o = cx + rOuter * Math.cos(start), y1o = cy + rOuter * Math.sin(start);
    const x2o = cx + rOuter * Math.cos(end),   y2o = cy + rOuter * Math.sin(end);
    const x1i = cx + rInner * Math.cos(end),   y1i = cy + rInner * Math.sin(end);
    const x2i = cx + rInner * Math.cos(start), y2i = cy + rInner * Math.sin(start);
    return {
      d: `M ${x1o.toFixed(1)} ${y1o.toFixed(1)} A ${rOuter} ${rOuter} 0 ${large} 1 ${x2o.toFixed(1)} ${y2o.toFixed(1)} L ${x1i.toFixed(1)} ${y1i.toFixed(1)} A ${rInner} ${rInner} 0 ${large} 0 ${x2i.toFixed(1)} ${y2i.toFixed(1)} Z`,
      color: d.color, type: d.type,
    };
  });
  return (
    <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
      <svg viewBox="0 0 160 160" width={120} height={120} style={{ flexShrink: 0 }}>
        {arcs.map((a, i) => <path key={i} d={a.d} fill={a.color} opacity={0.9} stroke="#ffffff" strokeWidth={1.5} />)}
        <text x={cx} y={cy - 4} fontSize={20} fontFamily={mono} fontWeight={700} fill="#09090b" textAnchor="middle">
          {total}
        </text>
        <text x={cx} y={cy + 14} fontSize={9} fill="#71717a" textAnchor="middle" letterSpacing="0.08em">本周 PUSH</text>
      </svg>
      <div style={{ flex: 1, minWidth: 0 }}>
        {data.map((d) => {
          const pct = total > 0 ? (d.count / total) * 100 : 0;
          return (
            <div key={d.type} style={{
              display: 'grid', gridTemplateColumns: '10px 1fr 32px 36px',
              gap: 6, alignItems: 'center', fontSize: 11,
              padding: '3px 0', borderBottom: '1px dashed rgba(9,9,11,0.04)',
            }}>
              <span style={{ width: 8, height: 8, background: d.color, borderRadius: 2 }} />
              <span style={{ color: '#3f3f46', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.type}</span>
              <span style={{ fontFamily: mono, color: '#09090b', fontWeight: 600, textAlign: 'right' }}>{d.count}</span>
              <span style={{ fontFamily: mono, color: '#71717a', textAlign: 'right' }}>{pct.toFixed(0)}%</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function StatusMatrix({ stats }: { stats: { acked: number; sent: number; pending: number; failed: number; dead: number } }) {
  const items = [
    { label: 'PENDING', v: stats.pending, c: '#71717a' },
    { label: 'SENDING', v: stats.sent,    c: '#2563eb' },
    { label: 'ACKED',   v: stats.acked,   c: '#16a34a' },
    { label: 'FAILED',  v: stats.failed,  c: '#d97706' },
    { label: 'DEAD',    v: stats.dead,    c: '#dc2626' },
  ];
  const total = items.reduce((s, it) => s + it.v, 0) || 1;
  const max = Math.max(...items.map((i) => i.v), 1);
  return (
    <div style={{
      display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 6,
    }}>
      {items.map((it) => {
        const pct = (it.v / total) * 100;
        return (
          <div key={it.label} style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center',
            padding: '6px 4px', borderRadius: 4,
            background: `${it.c}08`, border: `1px solid ${it.c}22`,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 2 }}>
              <span style={{ width: 6, height: 6, background: it.c, borderRadius: 3 }} />
              <span style={{ fontSize: 9, fontFamily: mono, color: it.c, fontWeight: 700, letterSpacing: '0.04em' }}>{it.label}</span>
            </div>
            <div style={{ fontSize: 18, fontFamily: mono, fontWeight: 700, color: it.c, lineHeight: 1.1 }}>{it.v}</div>
            <div style={{ fontSize: 9, color: '#94a3b8', fontFamily: mono, marginTop: 1 }}>{pct.toFixed(0)}%</div>
            <div style={{ width: '100%', height: 3, background: '#f1f5f9', borderRadius: 2, overflow: 'hidden', marginTop: 4 }}>
              <div style={{ width: `${(it.v / max) * 100}%`, height: '100%', background: it.c }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
