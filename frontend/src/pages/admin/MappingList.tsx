import { useState, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Table, Space, Button, Input } from 'antd';
import { PlusOutlined, EditOutlined, SearchOutlined, FileSearchOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { StatusPill, Surface } from '@/components/ui';
import { EmptyState, CardListSkeleton, TableSkeleton } from '@/components/EmptyState';
import { useApiQuery } from '@/hooks/useApi';
import { connectorApi, mappingApi } from '@/api/connector';
import type { MappingRuleItem, ConnectorItem } from '@/types';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const statusConf = {
  active:   { tone: 'success' as const, label: '已发布' },
  draft:    { tone: 'warning' as const, label: '草稿' },
  archived: { tone: 'neutral' as const, label: '归档' },
};

const fmtDateTime = (s?: string) => s ? new Date(s).toLocaleString('zh-CN', {
  month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
}) : '—';

export default function MappingList() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [searchParams] = useSearchParams();
  const connectorIdFilter = searchParams.get('connectorId');

  const { data: mappingPage, isLoading } = useApiQuery(['connector', 'mappings'], () => mappingApi.list({ page: 1, size: 200 }));
  const { data: connectorPage } = useApiQuery(['connector', 'connectors'], () => connectorApi.list({ page: 1, size: 200 }));
  const mappingRules: MappingRuleItem[] = mappingPage?.items ?? [];
  const connectorsFull: ConnectorItem[] = connectorPage?.items ?? [];
  const hasActiveFilter = !!search || !!connectorIdFilter;
  const clearFilters = () => { setSearch(''); };

  const filtered = useMemo(() => mappingRules.filter((m) => {
    if (connectorIdFilter && String(m.connectorId) !== connectorIdFilter) return false;
    if (search && !(`${m.code}${m.connectorName}${m.resourceType}${m.resourceLabel}`.toLowerCase().includes(search.toLowerCase()))) return false;
    return true;
  }), [search, connectorIdFilter, mappingRules]);

  // 按 connector 分组
  const grouped = useMemo(() => {
    const map = new Map<number, { connector: ConnectorItem; items: MappingRuleItem[] }>();
    filtered.forEach((m) => {
      const conn = connectorsFull.find((c) => c.id === m.connectorId);
      if (!conn) return;
      if (!map.has(conn.id)) map.set(conn.id, { connector: conn, items: [] });
      map.get(conn.id)!.items.push(m);
    });
    return Array.from(map.values());
  }, [filtered, connectorsFull]);

  const stats = useMemo(() => ({
    total: mappingRules.length,
    active: mappingRules.filter((m) => m.status === 'active').length,
    draft: mappingRules.filter((m) => m.status === 'draft').length,
    avgCov: mappingRules.reduce((s, m) => s + m.coverage, 0) / Math.max(1, mappingRules.length),
    llmFields: mappingRules.reduce((s, m) => s + m.llmFieldCount, 0),
  }), [mappingRules]);

  return (
    <div>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        marginBottom: 16, gap: 12, flexWrap: 'wrap',
      }}>
        <Space size={8} wrap>
          <Input
            size="small" placeholder="搜索 code / resource / connector"
            prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
            style={{ width: 320 }} value={search} onChange={(e) => setSearch(e.target.value)}
            allowClear
          />
          {connectorIdFilter && (
            <StatusPill tone="info">
              筛选: connectorId={connectorIdFilter}
            </StatusPill>
          )}
          <span style={{ fontSize: 11, color: '#94a3b8', fontFamily: MONO }}>
            {filtered.length} / {stats.total}
          </span>
        </Space>
        <Space size={8}>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/admin/mappings/new')}>新建 Mapping</Button>
        </Space>
      </div>

      {grouped.map((g) => (
        <Surface key={g.connector.id} padding={0} style={{ marginBottom: 12 }}>
          <div style={{
            padding: '10px 16px', borderBottom: '1px solid rgba(9,9,11,0.06)',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            background: '#fafaf9',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ width: 4, height: 14, background: '#2563eb', borderRadius: 2 }} />
              <strong style={{ fontSize: 13, color: '#0f172a' }}>{g.connector.name}</strong>
              <code style={{ fontFamily: MONO, fontSize: 11, color: '#94a3b8' }}>{g.connector.code}</code>
              <StatusPill tone={g.connector.status === 'active' ? 'success' : g.connector.status === 'paused' ? 'warning' : 'danger'} dot>
                {g.connector.status === 'active' ? '运行中' : g.connector.status === 'paused' ? '已暂停' : '错误'}
              </StatusPill>
              <span style={{ fontSize: 11, color: '#94a3b8' }}>{g.items.length} 个 Mapping</span>
            </div>
            <Button size="small" type="link"
              onClick={() => navigate(`/admin/connectors/${g.connector.id}`)}>查看 Connector →</Button>
          </div>

          <Table loading={isLoading}
            dataSource={g.items}
            rowKey="id"
            size="middle"
            pagination={false}
            scroll={{ x: 'max-content' }}
            onRow={(r) => ({ onClick: () => navigate(`/admin/mappings/${r.id}`), style: { cursor: 'pointer' } })}
            columns={[
              {
                title: '编码', dataIndex: 'code', width: 220,
                render: (v, m) => (
                  <Space size={6}>
                    <FileSearchOutlined style={{ color: '#2563eb' }} />
                    <code style={{ fontFamily: MONO, fontSize: 12, color: '#0f172a', fontWeight: 500 }}>{v}</code>
                    <span style={{ fontFamily: MONO, fontSize: 11, color: '#94a3b8' }}>v{m.version}</span>
                  </Space>
                ),
              },
              {
                title: '目标资源', dataIndex: 'resourceLabel', width: 140,
                render: (v, m) => (
                  <Space size={6}>
                    <StatusPill tone="accent">{v}</StatusPill>
                    <code style={{ fontFamily: MONO, fontSize: 10, color: '#94a3b8' }}>{m.resourceType}</code>
                  </Space>
                ),
              },
              {
                title: '状态', dataIndex: 'status', width: 90,
                render: (s: 'active' | 'draft' | 'archived') => <StatusPill tone={statusConf[s]?.tone} dot>{statusConf[s]?.label ?? '—'}</StatusPill>,
              },
              {
                title: '字段构成', width: 220,
                render: (_, m) => (
                  <Space size={4}>
                    <FieldChip label="直" v={m.directFieldCount} color="#2563eb" />
                    <FieldChip label="字" v={m.dictFieldCount} color="#0891b2" />
                    <FieldChip label="表" v={m.exprFieldCount} color="#7c3aed" />
                    <FieldChip label="LLM" v={m.llmFieldCount} color="#dc2626" />
                  </Space>
                ),
              },
              {
                title: '字段命中率', dataIndex: 'coverage', width: 200,
                render: (v) => (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ flex: 1, height: 4, background: '#f1f5f9', borderRadius: 2, overflow: 'hidden' }}>
                      <div style={{
                        width: `${v * 100}%`, height: '100%',
                        background: v > 0.9 ? '#2563eb' : v > 0.7 ? '#d97706' : '#dc2626',
                      }} />
                    </div>
                    <span style={{ fontFamily: MONO, fontSize: 11, fontWeight: 600, minWidth: 36, textAlign: 'right' }}>
                      {(v * 100).toFixed(0)}%
                    </span>
                  </div>
                ),
              },
              {
                title: '测试通过', dataIndex: 'testPassRate', width: 90,
                render: (v) => v != null ? <span style={{ fontFamily: MONO, color: v > 0.95 ? '#16a34a' : v > 0.85 ? '#d97706' : '#dc2626' }}>{(v * 100).toFixed(0)}%</span> : <span style={{ color: '#cbd5e1' }}>—</span>,
              },
              {
                title: '今日运行', dataIndex: 'todayRunCount', width: 100, align: 'right' as const,
                render: (v) => <span style={{ fontFamily: MONO, fontSize: 11 }}>{(v ?? 0).toLocaleString('zh-CN')}</span>,
              },
              {
                title: '负责人', dataIndex: 'ownerName', width: 80,
              },
              {
                title: '更新', dataIndex: 'lastModifiedAt', width: 120,
                render: (v) => <span style={{ fontFamily: MONO, fontSize: 11, color: '#94a3b8' }}>{fmtDateTime(v)}</span>,
              },
              {
                title: '', width: 130, align: 'right' as const,
                render: (_, m: MappingRuleItem) => (
                  <Space size={2} onClick={(e) => e.stopPropagation()}>
                    <Button size="small" type="text" icon={<EditOutlined />} onClick={() => navigate(`/admin/mappings/${m.id}/edit`)} />
                    <Button size="small" type="text" icon={<ThunderboltOutlined />} title="测试运行" />
                  </Space>
                ),
              },
            ]}
          />
        </Surface>
      ))}

      {grouped.length === 0 && (
        <Surface padding={0}>
          <EmptyState
            icon={hasActiveFilter ? 'filter' : 'connector'}
            title={hasActiveFilter ? '没有匹配的 Mapping' : 'Mapping 引擎就绪'}
            action={hasActiveFilter ? { label: '清空搜索', onClick: clearFilters, type: 'default' } : { label: '新建 Mapping', onClick: () => navigate('/admin/mappings/new'), type: 'primary' }}
          />
        </Surface>
      )}
    </div>
  );
}

function FieldChip({ label, v, color }: { label: string; v: number; color: string }) {
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 3,
      padding: '1px 6px', borderRadius: 3,
      background: `${color}11`, border: `1px solid ${color}22`,
      fontSize: 10, color, fontFamily: MONO, fontWeight: 600,
    }}>
      {label} {v}
    </span>
  );
}
