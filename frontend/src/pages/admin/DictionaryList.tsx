import { useState, useMemo } from 'react';
import { Table, Space, Button, Tabs, Input, Drawer, Radio, message } from 'antd';
import {
  ThunderboltOutlined, ImportOutlined, PlusOutlined, SearchOutlined,
  CheckCircleOutlined, CloseCircleOutlined, EditOutlined,
} from '@ant-design/icons';
import { dictionaryEntriesFull, dictCandidates } from '@/mock';
import { StatusPill, Surface } from '@/components/ui';
import type { DictionaryEntry } from '@/types';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const dicts = [
  { code: 'drug',  name: '药品字典',       label: '院内 medCode ↔ 国家药品本位码 ↔ ATC' },
  { code: 'icd10', name: 'ICD-10 诊断',    label: '院内诊断 ↔ ICD-10 国家临床版 2.0' },
  { code: 'loinc', name: '检验项目 LOINC', label: '院内 LIS 码 ↔ LOINC 国际标准' },
];

const statusConf = {
  auto:            { tone: 'success' as const, label: '自动' },
  human_confirmed: { tone: 'info'    as const, label: '人工' },
  rejected:        { tone: 'danger'  as const, label: '拒绝' },
  unmatched:       { tone: 'warning' as const, label: '待匹配' },
};

export default function DictionaryList() {
  const [activeTab, setActiveTab] = useState<'drug' | 'icd10' | 'loinc'>('drug');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | DictionaryEntry['matchStatus']>('all');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerEntry, setDrawerEntry] = useState<DictionaryEntry | null>(null);

  const filteredByDict = useMemo(() => dictionaryEntriesFull.filter((e) => e.dictCode === activeTab), [activeTab]);

  const stats = useMemo(() => {
    const auto = filteredByDict.filter((e) => e.matchStatus === 'auto').length;
    const human = filteredByDict.filter((e) => e.matchStatus === 'human_confirmed').length;
    const pending = filteredByDict.filter((e) => e.matchStatus === 'unmatched').length;
    const rejected = filteredByDict.filter((e) => e.matchStatus === 'rejected').length;
    return { auto, human, pending, rejected, total: filteredByDict.length };
  }, [filteredByDict]);

  const filtered = useMemo(() => filteredByDict.filter((e) => {
    if (statusFilter !== 'all' && e.matchStatus !== statusFilter) return false;
    if (search && !(`${e.sourceCode}${e.sourceLabel}${e.standardCode ?? ''}${e.standardLabel ?? ''}`.toLowerCase().includes(search.toLowerCase()))) return false;
    return true;
  }), [filteredByDict, search, statusFilter]);

  const openDrawer = (e: DictionaryEntry) => {
    setDrawerEntry(e);
    setDrawerOpen(true);
  };

  return (
    <div>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        marginBottom: 16, gap: 12, flexWrap: 'wrap',
      }}>
        <Space size={8} />
        <Space size={8}>
          <Button icon={<ImportOutlined />}>Excel 导入</Button>
          <Button type="primary" icon={<ThunderboltOutlined />}
            onClick={() => message.success('已触发 LLM 自动匹配（mock）')}>批量自动匹配</Button>
        </Space>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginBottom: 16 }}>
        <Kpi label="条目总数" value={stats.total} accent="#0f172a" />
        <Kpi label="自动匹配" value={stats.auto} accent="#16a34a" sub="LLM 高置信度自动确认" />
        <Kpi label="人工确认" value={stats.human} accent="#2563eb" sub="药师/医生人工校验" />
        <Kpi label="待人工" value={stats.pending} accent="#d97706" sub="需要人工介入" />
        <Kpi label="已拒绝" value={stats.rejected} accent="#dc2626" />
      </div>

      <Surface padding={0}>
        <div style={{ padding: '8px 20px 0', borderBottom: '1px solid rgba(9,9,11,0.06)' }}>
          <Tabs
            activeKey={activeTab}
            onChange={(k) => setActiveTab(k as 'drug' | 'icd10' | 'loinc')}
            tabBarStyle={{ margin: 0 }}
            items={dicts.map((d) => ({
              key: d.code,
              label: (
                <Space size={6}>
                  <span style={{ fontWeight: 600 }}>{d.name}</span>
                  <span style={{ fontFamily: MONO, fontSize: 11, color: '#94a3b8' }}>
                    {dictionaryEntriesFull.filter((e) => e.dictCode === d.code).length}
                  </span>
                </Space>
              ),
            }))}
          />
        </div>

        <div style={{ padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 8, borderBottom: '1px solid rgba(9,9,11,0.04)', background: '#fafaf9' }}>
          <div style={{ fontSize: 11, color: '#475569' }}>
            <strong style={{ color: '#0f172a', fontFamily: MONO }}>{dicts.find((d) => d.code === activeTab)?.label}</strong>
          </div>
          <Input.Search
            size="small" placeholder="搜索源/标准编码 / 名称"
            style={{ width: 280, marginLeft: 'auto' }}
            value={search} onChange={(e) => setSearch(e.target.value)}
            allowClear prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
          />
          <Space.Compact size="small">
            <Button type={statusFilter === 'all' ? 'primary' : 'default'} onClick={() => setStatusFilter('all')}>全部</Button>
            <Button type={statusFilter === 'auto' ? 'primary' : 'default'} onClick={() => setStatusFilter('auto')}>自动</Button>
            <Button type={statusFilter === 'human_confirmed' ? 'primary' : 'default'} onClick={() => setStatusFilter('human_confirmed')}>人工</Button>
            <Button type={statusFilter === 'unmatched' ? 'primary' : 'default'} onClick={() => setStatusFilter('unmatched')}>待匹配</Button>
            <Button type={statusFilter === 'rejected' ? 'primary' : 'default'} onClick={() => setStatusFilter('rejected')}>已拒绝</Button>
          </Space.Compact>
          <Button size="small" icon={<PlusOutlined />}>新增</Button>
        </div>

        <Table
          size="middle"
          dataSource={filtered}
          rowKey="id"
          pagination={{ pageSize: 20, showSizeChanger: false }}
          scroll={{ x: 'max-content' }}
          onRow={(r) => ({ onClick: () => openDrawer(r), style: { cursor: 'pointer' } })}
          columns={[
            {
              title: '院内编码', dataIndex: 'sourceCode', width: 150,
              render: (v) => <code style={{ fontFamily: MONO, fontSize: 12, background: '#fef3c7', padding: '1px 6px', borderRadius: 3 }}>{v}</code>,
            },
            { title: '院内名称', dataIndex: 'sourceLabel', render: (v) => <span style={{ color: '#0f172a' }}>{v}</span> },
            {
              title: '', width: 30, align: 'center' as const,
              render: () => <span style={{ color: '#94a3b8' }}>→</span>,
            },
            {
              title: '标准编码', dataIndex: 'standardCode', width: 160,
              render: (v) => v
                ? <code style={{ fontFamily: MONO, fontSize: 12, color: '#0f172a', background: '#dcfce7', padding: '1px 6px', borderRadius: 3 }}>{v}</code>
                : <StatusPill tone="warning">未对齐</StatusPill>,
            },
            { title: '标准名称', dataIndex: 'standardLabel', render: (v) => v ?? <span style={{ color: '#cbd5e1' }}>—</span> },
            {
              title: '置信度', dataIndex: 'confidence', width: 110,
              render: (v) => v != null ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <div style={{ flex: 1, height: 3, background: '#f1f5f9', borderRadius: 1.5, overflow: 'hidden' }}>
                    <div style={{ width: `${v * 100}%`, height: '100%', background: v > 0.9 ? '#16a34a' : v > 0.7 ? '#d97706' : '#dc2626' }} />
                  </div>
                  <span style={{ fontFamily: MONO, fontSize: 11, minWidth: 32, textAlign: 'right' }}>{(v * 100).toFixed(0)}</span>
                </div>
              ) : <span style={{ color: '#cbd5e1' }}>—</span>,
            },
            {
              title: '状态', dataIndex: 'matchStatus', width: 100,
              render: (s: DictionaryEntry['matchStatus']) => <StatusPill tone={statusConf[s].tone} dot>{statusConf[s].label}</StatusPill>,
            },
            {
              title: '', width: 160, align: 'right' as const,
              render: (_, r: DictionaryEntry) => (
                <Space size={4} onClick={(e) => e.stopPropagation()}>
                  {r.matchStatus !== 'human_confirmed' && (
                    <Button size="small" type="link" icon={<CheckCircleOutlined />} onClick={() => message.success(`已人工确认 ${r.sourceCode}`)}>确认</Button>
                  )}
                  <Button size="small" type="link" icon={<EditOutlined />} onClick={() => openDrawer(r)}>改派</Button>
                  {r.matchStatus !== 'rejected' && (
                    <Button size="small" type="link" danger icon={<CloseCircleOutlined />} onClick={() => message.warning(`已标记为 unmatched ${r.sourceCode}`)}>拒绝</Button>
                  )}
                </Space>
              ),
            },
          ]}
        />
      </Surface>

      <DictDrawer open={drawerOpen} entry={drawerEntry} onClose={() => setDrawerOpen(false)} />
    </div>
  );
}

function DictDrawer({ open, entry, onClose }: { open: boolean; entry: DictionaryEntry | null; onClose: () => void }) {
  if (!entry) return <Drawer open={open} onClose={onClose} width={520} title="字典条目" />;
  const candidates = dictCandidates[entry.sourceCode] ?? [];
  const [selectedCand, setSelectedCand] = useState<string | null>(entry.standardCode ?? null);

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width={520}
      title={
        <Space>
          <span style={{ fontWeight: 600, fontSize: 14 }}>字典对齐</span>
          <StatusPill tone={statusConf[entry.matchStatus].tone} dot>{statusConf[entry.matchStatus].label}</StatusPill>
        </Space>
      }
      extra={
        <Space size={6}>
          <Button size="small" danger onClick={() => { message.warning('已标记为 unmatched'); onClose(); }}>标 unmatched</Button>
          <Button size="small" type="primary" onClick={() => { message.success(`已确认对齐到 ${selectedCand}`); onClose(); }}>
            确认对齐
          </Button>
        </Space>
      }
    >
      <Surface padding={14} style={{ marginBottom: 12 }}>
        <SectionHeader title="院内条目" />
        <div style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
          <code style={{ fontFamily: MONO, fontSize: 13, background: '#fef3c7', padding: '2px 8px', borderRadius: 3, color: '#92400e' }}>
            {entry.sourceCode}
          </code>
          <span style={{ fontSize: 13, color: '#0f172a', fontWeight: 500 }}>{entry.sourceLabel}</span>
        </div>
        <div style={{ fontSize: 11, color: '#94a3b8' }}>
          字典 {entry.dictCode.toUpperCase()} · 院内 id #{entry.id}
        </div>
      </Surface>

      <Surface padding={14} style={{ marginBottom: 12 }}>
        <SectionHeader title="候选推荐"
          subtitle={candidates.length > 0 ? `LLM + 向量检索 · ${candidates.length} 个候选` : '暂无 LLM 推荐候选'} />
        <Radio.Group value={selectedCand} onChange={(e) => setSelectedCand(e.target.value)} style={{ width: '100%' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {candidates.map((c) => {
              const isActive = selectedCand === c.code;
              return (
                <label key={c.code} style={{
                  padding: '10px 12px', borderRadius: 6, cursor: 'pointer',
                  border: isActive ? '1.5px solid #2563eb' : '1px solid rgba(9,9,11,0.08)',
                  background: isActive ? '#eff6ff' : '#fafaf9',
                  display: 'flex', alignItems: 'flex-start', gap: 10,
                }}>
                  <Radio value={c.code} style={{ marginRight: 0 }} />
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 4 }}>
                      <code style={{ fontFamily: MONO, fontSize: 13, background: '#dcfce7', padding: '1px 6px', borderRadius: 3, color: '#15803d' }}>
                        {c.code}
                      </code>
                      <span style={{ fontSize: 13, color: '#0f172a', fontWeight: 500 }}>{c.label}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11, color: '#71717a' }}>
                      <span>{c.meta ?? '—'}</span>
                      <span style={{ fontFamily: MONO, color: c.similarity > 0.9 ? '#16a34a' : c.similarity > 0.7 ? '#d97706' : '#dc2626', fontWeight: 600 }}>
                        相似度 {(c.similarity * 100).toFixed(0)}%
                      </span>
                    </div>
                  </div>
                </label>
              );
            })}
            {candidates.length === 0 && entry.standardCode && (
              <label style={{
                padding: '10px 12px', borderRadius: 6,
                border: '1.5px solid #2563eb', background: '#eff6ff',
              }}>
                <Radio value={entry.standardCode} defaultChecked>
                  <code style={{ fontFamily: MONO, fontSize: 13, background: '#dcfce7', padding: '1px 6px', borderRadius: 3, color: '#15803d', marginRight: 8 }}>
                    {entry.standardCode}
                  </code>
                  <span style={{ fontSize: 13, color: '#0f172a' }}>{entry.standardLabel}</span>
                </Radio>
              </label>
            )}
          </div>
        </Radio.Group>

        <Button
          type="dashed" block size="small" style={{ marginTop: 10 }}
          icon={<ThunderboltOutlined />}
          onClick={() => message.success('已重新生成候选（mock）')}
        >重新生成候选</Button>
      </Surface>

      <Surface padding={14}>
        <SectionHeader title="自定义对齐" subtitle="若候选都不合适，可手动输入标准编码" />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 8 }}>
          <Input placeholder="标准编码" style={{ fontFamily: MONO }} />
          <Input placeholder="标准名称（自动从字典 API 查询）" />
        </div>
      </Surface>
    </Drawer>
  );
}

function Kpi({ label, value, accent, sub }: { label: string; value: number | string; accent: string; sub?: string }) {
  return (
    <Surface padding={14}>
      <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 8 }}>{label}</div>
      <div style={{ fontFamily: MONO, fontSize: 24, fontWeight: 600, color: accent, lineHeight: 1, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums' }}>
        {typeof value === 'number' ? value.toLocaleString('zh-CN') : value}
      </div>
      {sub && <div style={{ marginTop: 6, fontSize: 11, color: '#94a3b8' }}>{sub}</div>}
    </Surface>
  );
}

function SectionHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <h3 style={{ margin: 0, fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>{title}</h3>
      {subtitle && <div style={{ marginTop: 2, color: '#3f3f46', fontSize: 12 }}>{subtitle}</div>}
    </div>
  );
}
