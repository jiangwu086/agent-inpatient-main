// Prompt 模板列表页 (/prompts)
import { Space, Button, Table, Select, Tooltip } from 'antd';
import {
  PlusOutlined, EditOutlined, CopyOutlined, FileTextOutlined, EyeOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useState, useMemo } from 'react';
import { StatusPill, Surface, ViewToggle } from '@/components/ui';
import { EmptyState, CardListSkeleton, TableSkeleton } from '@/components/EmptyState';
import { useViewMode } from '@/hooks/useViewMode';
import { useApiQuery } from '@/hooks/useApi';
import { promptApi } from '@/api/prompt';
import type { PromptTemplateItem, PromptVersion } from '@/types';

const fmtDate = (s: string) =>
  new Date(s).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });

const versionStatusTone = (s: PromptVersion['status']) => {
  if (s === 'active') return 'success' as const;
  if (s === 'canary') return 'info' as const;
  if (s === 'testing') return 'warning' as const;
  if (s === 'draft') return 'neutral' as const;
  return 'neutral' as const;
};
const versionStatusLabel = (s: PromptVersion['status']) =>
  ({ active: 'active', canary: 'canary', testing: 'testing', draft: 'draft', archived: 'archived' }[s] ?? s);

function currentOf(t: PromptTemplateItem): PromptVersion {
  const vs = t.versions ?? [];
  return vs.find((v) => v.status === 'active') ?? vs[0] ?? ({} as PromptVersion);
}

function isCanary(t: PromptTemplateItem): boolean {
  return (t.versions ?? []).some((v) => v.status === 'canary');
}

// ─── Card ──────────────────────────────────────────────
function PromptCard({ t }: { t: PromptTemplateItem }) {
  const navigate = useNavigate();
  const cur = currentOf(t);
  const vars = cur.variables ?? [];
  const usedCount = t.usedByAgents?.length ?? 0;
  return (
    <Surface
      hoverable
      onClick={() => navigate('/prompts/' + t.id)}
      style={{ marginBottom: 12 }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
            <code style={{
              fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#2563eb',
              background: '#eff6ff', padding: '1px 6px', borderRadius: 3,
            }}>{t.code}</code>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: '#0f172a', letterSpacing: '-0.01em' }}>{t.name}</h3>
            <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12, fontWeight: 600, color: '#2563eb' }}>v{cur.version}</span>
            <StatusPill tone={versionStatusTone(cur.status)} dot>{versionStatusLabel(cur.status)}</StatusPill>
            <StatusPill tone="accent">{t.category}</StatusPill>
            {isCanary(t) && <StatusPill tone="info" dot>灰度中</StatusPill>}
          </div>
          {t.description && <p style={{ margin: '0 0 10px', color: '#64748b', fontSize: 13 }}>{t.description}</p>}
        </div>
        <Space size={6}>
          <Tooltip title="编辑">
            <Button size="small" icon={<EditOutlined />} onClick={(e) => { e.stopPropagation(); navigate(`/prompts/${t.id}/edit`); }} />
          </Tooltip>
          <Tooltip title="复制">
            <Button size="small" type="text" icon={<CopyOutlined />} onClick={(e) => e.stopPropagation()} />
          </Tooltip>
        </Space>
      </div>

      {/* 占位符 + 引用 + 修改 */}
      <div style={{
        display: 'grid', gridTemplateColumns: '1fr auto auto', gap: 16, alignItems: 'center',
        padding: 12, background: '#fafaf9', borderRadius: 6, border: '1px solid #f1f5f9',
      }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 11, color: '#64748b', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 6 }}>
            占位符 {vars.length}
          </div>
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
            {vars.length === 0 && <span style={{ color: '#cbd5e1', fontSize: 12 }}>—</span>}
            {vars.slice(0, 8).map((v) => (
              <span key={v} style={{
                fontFamily: "'JetBrains Mono'", fontSize: 11, fontWeight: 500,
                color: '#92400e', background: 'rgba(251, 191, 36, 0.18)',
                padding: '1px 6px', borderRadius: 3,
              }}>{`{{${v}}}`}</span>
            ))}
            {vars.length > 8 && (
              <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }}>
                +{vars.length - 8}
              </span>
            )}
          </div>
        </div>

        <div style={{ textAlign: 'right', minWidth: 90 }}>
          <div style={{ fontSize: 11, color: '#64748b', letterSpacing: '0.08em', textTransform: 'uppercase' }}>引用</div>
          <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 20, fontWeight: 600, color: usedCount > 0 ? '#0f172a' : '#cbd5e1', lineHeight: 1 }}>
            {usedCount}
          </div>
          <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 2 }}>个智能体</div>
        </div>

        <div style={{ textAlign: 'right', minWidth: 130 }}>
          <div style={{ fontSize: 11, color: '#64748b', marginBottom: 2 }}>最近修改</div>
          <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#0f172a' }}>
            {fmtDate(t.lastModifiedAt)}
          </div>
          <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 2 }}>{t.ownerName}</div>
        </div>
      </div>
    </Surface>
  );
}

// ─── List view (table) ────────────────────────────────
function PromptTable({ data }: { data: PromptTemplateItem[] }) {
  const navigate = useNavigate();
  return (
    <Surface padding={0}>
      <Table loading={false}
        dataSource={data}
        rowKey="id"
        size="middle"
        pagination={{ pageSize: 20 }}
        scroll={{ x: 'max-content' }}
        onRow={(t) => ({ onClick: () => navigate('/prompts/' + t.id), style: { cursor: 'pointer' } })}
        columns={[
          {
            title: '编码', dataIndex: 'code', width: 180,
            render: (v) => <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#2563eb' }}>{v}</code>,
          },
          {
            title: '名称', render: (_, t: PromptTemplateItem) => (
              <div>
                <div style={{ fontWeight: 500 }}>{t.name}</div>
                {t.description && <div style={{ fontSize: 11, color: '#71717a', marginTop: 2 }}>{t.description}</div>}
              </div>
            ),
          },
          { title: '分类', dataIndex: 'category', width: 90, render: (v) => <StatusPill tone="accent">{v}</StatusPill> },
          {
            title: '当前版本', width: 150,
            render: (_, t: PromptTemplateItem) => {
              const cur = currentOf(t);
              return (
                <Space size={6}>
                  <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 13, fontWeight: 600, color: '#2563eb' }}>v{cur.version}</span>
                  <StatusPill tone={versionStatusTone(cur.status)} dot>{versionStatusLabel(cur.status)}</StatusPill>
                </Space>
              );
            },
          },
          {
            title: '引用', width: 90,
            render: (_, t: PromptTemplateItem) => {
              const n = t.usedByAgents?.length ?? 0;
              return n > 0
                ? <span style={{ fontFamily: "'JetBrains Mono'", fontWeight: 600 }}>{n} 个</span>
                : <span style={{ color: '#cbd5e1' }}>—</span>;
            },
          },
          { title: '负责人', dataIndex: 'ownerName', width: 90 },
          {
            title: '最近修改', dataIndex: 'lastModifiedAt', width: 140,
            render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>{fmtDate(v)}</span>,
          },
          {
            title: '操作', width: 160, align: 'right' as const,
            render: (_, t: PromptTemplateItem) => (
              <Space size={4} onClick={(e) => e.stopPropagation()}>
                <Button size="small" type="link" icon={<EyeOutlined />} onClick={() => navigate(`/prompts/${t.id}`)}>查看</Button>
                <Button size="small" type="link" icon={<EditOutlined />} onClick={() => navigate(`/prompts/${t.id}/edit`)}>编辑</Button>
                <Tooltip title="复制为新模板"><Button size="small" type="text" icon={<CopyOutlined />} /></Tooltip>
              </Space>
            ),
          },
        ]}
      />
    </Surface>
  );
}

// ─── Main ──────────────────────────────────────────────
export default function PromptTemplates() {
  const navigate = useNavigate();
  const [view, setView] = useViewMode('prompts', 'cards');
  const [cats, setCats] = useState<string[]>([]);

  const { data, isLoading } = useApiQuery(['prompt', 'list'], () => promptApi.list());
  const promptTemplates: PromptTemplateItem[] = data ?? [];

  const allCats = useMemo(
    () => Array.from(new Set(promptTemplates.map((t) => t.category))),
    [promptTemplates],
  );
  const catCount = (c: string) => promptTemplates.filter((t) => t.category === c).length;

  const filtered = useMemo(() => {
    if (cats.length === 0) return promptTemplates;
    return promptTemplates.filter((t) => cats.includes(t.category));
  }, [cats, promptTemplates]);

  const totalCount = promptTemplates.length;
  const canaryCount = promptTemplates.filter(isCanary).length;
  const activeCount = promptTemplates.filter((t) => currentOf(t).status === 'active').length;

  return (
    <div>
      {/* Toolbar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 12, flexWrap: 'wrap' }}>
        <Space size={6} wrap>
          <Select
            mode="multiple" allowClear placeholder="分类" value={cats} onChange={setCats}
            style={{ minWidth: 220 }} maxTagCount="responsive"
            options={allCats.map((c) => ({ value: c, label: `${c} (${catCount(c)})` }))}
          />
        </Space>
        <Space size={8}>
          <ViewToggle value={view} onChange={setView} />
          <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/prompts/new')}>新建模板</Button>
        </Space>
      </div>

      {/* 统计行 */}
      <div style={{ marginBottom: 10, fontSize: 12, color: '#71717a' }}>
        共 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{totalCount}</strong> 模板
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <span style={{ color: '#2563eb' }}>灰度中 <strong style={{ fontFamily: "'JetBrains Mono'" }}>{canaryCount}</strong></span>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <span style={{ color: '#16a34a' }}>已启用 <strong style={{ fontFamily: "'JetBrains Mono'" }}>{activeCount}</strong></span>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        显示 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{filtered.length}</strong> 个
      </div>

      {view === 'cards' && (
        <div>
          {filtered.length === 0 && (
            <Surface>
              <div style={{ padding: 32, textAlign: 'center', color: '#a1a1aa' }}>
                <FileTextOutlined style={{ fontSize: 24, marginBottom: 8 }} />
                <div style={{ fontSize: 13 }}>没有符合条件的模板</div>
              </div>
            </Surface>
          )}
          {filtered.map((t) => <PromptCard key={t.id} t={t} />)}
        </div>
      )}
      {view === 'list' && <PromptTable data={filtered} />}
    </div>
  );
}
