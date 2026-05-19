import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Table, Space, Button, Select, Input, DatePicker, message } from 'antd';
import { ExportOutlined, SearchOutlined, ReloadOutlined, FilterOutlined } from '@ant-design/icons';
import { agentExecutions } from '@/mock';
import { Surface, StatusPill } from '@/components/ui';
import type { AgentExecutionItem, AgentExecutionStatus, AgentExecutionTrigger } from '@/types';

const { RangePicker } = DatePicker;

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const statusConf: Record<AgentExecutionStatus, { tone: 'success' | 'info' | 'warning' | 'danger' | 'neutral'; label: string }> = {
  success: { tone: 'success', label: '成功' },
  partial: { tone: 'warning', label: '部分成功' },
  failed:  { tone: 'danger',  label: '失败' },
  timeout: { tone: 'danger',  label: '超时' },
  running: { tone: 'info',    label: '运行中' },
};

const triggerConf: Record<AgentExecutionTrigger, { tone: 'info' | 'accent' | 'warning' | 'neutral'; label: string }> = {
  manual: { tone: 'neutral', label: '人工' },
  event:  { tone: 'warning', label: '事件' },
  cron:   { tone: 'info',    label: '定时' },
  api:    { tone: 'accent',  label: 'API' },
  cohort: { tone: 'info',    label: '群组' },
};

const fmtDateTime = (s: string) => {
  const d = new Date(s);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${mm}-${dd} ${hh}:${mi}:${ss}`;
};

const fmtDuration = (ms: number) => {
  if (ms === 0) return '—';
  if (ms >= 1000) return `${(ms / 1000).toFixed(1)}s`;
  return `${ms}ms`;
};

type QuickRange = 'today' | '7d' | '30d' | 'all';

export default function AgentExecutions() {
  const navigate = useNavigate();
  const [quickRange, setQuickRange] = useState<QuickRange>('all');
  const [agentFilter, setAgentFilter] = useState<string>('all');
  const [patientFilter, setPatientFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [triggerFilter, setTriggerFilter] = useState<string>('all');
  const [keyword, setKeyword] = useState('');

  const data = useMemo(() => {
    const now = new Date('2026-05-20T23:59:59+08:00').getTime();
    const cutoff = quickRange === 'today' ? now - 18 * 3600 * 1000
                 : quickRange === '7d' ? now - 7 * 86400 * 1000
                 : quickRange === '30d' ? now - 30 * 86400 * 1000
                 : 0;
    return agentExecutions.filter((e) => {
      if (cutoff && new Date(e.startedAt).getTime() < cutoff) return false;
      if (agentFilter !== 'all' && e.agentName !== agentFilter) return false;
      if (statusFilter !== 'all' && e.status !== statusFilter) return false;
      if (triggerFilter !== 'all' && e.trigger !== triggerFilter) return false;
      if (patientFilter && !(e.patientName ?? '').includes(patientFilter)) return false;
      if (keyword) {
        const hay = `${e.id} ${e.agentName} ${e.patientName ?? ''} ${e.triggerDetail ?? ''} ${e.triggeredBy}`;
        if (!hay.toLowerCase().includes(keyword.toLowerCase())) return false;
      }
      return true;
    });
  }, [quickRange, agentFilter, statusFilter, triggerFilter, patientFilter, keyword]);

  // KPI
  const today = useMemo(() => {
    const now = new Date('2026-05-20T23:59:59+08:00').getTime();
    const cutoff = now - 86400 * 1000;
    return agentExecutions.filter((e) => new Date(e.startedAt).getTime() >= cutoff);
  }, []);
  const todayCount = today.length;
  const todaySuccess = today.filter((e) => e.status === 'success').length;
  const successRate = todayCount ? (todaySuccess / todayCount * 100).toFixed(1) + '%' : '—';
  const sorted = useMemo(() => [...agentExecutions].filter((e) => e.durationMs > 0).sort((a, b) => a.durationMs - b.durationMs), []);
  const p95 = sorted.length ? fmtDuration(sorted[Math.floor(sorted.length * 0.95)]?.durationMs ?? 0) : '—';
  const failedCount = agentExecutions.filter((e) => e.status === 'failed' || e.status === 'timeout').length;
  const tokenTotal = agentExecutions.reduce((acc, e) => acc + e.tokensIn + e.tokensOut, 0);

  const agentNames = useMemo(() => Array.from(new Set(agentExecutions.map((e) => e.agentName))), []);

  return (
    <div>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        marginBottom: 16, gap: 12, flexWrap: 'wrap',
      }}>
        <Space size={8} />
        <Space size={8}>
          <Button icon={<ExportOutlined />} onClick={() => message.success('导出 CSV（mock）')}>导出</Button>
          <Button icon={<ReloadOutlined />} onClick={() => message.success('已刷新')}>刷新</Button>
        </Space>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginBottom: 16 }}>
        <KpiCard label="今日执行" value={todayCount} sub="24h 滚动" color="#2563eb" />
        <KpiCard label="成功率" value={successRate} sub={`${todaySuccess}/${todayCount}`} color="#16a34a" />
        <KpiCard label="P95 耗时" value={p95} sub="全量分位" color="#0f172a" />
        <KpiCard label="失败数" value={failedCount} sub="failed + timeout" color="#dc2626" />
        <KpiCard label="Token 消耗" value={tokenTotal.toLocaleString('zh-CN')} sub="in + out" color="#d97706" />
      </div>

      <Surface padding={0}>
        {/* ─── Toolbar Row 1 ─── */}
        <div style={{ padding: '12px 16px', borderBottom: '1px solid rgba(15,23,42,0.06)', display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#a1a1aa', marginRight: 4 }}>
            <FilterOutlined style={{ marginRight: 4 }} />范围
          </span>
          <QuickRangeBtn label="今天" active={quickRange === 'today'} onClick={() => setQuickRange('today')} />
          <QuickRangeBtn label="最近 7 天" active={quickRange === '7d'} onClick={() => setQuickRange('7d')} />
          <QuickRangeBtn label="最近 30 天" active={quickRange === '30d'} onClick={() => setQuickRange('30d')} />
          <QuickRangeBtn label="全部" active={quickRange === 'all'} onClick={() => setQuickRange('all')} />
          <RangePicker
            size="small"
            showTime={{ format: 'HH:mm' }}
            placeholder={['自定义开始', '结束']}
            style={{ marginLeft: 8 }}
            onChange={() => setQuickRange('all')}
          />
          <span style={{ flex: 1 }} />
          <Input
            size="small"
            prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
            placeholder="搜索 exec-id / agent / patient"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            allowClear
            style={{ width: 260 }}
          />
        </div>

        {/* ─── Toolbar Row 2 ─── */}
        <div style={{ padding: '10px 16px', borderBottom: '1px solid rgba(15,23,42,0.06)', display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', background: '#fafafa' }}>
          <Select
            size="small" value={agentFilter} onChange={setAgentFilter}
            style={{ width: 180 }} showSearch
            options={[
              { value: 'all', label: '所有智能体' },
              ...agentNames.map((a) => ({ value: a, label: a })),
            ]}
          />
          <Select
            size="small" value={triggerFilter} onChange={setTriggerFilter}
            style={{ width: 130 }}
            options={[
              { value: 'all', label: '所有触发方式' },
              { value: 'manual', label: '人工' },
              { value: 'event', label: '事件' },
              { value: 'cron', label: '定时' },
              { value: 'api', label: 'API' },
              { value: 'cohort', label: '群组' },
            ]}
          />
          <Select
            size="small" value={statusFilter} onChange={setStatusFilter}
            style={{ width: 130 }}
            options={[
              { value: 'all', label: '所有状态' },
              { value: 'success', label: '成功' },
              { value: 'partial', label: '部分成功' },
              { value: 'failed', label: '失败' },
              { value: 'timeout', label: '超时' },
              { value: 'running', label: '运行中' },
            ]}
          />
          <Input
            size="small" placeholder="患者姓名"
            style={{ width: 140 }}
            value={patientFilter}
            onChange={(e) => setPatientFilter(e.target.value)}
            allowClear
          />
          <span style={{ fontSize: 11, color: '#71717a', marginLeft: 'auto', fontFamily: MONO }}>
            {data.length} / {agentExecutions.length} 条
          </span>
        </div>

        <Table
          size="small"
          dataSource={data}
          rowKey="id"
          pagination={{ pageSize: 20, size: 'small', showSizeChanger: false }}
          onRow={(record) => ({
            onClick: () => navigate(`/admin/agent-executions/${record.id}`),
            style: { cursor: 'pointer' },
          })}
          columns={[
            {
              title: '执行 ID', dataIndex: 'id', width: 130, fixed: 'left',
              render: (v) => <code style={{ fontFamily: MONO, fontSize: 11, color: '#2563eb' }}>{v}</code>,
            },
            {
              title: '智能体', width: 200,
              render: (_, e: AgentExecutionItem) => (
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <strong style={{ fontSize: 12 }}>{e.agentName}</strong>
                    <span style={{ fontFamily: MONO, fontSize: 10, color: '#94a3b8' }}>v{e.agentVersion}</span>
                  </div>
                  <div style={{ fontSize: 10, color: '#a1a1aa', marginTop: 1 }}>{e.stepCount} 步骤</div>
                </div>
              ),
            },
            {
              title: '触发', width: 150,
              render: (_, e: AgentExecutionItem) => (
                <div>
                  <StatusPill tone={triggerConf[e.trigger].tone}>{triggerConf[e.trigger].label}</StatusPill>
                  {e.triggerDetail && (
                    <div style={{ fontFamily: MONO, fontSize: 10, color: '#94a3b8', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 140 }}>
                      {e.triggerDetail}
                    </div>
                  )}
                </div>
              ),
            },
            {
              title: '触发人', dataIndex: 'triggeredBy', width: 110,
              render: (v) => /^\[/.test(v)
                ? <StatusPill tone="neutral">{v.replace(/[\[\]]/g, '')}</StatusPill>
                : <span style={{ fontSize: 12 }}>{v}</span>,
            },
            {
              title: '患者', dataIndex: 'patientName', width: 130,
              render: (_, e: AgentExecutionItem) => e.patientName
                ? <div>
                    <StatusPill tone="info">{e.patientName}</StatusPill>
                    {e.patientMrn && <div style={{ fontFamily: MONO, fontSize: 10, color: '#a1a1aa', marginTop: 2 }}>{e.patientMrn}</div>}
                  </div>
                : <span style={{ color: '#cbd5e1' }}>—</span>,
            },
            {
              title: '开始时间', dataIndex: 'startedAt', width: 140,
              render: (v) => <span style={{ fontFamily: MONO, fontSize: 11, color: '#475569' }}>{fmtDateTime(v)}</span>,
            },
            {
              title: '耗时', dataIndex: 'durationMs', width: 80, align: 'right',
              render: (v: number) => <span style={{ fontFamily: MONO, fontSize: 11, color: v > 10000 ? '#dc2626' : v > 5000 ? '#d97706' : '#0f172a' }}>{fmtDuration(v)}</span>,
            },
            {
              title: '状态', dataIndex: 'status', width: 100,
              render: (s: AgentExecutionStatus) => <StatusPill tone={statusConf[s].tone} dot>{statusConf[s].label}</StatusPill>,
            },
            {
              title: 'Token', width: 130,
              render: (_, e: AgentExecutionItem) => (
                <span style={{ fontFamily: MONO, fontSize: 11, color: '#64748b' }}>
                  <span style={{ color: '#0f172a', fontWeight: 500 }}>{e.tokensIn}</span>
                  <span style={{ color: '#cbd5e1', margin: '0 3px' }}>/</span>
                  <span style={{ color: '#0f172a', fontWeight: 500 }}>{e.tokensOut}</span>
                </span>
              ),
            },
            {
              title: '', width: 60, align: 'right',
              render: () => <span style={{ color: '#2563eb', fontSize: 12 }}>详情 →</span>,
            },
          ]}
          scroll={{ x: 1280 }}
        />
      </Surface>
    </div>
  );
}

function QuickRangeBtn({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      style={{
        border: active ? '1px solid #2563eb' : '1px solid rgba(15,23,42,0.08)',
        background: active ? '#eff6ff' : '#ffffff',
        color: active ? '#1e40af' : '#3f3f46',
        padding: '3px 10px', borderRadius: 4, cursor: 'pointer',
        fontWeight: 500, fontSize: 12, fontFamily: 'inherit',
        transition: 'all 100ms',
      }}>{label}</button>
  );
}

function KpiCard({ label, value, sub, color }: { label: string; value: number | string; sub?: string; color?: string }) {
  return (
    <Surface padding={14}>
      <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 10 }}>{label}</div>
      <div style={{
        fontFamily: MONO,
        fontSize: 24, fontWeight: 600, lineHeight: 1, letterSpacing: '-0.02em',
        color: color ?? '#0f172a',
        fontVariantNumeric: 'tabular-nums',
      }}>{value}</div>
      {sub && <div style={{ marginTop: 8, fontSize: 11, color: '#a1a1aa' }}>{sub}</div>}
    </Surface>
  );
}
