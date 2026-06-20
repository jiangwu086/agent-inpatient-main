import { Table, Space, Button, Select, Avatar } from 'antd';
import {
  PlusOutlined, UploadOutlined, BookOutlined, HeartOutlined,
  ExperimentOutlined, MedicineBoxOutlined, DatabaseOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Surface, StatusPill, ViewToggle } from '@/components/ui';
import { EmptyState, TableEmpty, CardListSkeleton, TableSkeleton } from '@/components/EmptyState';
import { useViewMode } from '@/hooks/useViewMode';
import { useApiQuery } from '@/hooks/useApi';
import { knowledgeApi } from '@/api/knowledge';
import type { KnowledgeBaseItem } from '@/types';

const visConf = {
  public:     { tone: 'success' as const, label: '公开' },
  department: { tone: 'info'    as const, label: '科室' },
  private:    { tone: 'neutral' as const, label: '私有' },
};

const categoryConf: Record<string, { color: string; bg: string; icon: React.ReactNode }> = {
  '抗菌药':   { color: '#9333ea', bg: '#f3e8ff', icon: <SafetyCertificateOutlined /> },
  '心血管':   { color: '#dc2626', bg: '#fee2e2', icon: <HeartOutlined /> },
  'TDM':      { color: '#0891b2', bg: '#cffafe', icon: <ExperimentOutlined /> },
  '中药':     { color: '#16a34a', bg: '#dcfce7', icon: <MedicineBoxOutlined /> },
  '药品库':   { color: '#2563eb', bg: '#dbeafe', icon: <DatabaseOutlined /> },
};

function catOf(category: string) {
  return categoryConf[category] ?? { color: '#64748b', bg: '#f1f5f9', icon: <BookOutlined /> };
}

function fmtSize(kb: number): string {
  if (kb > 1024 * 1024) return (kb / 1024 / 1024).toFixed(1) + ' GB';
  if (kb > 1024) return (kb / 1024).toFixed(1) + ' MB';
  return kb + ' KB';
}

function fmtDate(s: string) {
  return new Date(s).toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' });
}

function KnowledgeCard({ kb }: { kb: KnowledgeBaseItem }) {
  const navigate = useNavigate();
  const cat = catOf(kb.category);
  const vis = visConf[kb.visibility];

  return (
    <Surface
      hoverable
      onClick={() => navigate('/knowledge/' + kb.id)}
      style={{ marginBottom: 12 }}
    >
      {/* 顶部行：icon + 徽章 + 分类 chip */}
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 10 }}>
        <div style={{
          width: 36, height: 36, borderRadius: 8, flexShrink: 0,
          background: cat.bg, color: cat.color,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 17,
        }}>
          {cat.icon}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4, flexWrap: 'wrap' }}>
            <StatusPill tone={vis.tone} dot>{vis.label}</StatusPill>
            <span style={{
              display: 'inline-flex', alignItems: 'center',
              padding: '1px 6px', borderRadius: 3,
              background: cat.bg, color: cat.color,
              fontSize: 11, fontWeight: 500, height: 18, lineHeight: '16px',
              border: `1px solid ${cat.color}22`,
            }}>
              {kb.category}
            </span>
          </div>
          <h3 style={{
            margin: 0, fontSize: 16, fontWeight: 600,
            color: '#0f172a', letterSpacing: '-0.01em',
            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
          }}>
            {kb.name}
          </h3>
          <div style={{
            fontFamily: "'JetBrains Mono', monospace", fontSize: 10,
            color: '#94a3b8', marginTop: 2,
          }}>
            {kb.code}
          </div>
        </div>
      </div>

      {/* 描述 - 2 行 clamp */}
      {kb.description && (
        <div style={{
          fontSize: 12, color: '#64748b', lineHeight: 1.55,
          marginBottom: 12,
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
          minHeight: 37,
        }}>
          {kb.description}
        </div>
      )}

      {/* mini 元信息 2x2 grid */}
      <div style={{
        display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1,
        background: '#f1f5f9', padding: 1, borderRadius: 6,
        marginBottom: 10,
      }}>
        <MiniMetric label="文档" value={kb.docs} />
        <MiniMetric label="切片" value={kb.chunks.toLocaleString()} />
        <MiniMetric label="总大小" value={fmtSize(kb.totalSize)} />
        <MiniMetric label="7天查询" value={(kb.queryStats7d ?? 0).toLocaleString()} />
      </div>

      {/* 底部：负责人 + 更新时间 + 引用智能体数 */}
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        fontSize: 11, color: '#94a3b8',
      }}>
        <Space size={6}>
          <Avatar size={20} style={{ background: cat.color, fontSize: 10 }}>
            {(kb.ownerName ?? '?').charAt(0)}
          </Avatar>
          <span style={{ color: '#475569' }}>{kb.ownerName}</span>
          <span style={{ color: '#cbd5e1' }}>·</span>
          <span style={{ fontFamily: "'JetBrains Mono'" }}>{fmtDate(kb.lastUpdatedAt)}</span>
          <span style={{ color: '#cbd5e1' }}>·</span>
          <span>{kb.usedByAgents?.length ?? 0} 智能体引用</span>
        </Space>
        <span style={{ color: '#2563eb', fontWeight: 500 }}>查看 →</span>
      </div>
    </Surface>
  );
}

function MiniMetric({ label, value }: { label: string; value: string | number }) {
  return (
    <div style={{ background: '#ffffff', padding: '8px 10px' }}>
      <div style={{
        fontSize: 10, color: '#94a3b8', letterSpacing: '0.06em',
        textTransform: 'uppercase', marginBottom: 2,
      }}>{label}</div>
      <div style={{
        fontFamily: "'JetBrains Mono', monospace", fontSize: 14, fontWeight: 600,
        color: '#0f172a', lineHeight: 1.2,
      }}>{value}</div>
    </div>
  );
}

function KnowledgeTable({ data, emptyText }: { data: KnowledgeBaseItem[]; emptyText?: React.ReactNode }) {
  const navigate = useNavigate();
  return (
    <Surface padding={0}>
      <Table loading={false}
        dataSource={data}
        rowKey="id"
        size="middle"
        pagination={{ pageSize: 20 }}
        scroll={{ x: 'max-content' }}
        locale={emptyText ? { emptyText } : undefined}
        onRow={(kb) => ({ onClick: () => navigate('/knowledge/' + kb.id), style: { cursor: 'pointer' } })}
        columns={[
          {
            title: '知识库',
            render: (_, kb: KnowledgeBaseItem) => {
              const cat = catOf(kb.category);
              return (
                <Space size={10}>
                  <div style={{
                    width: 28, height: 28, borderRadius: 6, flexShrink: 0,
                    background: cat.bg, color: cat.color,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 14,
                  }}>{cat.icon}</div>
                  <div>
                    <div style={{ fontWeight: 500 }}>{kb.name}</div>
                    {kb.description && (
                      <div style={{
                        fontSize: 11, color: '#71717a', marginTop: 2,
                        maxWidth: 380, whiteSpace: 'nowrap',
                        overflow: 'hidden', textOverflow: 'ellipsis',
                      }}>{kb.description}</div>
                    )}
                  </div>
                </Space>
              );
            },
          },
          {
            title: '分类', dataIndex: 'category', width: 100,
            render: (c: string) => {
              const cat = catOf(c);
              return (
                <span style={{
                  display: 'inline-flex', padding: '1px 6px', borderRadius: 3,
                  background: cat.bg, color: cat.color,
                  fontSize: 11, fontWeight: 500, height: 18, lineHeight: '16px',
                }}>{c}</span>
              );
            },
          },
          {
            title: '可见性', dataIndex: 'visibility', width: 80,
            render: (v: keyof typeof visConf) => (
              <StatusPill tone={visConf[v]?.tone} dot>{visConf[v]?.label ?? '—'}</StatusPill>
            ),
          },
          { title: '文档', dataIndex: 'docs', width: 70, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12 }}>{v}</span> },
          { title: '切片', dataIndex: 'chunks', width: 90, render: (v: number) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12 }}>{v.toLocaleString()}</span> },
          { title: '7d 查询', dataIndex: 'queryStats7d', width: 90, render: (v?: number) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12, color: '#2563eb' }}>{(v ?? 0).toLocaleString()}</span> },
          { title: '负责人', dataIndex: 'ownerName', width: 90 },
          {
            title: '最后更新', dataIndex: 'lastUpdatedAt', width: 110,
            render: (v: string) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>{new Date(v).toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' })}</span>,
          },
          {
            title: '操作', width: 110, align: 'right' as const,
            render: (_, kb: KnowledgeBaseItem) => (
              <Space size={4}>
                <a onClick={(e) => { e.stopPropagation(); navigate(`/knowledge/${kb.id}`); }} style={{ color: '#2563eb' }}>查看</a>
                <span style={{ color: '#e2e8f0' }}>|</span>
                <a onClick={(e) => { e.stopPropagation(); navigate(`/knowledge/${kb.id}`); }} style={{ color: '#2563eb' }}>上传</a>
              </Space>
            ),
          },
        ]}
      />
    </Surface>
  );
}

export default function Knowledge() {
  const navigate = useNavigate();
  const [view, setView] = useViewMode('knowledge', 'cards');
  const [vis, setVis] = useState<string[]>([]);
  const [cat, setCat] = useState<string[]>([]);

  const { data: kbPage, isLoading } = useApiQuery(['knowledge', 'bases'], () => knowledgeApi.list({ page: 1, size: 200 }));
  const knowledgeBases: KnowledgeBaseItem[] = kbPage?.items ?? [];

  const hasActiveFilter = vis.length > 0 || cat.length > 0;
  const clearFilters = () => { setVis([]); setCat([]); };

  const visCount = (v: string) => knowledgeBases.filter((b) => b.visibility === v).length;
  const allCategories = Array.from(new Set(knowledgeBases.map((b) => b.category)));

  const filtered = knowledgeBases.filter((b) => {
    if (vis.length > 0 && !vis.includes(b.visibility)) return false;
    if (cat.length > 0 && !cat.includes(b.category)) return false;
    return true;
  });

  const totalDocs = knowledgeBases.reduce((s, b) => s + b.docs, 0);
  const totalChunks = knowledgeBases.reduce((s, b) => s + b.chunks, 0);

  return (
    <div>
      {/* Toolbar */}
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        marginBottom: 10, gap: 12, flexWrap: 'wrap',
      }}>
        <Space size={6} wrap>
          <Select
            mode="multiple" allowClear placeholder="可见性" value={vis} onChange={setVis}
            style={{ minWidth: 200 }} maxTagCount="responsive"
            options={[
              { value: 'public',     label: `公开 (${visCount('public')})` },
              { value: 'department', label: `科室 (${visCount('department')})` },
              { value: 'private',    label: `私有 (${visCount('private')})` },
            ]}
          />
          <Select
            mode="multiple" allowClear placeholder="分类" value={cat} onChange={setCat}
            style={{ minWidth: 200 }} maxTagCount="responsive"
            options={allCategories.map((c) => ({
              value: c,
              label: `${c} (${knowledgeBases.filter((b) => b.category === c).length})`,
            }))}
          />
        </Space>
        <Space size={8}>
          <ViewToggle value={view} onChange={setView} />
          <Button icon={<UploadOutlined />}>上传文档</Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/knowledge/new')}>
            新建知识库
          </Button>
        </Space>
      </div>

      {/* 统计行 */}
      <div style={{ marginBottom: 10, fontSize: 12, color: '#71717a' }}>
        共 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{knowledgeBases.length}</strong> 库
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        总文档 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{totalDocs}</strong>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        总切片 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{totalChunks.toLocaleString()}</strong>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        嵌入模型 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>bge-m3</strong>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        显示 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{filtered.length}</strong> 个
      </div>

      {view === 'cards' && (
        filtered.length === 0
          ? (
            <Surface padding={0}>
              <EmptyState
                icon={hasActiveFilter ? 'filter' : 'knowledge'}
                title={hasActiveFilter ? '没有匹配的知识库' : '知识库接入就绪'}
                action={
                  hasActiveFilter
                    ? { label: '清空筛选', onClick: clearFilters, type: 'default' }
                    : { label: '新建知识库', onClick: () => navigate('/knowledge/new'), type: 'primary' }
                }
              />
            </Surface>
          )
          : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: 12 }}>
              {filtered.map((kb) => <KnowledgeCard key={kb.id} kb={kb} />)}
            </div>
          )
      )}
      {view === 'list' && <KnowledgeTable data={filtered} emptyText={
        <TableEmpty
          icon={hasActiveFilter ? 'filter' : 'knowledge'}
          title={hasActiveFilter ? '没有匹配的知识库' : '知识库接入就绪'}
          action={hasActiveFilter ? { label: '清空筛选', onClick: clearFilters, type: 'default' } : undefined}
        />
      } />}
    </div>
  );
}
