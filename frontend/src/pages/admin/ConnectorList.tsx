import { Space, Button, Table, Input, Tooltip } from 'antd';
import {
  PlusOutlined, SettingOutlined, FileSearchOutlined,
  PauseOutlined, ReloadOutlined, DatabaseOutlined, GlobalOutlined,
  ApiOutlined, FileOutlined, WarningOutlined, SearchOutlined,
} from '@ant-design/icons';
import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { StatusPill, Surface, ViewToggle } from '@/components/ui';
import { TableEmpty, EmptyState, CardListSkeleton, TableSkeleton } from '@/components/EmptyState';
import { useApiQuery } from '@/hooks/useApi';
import { connectorApi, preflightApi, type PreflightIssue } from '@/api/connector';
import { useViewMode } from '@/hooks/useViewMode';
import type { ConnectorItem } from '@/types';

const statusConf = {
  active: { tone: 'success' as const, label: '运行中' },
  paused: { tone: 'warning' as const, label: '已暂停' },
  error:  { tone: 'danger'  as const, label: '错误' },
};

const sourceTypeIcons: Record<ConnectorItem['sourceType'], { icon: React.ReactNode; label: string; short: string }> = {
  db_pull:           { icon: <DatabaseOutlined />, label: 'DB Pull',           short: 'DB' },
  rest_api_pull:     { icon: <ApiOutlined />,      label: 'REST API Pull',     short: 'REST' },
  hl7_mllp:          { icon: <ApiOutlined />,      label: 'HL7 v2 MLLP',       short: 'HL7' },
  fhir_subscription: { icon: <ApiOutlined />,      label: 'FHIR Subscription', short: 'FHIR' },
  webhook:           { icon: <GlobalOutlined />,   label: 'REST Webhook',      short: 'WHK' },
  file_watch:        { icon: <FileOutlined />,     label: 'File Watch',        short: 'FILE' },
};

const fmtDateTime = (s?: string) => s ? new Date(s).toLocaleString('zh-CN', {
  month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
}) : '—';

export default function ConnectorList() {
  const navigate = useNavigate();
  const [view, setView] = useViewMode('connectors', 'cards');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'paused' | 'error'>('all');

  const { data: connectorPage, isLoading } = useApiQuery(['connector', 'connectors'], () => connectorApi.list({ page: 1, size: 200 }));
  const { data: preflightIssues } = useApiQuery(['connector', 'preflight'], () => preflightApi.issues());
  const connectorsFull: ConnectorItem[] = connectorPage?.items ?? [];
  const hasActiveFilter = filter !== 'all' || !!search;
  const clearFilters = () => { setFilter('all'); setSearch(''); };

  const filtered = useMemo(() => connectorsFull.filter((c) => {
    if (filter !== 'all' && c.status !== filter) return false;
    if (search && !(`${c.name}${c.code}${c.endpoint}${c.vendor ?? ''}`.toLowerCase().includes(search.toLowerCase()))) return false;
    return true;
  }), [search, filter, connectorsFull]);

  const stats = useMemo(() => ({
    total: connectorsFull.length,
    active: connectorsFull.filter((c) => c.status === 'active').length,
    paused: connectorsFull.filter((c) => c.status === 'paused').length,
    error: connectorsFull.filter((c) => c.status === 'error').length,
    todayEvents: connectorsFull.reduce((s, c) => s + c.todayEvents, 0),
  }), [connectorsFull]);

  return (
    <div>
      <PreflightBanner issues={preflightIssues ?? []} />
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        marginBottom: 16, gap: 12, flexWrap: 'wrap',
      }}>
        <Space size={8} wrap>
          <Input
            size="small" placeholder="搜索 name / code / endpoint / vendor"
            prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
            style={{ width: 320 }} value={search} onChange={(e) => setSearch(e.target.value)}
            allowClear
          />
          <Space.Compact size="small">
            {(['all', 'active', 'paused', 'error'] as const).map((k) => (
              <Button
                key={k}
                type={filter === k ? 'primary' : 'default'}
                onClick={() => setFilter(k)}
              >{k === 'all' ? '全部' : statusConf[k]?.label ?? '—'}</Button>
            ))}
          </Space.Compact>
          <span style={{ fontSize: 11, color: '#94a3b8', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>
            {filtered.length} / {stats.total}
          </span>
        </Space>
        <Space size={8}>
          <ViewToggle value={view} onChange={setView} />
          <Button type="primary" icon={<PlusOutlined />}
            onClick={() => navigate('/admin/connectors/new')}>新建 Connector</Button>
        </Space>
      </div>

      {view === 'list' && (
        <Surface padding={0}>
          <Table loading={isLoading}
            dataSource={filtered} rowKey="id" size="middle"
            pagination={false}
            scroll={{ x: 'max-content' }}
            locale={{ emptyText: <TableEmpty
              icon={hasActiveFilter ? 'filter' : 'connector'}
              title={hasActiveFilter ? '没有匹配的 Connector' : '数据接入服务就绪'}
              action={hasActiveFilter ? { label: '清空筛选', onClick: clearFilters, type: 'default' } : { label: '新建 Connector', onClick: () => navigate('/admin/connectors/new'), type: 'primary' }}
            /> }}
            onRow={(r) => ({ onClick: () => navigate(`/admin/connectors/${r.id}`), style: { cursor: 'pointer' } })}
            columns={[
              {
                title: '名称', render: (_, c: ConnectorItem) => (
                  <Space>
                    <span style={{
                      width: 26, height: 26, borderRadius: 5,
                      background: '#eff6ff', color: '#2563eb',
                      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 13,
                    }}>{sourceTypeIcons[c.sourceType].icon}</span>
                    <div style={{ lineHeight: 1.25 }}>
                      <div style={{ fontWeight: 600, color: '#0f172a' }}>{c.name}</div>
                      <code style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 10, color: '#94a3b8' }}>{c.code}</code>
                    </div>
                  </Space>
                ),
              },
              {
                title: '类型', dataIndex: 'sourceType', width: 120,
                render: (v) => <StatusPill tone="accent">{sourceTypeIcons[v as keyof typeof sourceTypeIcons].short}</StatusPill>,
              },
              {
                title: '厂商', dataIndex: 'vendor', width: 160,
                render: (v) => v ? <span style={{ fontSize: 12, color: '#475569' }}>{v}</span> : <span style={{ color: '#cbd5e1' }}>—</span>,
              },
              {
                title: 'Endpoint', dataIndex: 'endpoint', ellipsis: true,
                render: (v) => <code style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 11, color: '#71717a' }}>{v}</code>,
              },
              {
                title: '最后同步', dataIndex: 'lastSyncAt', width: 130,
                render: (v, c: ConnectorItem) => <span style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 11, color: c.status === 'error' ? '#dc2626' : '#71717a' }}>{fmtDateTime(v)}</span>,
              },
              {
                title: '今日', dataIndex: 'todayEvents', width: 90, align: 'right' as const,
                render: (v) => <span style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontWeight: 500 }}>{v.toLocaleString('zh-CN')}</span>,
              },
              {
                title: '成功率', dataIndex: 'successRate', width: 80, align: 'right' as const,
                render: (v) => <span style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', color: v > 0.95 ? '#16a34a' : v > 0 ? '#d97706' : '#dc2626' }}>{(v * 100).toFixed(1)}%</span>,
              },
              {
                title: '状态', dataIndex: 'status', width: 90,
                render: (s: 'active' | 'paused' | 'error') => <StatusPill tone={statusConf[s]?.tone} dot>{statusConf[s]?.label ?? '—'}</StatusPill>,
              },
              {
                title: '', width: 140, align: 'right' as const,
                render: (_, c: ConnectorItem) => (
                  <Space size={2} onClick={(e) => e.stopPropagation()}>
                    <Tooltip title="编辑">
                      <Button type="text" size="small" icon={<SettingOutlined />}
                        onClick={() => navigate(`/admin/connectors/${c.id}/edit`)} />
                    </Tooltip>
                    <Tooltip title="查看 Mapping">
                      <Button type="text" size="small" icon={<FileSearchOutlined />}
                        onClick={() => navigate(`/admin/mappings?connectorId=${c.id}`)} />
                    </Tooltip>
                    <Tooltip title={c.status === 'active' ? '暂停' : '启动/重连'}>
                      <Button type="text" size="small" icon={c.status === 'active' ? <PauseOutlined /> : <ReloadOutlined />} />
                    </Tooltip>
                  </Space>
                ),
              },
            ]}
          />
        </Surface>
      )}

      {view === 'cards' && (
        filtered.length === 0
          ? (
            <Surface padding={0}>
              <EmptyState
                icon={hasActiveFilter ? 'filter' : 'connector'}
                title={hasActiveFilter ? '没有匹配的 Connector' : '数据接入服务就绪'}
                action={hasActiveFilter ? { label: '清空筛选', onClick: clearFilters, type: 'default' } : { label: '新建 Connector', onClick: () => navigate('/admin/connectors/new'), type: 'primary' }}
              />
            </Surface>
          )
          : (
            <div style={{ display: 'grid', gap: 10 }}>
              {filtered.map((c) => <ConnectorCard key={c.id} c={c} />)}
            </div>
          )
      )}
    </div>
  );
}

function ConnectorCard({ c }: { c: ConnectorItem }) {
  const navigate = useNavigate();
  return (
    <Surface hoverable onClick={() => navigate(`/admin/connectors/${c.id}`)}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 16, alignItems: 'flex-start' }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
            <div style={{
              width: 34, height: 34, borderRadius: 7,
              background: '#eff6ff', color: '#2563eb',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16,
            }}>{sourceTypeIcons[c.sourceType].icon}</div>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'baseline', flexWrap: 'wrap' }}>
                <h3 style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#0f172a' }}>{c.name}</h3>
                <code style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 11, color: '#64748b' }}>{c.code}</code>
                <StatusPill tone={statusConf[c.status]?.tone} dot>{statusConf[c.status]?.label ?? '—'}</StatusPill>
                <StatusPill tone="accent">{sourceTypeIcons[c.sourceType].label}</StatusPill>
              </div>
              <div style={{ marginTop: 3, fontSize: 11, color: '#94a3b8' }}>
                {c.vendor ?? '—'}{c.vendorVersion ? ` · ${c.vendorVersion}` : ''} · {c.ownerName ?? '—'}
              </div>
            </div>
          </div>

          <div style={{
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 11, color: '#475569',
            background: '#fafaf9', padding: '4px 8px', borderRadius: 4, display: 'inline-block',
            border: '1px solid #f1f5f9', marginBottom: 10,
          }}>{c.endpoint}</div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 20 }}>
            <KpiSmall label="最后同步" value={c.lastSyncAt ? fmtDateTime(c.lastSyncAt) : '未拉取过'}
              color={c.status === 'error' ? '#dc2626' : '#0f172a'} />
            <KpiSmall label="今日事件" value={c.todayEvents.toLocaleString('zh-CN')} color="#0f172a" />
            <KpiSmall label="成功率" value={`${(c.successRate * 100).toFixed(1)}%`}
              color={c.successRate > 0.95 ? '#16a34a' : c.successRate > 0 ? '#d97706' : '#dc2626'} />
            <KpiSmall label="资源类型" value={`${(c.resourceTypes ?? []).length} 类`} color="#0f172a"
              detail={(c.resourceTypes ?? []).join(' · ')} />
          </div>

          {c.errorMessage && (
            <div style={{
              marginTop: 10, padding: '7px 10px', background: '#fef2f2',
              borderLeft: '3px solid #dc2626', borderRadius: '0 4px 4px 0',
              fontSize: 11, color: '#7f1d1d', display: 'flex', gap: 6, alignItems: 'center',
            }}>
              <WarningOutlined style={{ fontSize: 12 }} />
              <span>{c.errorMessage}</span>
            </div>
          )}
        </div>

        <Space direction="vertical" align="end" size={4} onClick={(e) => e.stopPropagation()}>
          <Space size={4}>
            <Button size="small" icon={<SettingOutlined />}
              onClick={() => navigate(`/admin/connectors/${c.id}/edit`)}>编辑</Button>
            <Button size="small" icon={<FileSearchOutlined />}>Mapping</Button>
          </Space>
          <Space size={4}>
            <Button size="small" type="text">日志</Button>
            <Button size="small" icon={c.status === 'active' ? <PauseOutlined /> : <ReloadOutlined />}>
              {c.status === 'active' ? '暂停' : c.status === 'error' ? '重连' : '启动'}
            </Button>
          </Space>
        </Space>
      </div>
    </Surface>
  );
}

function KpiSmall({ label, value, color, detail }: { label: string; value: string; color: string; detail?: string }) {
  return (
    <div>
      <div style={{ fontSize: 10, color: '#94a3b8', letterSpacing: '0.06em', textTransform: 'uppercase' }}>{label}</div>
      <div style={{
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontSize: 13, fontWeight: 600, color, marginTop: 2, fontVariantNumeric: 'tabular-nums',
      }}>{value}</div>
      {detail && <div style={{ marginTop: 2, fontSize: 10, color: '#cbd5e1', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{detail}</div>}
    </div>
  );
}


function PreflightBanner({ issues }: { issues: PreflightIssue[] }) {
  if (!issues || issues.length === 0) return null;
  const critical = issues.filter((i) => i.level === 'critical');
  const warnings = issues.filter((i) => i.level === 'warning');
  const infos    = issues.filter((i) => i.level === 'info');
  if (critical.length === 0 && warnings.length === 0 && infos.length === 0) return null;

  const tone = critical.length > 0 ? 'danger' : warnings.length > 0 ? 'warning' : 'info';
  const bg = tone === 'danger' ? '#fef2f2' : tone === 'warning' ? '#fff7ed' : '#eff6ff';
  const fg = tone === 'danger' ? '#991b1b' : tone === 'warning' ? '#9a3412' : '#1e40af';
  const bd = tone === 'danger' ? '#fecaca' : tone === 'warning' ? '#fed7aa' : '#dbeafe';

  return (
    <div style={{
      marginBottom: 14, padding: '10px 14px',
      background: bg, border: `1px solid ${bd}`, borderRadius: 6,
      fontSize: 12, color: fg, lineHeight: 1.6,
    }}>
      <div style={{ fontWeight: 600, marginBottom: 4 }}>
        部署前置检查：发现 {critical.length} 项严重 · {warnings.length} 项警告 · {infos.length} 项提示
      </div>
      <ul style={{ margin: 0, paddingLeft: 18 }}>
        {[...critical, ...warnings, ...infos].map((i) => (
          <li key={i.code}>
            <code style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 11, marginRight: 6 }}>{i.code}</code>
            {i.message}
          </li>
        ))}
      </ul>
    </div>
  );
}
