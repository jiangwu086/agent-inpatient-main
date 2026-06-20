import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useHideChromeOnMount } from '@/stores/ui';
import {
  Button, Tabs, Table, Space, Input, Radio, Popconfirm, Switch,
  message, InputNumber, Progress,
} from 'antd';
import {
  ArrowLeftOutlined, BookOutlined, HeartOutlined, ExperimentOutlined,
  MedicineBoxOutlined, DatabaseOutlined, SafetyCertificateOutlined,
  UploadOutlined, EditOutlined, DeleteOutlined, FilePdfOutlined,
  FileWordOutlined, FileTextOutlined, FileExcelOutlined, FileMarkdownOutlined,
  SearchOutlined, LoadingOutlined, ReloadOutlined,
} from '@ant-design/icons';
import { Surface, StatusPill } from '@/components/ui';
import { EmptyState } from '@/components/EmptyState';
import { useApiQuery } from '@/hooks/useApi';
import { knowledgeApi } from '@/api/knowledge';
import type { KnowledgeBaseItem, KnowledgeDocument } from '@/types';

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

const fileIcon: Record<string, React.ReactNode> = {
  pdf:  <FilePdfOutlined style={{ color: '#dc2626' }} />,
  docx: <FileWordOutlined style={{ color: '#2563eb' }} />,
  txt:  <FileTextOutlined style={{ color: '#64748b' }} />,
  md:   <FileMarkdownOutlined style={{ color: '#0891b2' }} />,
  html: <FileTextOutlined style={{ color: '#d97706' }} />,
};

function fmtSize(kb: number): string {
  if (kb > 1024 * 1024) return (kb / 1024 / 1024).toFixed(1) + ' GB';
  if (kb > 1024) return (kb / 1024).toFixed(1) + ' MB';
  return kb + ' KB';
}

function fmtTime(s: string) {
  return new Date(s).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

export default function KnowledgeDetail() {
  useHideChromeOnMount();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { data: kbData, isLoading } = useApiQuery(['knowledge', id], () => knowledgeApi.detail(Number(id!)), { enabled: !!id });
  const kb = kbData as KnowledgeBaseItem | undefined;

  if (!kb) {
    return (
      <div style={{ margin: -24, height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#ffffff' }}>
        <EmptyState
          icon="knowledge"
          title={isLoading ? '加载中…' : '知识库不存在'}
          action={{ label: '返回列表', onClick: () => navigate('/knowledge'), type: 'default' }}
        />
      </div>
    );
  }
  const cat = catOf(kb.category);
  const vis = visConf[kb.visibility];

  return (
    <div style={{
      margin: -24, height: '100vh',
      display: 'flex', flexDirection: 'column',
      background: '#ffffff',
    }}>
      {/* Banner */}
      <div style={{
        flexShrink: 0, height: 52, padding: '0 20px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16,
        background: '#ffffff',
        boxShadow: '0 1px 0 rgba(15,23,42,0.04)',
      }}>
        <Space size={12}>
          <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/knowledge')} />
          <div style={{
            width: 36, height: 36, borderRadius: 8, flexShrink: 0,
            background: cat.bg, color: cat.color,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 17,
          }}>
            {cat.icon}
          </div>
          <div style={{ lineHeight: 1.3 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }}>
                {kb.name}
              </h2>
              <StatusPill tone={vis.tone} dot>{vis.label}</StatusPill>
              <span style={{
                display: 'inline-flex', padding: '1px 6px', borderRadius: 3,
                background: cat.bg, color: cat.color,
                fontSize: 11, fontWeight: 500, height: 18, lineHeight: '16px',
              }}>{kb.category}</span>
            </div>
            <div style={{ display: 'flex', gap: 10, fontSize: 11, color: '#71717a', marginTop: 2 }}>
              <span style={{ fontFamily: "'JetBrains Mono'" }}>{kb.code}</span>
              <span style={{ color: '#d4d4d8' }}>·</span>
              <span>{kb.ownerName}</span>
              <span style={{ color: '#d4d4d8' }}>·</span>
              <span style={{ fontFamily: "'JetBrains Mono'" }}>{kb.docs} 文档 / {kb.chunks.toLocaleString()} 切片</span>
            </div>
          </div>
        </Space>
        <Space size={6}>
          <Button size="small" icon={<UploadOutlined />} onClick={() => message.warning('真实文档上传接口尚未接入，当前不能执行')}>
            上传文档
          </Button>
          <Button size="small" icon={<EditOutlined />} onClick={() => navigate(`/knowledge/${kb.id}/edit`)}>
            编辑
          </Button>
          <Popconfirm
            title="确认删除该知识库？"
            onConfirm={async () => {
              try { await knowledgeApi.remove(kb.id); message.success('已删除'); navigate('/knowledge'); }
              catch (e: any) { message.error(e?.message ?? '删除失败'); }
            }}
            okText="删除" cancelText="取消" okButtonProps={{ danger: true }}
          >
            <Button size="small" danger icon={<DeleteOutlined />}>删除</Button>
          </Popconfirm>
        </Space>
      </div>

      {/* 描述行 + 元信息 */}
      <div style={{
        flexShrink: 0, padding: '10px 20px',
        background: '#fafafa',
        borderBottom: '1px solid rgba(15,23,42,0.04)',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        gap: 16,
      }}>
        <div style={{ flex: 1, fontSize: 12, color: '#475569', lineHeight: 1.5 }}>
          {kb.description}
        </div>
        <Space size={16} style={{ fontSize: 11, color: '#71717a', flexShrink: 0 }}>
          <MetaInline label="嵌入模型" value={kb.embedModel} />
          <MetaInline label="向量维度" value={`${kb.vectorDim}d`} />
          <MetaInline label="切片策略" value={kb.chunkStrategy} />
        </Space>
      </div>

      {/* Tabs */}
      <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', background: '#f8fafc' }}>
        <Tabs
          defaultActiveKey="docs"
          className="scrollable-tabs"
          tabBarStyle={{ margin: 0, padding: '0 20px', background: '#ffffff', borderBottom: '1px solid rgba(15,23,42,0.04)' }}
          items={[
            {
              key: 'docs',
              label: <span>文档列表 <span style={{ fontFamily: "'JetBrains Mono'", color: '#a1a1aa', marginLeft: 4 }}>{kb.documents?.length ?? 0}</span></span>,
              children: <DocsTab kb={kb} />,
            },
            {
              key: 'search',
              label: <span>检索测试</span>,
              children: <SearchTab kb={kb} />,
            },
            {
              key: 'usage',
              label: <span>使用情况 <span style={{ fontFamily: "'JetBrains Mono'", color: '#a1a1aa', marginLeft: 4 }}>{kb.usedByAgents?.length ?? 0}</span></span>,
              children: <UsageTab kb={kb} />,
            },
            {
              key: 'settings',
              label: <span>设置</span>,
              children: <SettingsTab kb={kb} navigate={navigate} />,
            },
          ]}
          style={{ flex: 1, display: 'flex', flexDirection: 'column' }}
        />
      </div>
    </div>
  );
}

function MetaInline({ label, value }: { label: string; value: string }) {
  return (
    <span>
      <span style={{ color: '#94a3b8' }}>{label} </span>
      <span style={{ fontFamily: "'JetBrains Mono'", color: '#0f172a', fontWeight: 500 }}>{value}</span>
    </span>
  );
}

/* =================== Tab 1: 文档列表 =================== */
function DocsTab({ kb }: { kb: KnowledgeBaseItem }) {
  const docs = kb.documents ?? [];
  return (
    <div style={{ padding: 16, overflowY: 'auto' }}>
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10,
      }}>
        <Space size={8}>
          <StatusPill tone="success" dot>就绪 {docs.filter((d) => d.status === 'ready').length}</StatusPill>
          <StatusPill tone="info" dot>处理中 {docs.filter((d) => d.status === 'processing').length}</StatusPill>
          <StatusPill tone="danger" dot>失败 {docs.filter((d) => d.status === 'failed').length}</StatusPill>
        </Space>
        <Button size="small" type="primary" icon={<UploadOutlined />} onClick={() => message.warning('真实文档上传接口尚未接入，当前不能执行')}>
          上传文档
        </Button>
      </div>
      <Surface padding={0}>
        <Table
          dataSource={docs} rowKey="id" size="middle"
          pagination={{ pageSize: 20 }}
          scroll={{ x: 'max-content' }}
          columns={[
            {
              title: '文件名', dataIndex: 'filename',
              render: (v: string, d: KnowledgeDocument) => (
                <Space size={6} style={{ maxWidth: 380 }}>
                  <span style={{ fontSize: 14 }}>{fileIcon[d.type] ?? <FileTextOutlined />}</span>
                  <span style={{
                    whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                    fontWeight: 500, color: '#0f172a', maxWidth: 360, display: 'inline-block',
                  }} title={v}>{v}</span>
                </Space>
              ),
            },
            {
              title: '类型', dataIndex: 'type', width: 70,
              render: (t: string) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#475569', textTransform: 'uppercase' }}>{t}</span>,
            },
            {
              title: '大小', dataIndex: 'size', width: 90,
              render: (v: number) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>{fmtSize(v)}</span>,
            },
            {
              title: '上传时间', dataIndex: 'uploadedAt', width: 130,
              render: (v: string) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>{fmtTime(v)}</span>,
            },
            { title: '上传人', dataIndex: 'uploadedBy', width: 90 },
            {
              title: '切片数', dataIndex: 'chunks', width: 80,
              render: (v: number) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12, fontWeight: 500 }}>{v.toLocaleString()}</span>,
            },
            {
              title: '状态', dataIndex: 'status', width: 130,
              render: (s: KnowledgeDocument['status']) => {
                if (s === 'ready')      return <StatusPill tone="success" dot>就绪</StatusPill>;
                if (s === 'failed')     return <StatusPill tone="danger"  dot>失败</StatusPill>;
                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span style={{
                      display: 'inline-flex', alignItems: 'center', gap: 5,
                      color: '#1e40af', fontSize: 11, fontWeight: 500,
                    }}>
                      <LoadingOutlined spin /> 处理中
                    </span>
                    <Progress percent={42} size="small" showInfo={false} />
                  </div>
                );
              },
            },
            {
              title: '操作', width: 110, align: 'right' as const,
              render: () => (
                <Space size={4}>
                  <a style={{ color: '#2563eb' }} onClick={() => message.warning('真实文档预览接口尚未接入，当前不能执行')}>预览</a>
                  <span style={{ color: '#e2e8f0' }}>|</span>
                  <a style={{ color: '#dc2626' }} onClick={() => message.warning('真实文档删除接口尚未接入，当前不能执行')}>删除</a>
                </Space>
              ),
            },
          ]}
        />
      </Surface>
    </div>
  );
}

/* =================== Tab 2: 检索测试 =================== */
function SearchTab({ kb }: { kb: KnowledgeBaseItem }) {
  const [query, setQuery] = useState('');
  const [topK, setTopK] = useState(5);
  const [results, setResults] = useState<{ chunk: string; score: number; source: string; page?: number }[]>([]);
  const [loading, setLoading] = useState(false);

  // 搜索历史：等真后端接入 /knowledge/bases/_search/history 后填充
  const history: { kbId: number | string; query: string; ts: string; topScore: number }[] = [];
  const allHistory: typeof history = [];
  const displayHistory = history.length > 0 ? history : allHistory;

  const doSearch = async () => {
    if (!query.trim()) {
      message.warning('请输入检索词');
      return;
    }
    setLoading(true);
    try {
      const passages = await knowledgeApi.preview(kb.id, { query, topK });
      setResults(
        passages.map((p) => ({
          chunk: p.text,
          score: p.score,
          source: p.filename,
          page: p.chunkIndex + 1,
        })),
      );
    } catch (e: any) {
      setResults([]);
      message.error(e?.message ?? '真实知识库检索接口不可用');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ padding: 16, overflowY: 'auto' }}>
      {/* 最近检索历史 */}
      <div style={{ marginBottom: 14 }}>
        <div style={{
          fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
          textTransform: 'uppercase', color: '#71717a', marginBottom: 8,
        }}>最近检索</div>
        <Space size={6} wrap>
          {displayHistory.map((h, i) => (
            <button
              key={i}
              onClick={() => setQuery(h.query)}
              style={{
                border: '1px solid rgba(9,9,11,0.08)',
                background: '#ffffff', color: '#3f3f46',
                padding: '4px 10px', borderRadius: 4, cursor: 'pointer',
                fontSize: 12, fontFamily: 'inherit',
                display: 'inline-flex', alignItems: 'center', gap: 6,
              }}
            >
              <SearchOutlined style={{ fontSize: 10, color: '#94a3b8' }} />
              {h.query}
              <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#16a34a' }}>
                {h.topScore.toFixed(2)}
              </span>
            </button>
          ))}
          {displayHistory.length === 0 && (
            <span style={{ fontSize: 12, color: '#a1a1aa' }}>暂无历史</span>
          )}
        </Space>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
        {/* 左：检索面板 */}
        <div style={{ flex: '1 1 320px', minWidth: 0 }}>
        <Surface>
          <div style={{
            fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
            textTransform: 'uppercase', color: '#71717a', marginBottom: 10,
          }}>检索参数</div>
          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 12, color: '#475569', marginBottom: 6 }}>检索词</div>
            <Input.TextArea
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="例：万古霉素 CKD 剂量调整"
              rows={3}
            />
          </div>
          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 12, color: '#475569', marginBottom: 6 }}>Top K</div>
            <InputNumber min={1} max={20} value={topK} onChange={(v) => setTopK(v ?? 5)} style={{ width: '100%' }} />
          </div>
          <Button
            type="primary" block icon={<SearchOutlined />}
            loading={loading} onClick={doSearch}
          >
            执行检索
          </Button>
          <div style={{ marginTop: 12, fontSize: 11, color: '#94a3b8', lineHeight: 1.5 }}>
            将根据嵌入模型 <code style={{ fontFamily: "'JetBrains Mono'" }}>{kb.embedModel}</code> 对查询编码，从 <strong>{kb.chunks.toLocaleString()}</strong> 个切片中召回。
          </div>
        </Surface>
        </div>

        {/* 右：检索结果 */}
        <div style={{ flex: '1 1 480px', minWidth: 0 }}>
          <div style={{
            fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
            textTransform: 'uppercase', color: '#71717a', marginBottom: 8,
            display: 'flex', justifyContent: 'space-between',
          }}>
            <span>检索结果 {results.length > 0 && `(${results.length})`}</span>
            {results.length > 0 && (
              <span style={{ fontFamily: "'JetBrains Mono'", color: '#16a34a' }}>
                top score {results[0].score.toFixed(3)}
              </span>
            )}
          </div>
          {results.length === 0 ? (
            <Surface inset>
              <div style={{
                padding: 24, textAlign: 'center',
                color: '#a1a1aa', fontSize: 13,
              }}>
                输入检索词并点击"执行检索"查看 RAG 召回结果
              </div>
            </Surface>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {results.map((r, i) => (
                <Surface key={i} padding={14}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <Space size={8}>
                      <span style={{
                        width: 22, height: 22, borderRadius: 4,
                        background: '#eff6ff', color: '#2563eb', fontSize: 11,
                        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                        fontFamily: "'JetBrains Mono'", fontWeight: 600,
                      }}>#{i + 1}</span>
                      <span style={{ fontSize: 11, color: '#71717a' }}>{r.source}</span>
                      {r.page && (
                        <span style={{ fontSize: 11, color: '#94a3b8', fontFamily: "'JetBrains Mono'" }}>
                          p.{r.page}
                        </span>
                      )}
                    </Space>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontSize: 10, color: '#94a3b8' }}>score</span>
                      <span style={{
                        fontFamily: "'JetBrains Mono'", fontSize: 13, fontWeight: 600,
                        color: r.score >= 0.85 ? '#16a34a' : r.score >= 0.7 ? '#d97706' : '#71717a',
                      }}>{r.score.toFixed(3)}</span>
                    </div>
                  </div>
                  <div style={{
                    fontSize: 13, color: '#0f172a', lineHeight: 1.65,
                    padding: '10px 12px', background: '#fafaf9',
                    borderRadius: 4, borderLeft: '2px solid #2563eb',
                  }}>
                    {r.chunk}
                  </div>
                </Surface>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* =================== Tab 3: 使用情况 =================== */
function UsageTab({ kb }: { kb: KnowledgeBaseItem }) {
  const agents = kb.usedByAgents ?? [];
  // 生成 7 天伪查询数据
  const trend = useMemo(() => {
    const base = kb.queryStats7d ?? 100;
    return Array.from({ length: 7 }, (_, i) => {
      const v = Math.round(base / 7 * (0.7 + Math.random() * 0.6));
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      return { day: d.toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' }), value: v };
    });
  }, [kb.queryStats7d]);

  const maxV = Math.max(...trend.map((t) => t.value), 1);
  const w = 480, h = 80, padX = 10, padY = 8;
  const pts = trend.map((t, i) => {
    const x = padX + (i / (trend.length - 1)) * (w - padX * 2);
    const y = h - padY - (t.value / maxV) * (h - padY * 2);
    return { x, y, day: t.day, value: t.value };
  });
  const path = pts.map((p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `L ${p.x} ${p.y}`)).join(' ');
  const areaPath = `${path} L ${pts[pts.length - 1].x} ${h - padY} L ${pts[0].x} ${h - padY} Z`;

  return (
    <div style={{ padding: 16, overflowY: 'auto' }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
        <Surface>
          <div style={{
            fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
            textTransform: 'uppercase', color: '#71717a', marginBottom: 4,
          }}>7 天查询次数</div>
          <div style={{
            fontFamily: "'JetBrains Mono', monospace", fontSize: 28, fontWeight: 600,
            color: '#0f172a', lineHeight: 1, letterSpacing: '-0.03em', marginBottom: 12,
          }}>{(kb.queryStats7d ?? 0).toLocaleString()}</div>
          <svg width="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ height: 80 }}>
            <defs>
              <linearGradient id="kbTrend" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="#2563eb" stopOpacity={0.25} />
                <stop offset="100%" stopColor="#2563eb" stopOpacity={0} />
              </linearGradient>
            </defs>
            <path d={areaPath} fill="url(#kbTrend)" />
            <path d={path} fill="none" stroke="#2563eb" strokeWidth={1.5} />
            {pts.map((p, i) => (
              <circle key={i} cx={p.x} cy={p.y} r={2.5} fill="#2563eb" />
            ))}
          </svg>
          <div style={{
            display: 'flex', justifyContent: 'space-between', marginTop: 6,
            fontSize: 10, color: '#94a3b8', fontFamily: "'JetBrains Mono'",
          }}>
            {pts.map((p, i) => <span key={i}>{p.day}</span>)}
          </div>
        </Surface>

        <Surface>
          <div style={{
            fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
            textTransform: 'uppercase', color: '#71717a', marginBottom: 4,
          }}>引用智能体</div>
          <div style={{
            fontFamily: "'JetBrains Mono', monospace", fontSize: 28, fontWeight: 600,
            color: '#0f172a', lineHeight: 1, letterSpacing: '-0.03em', marginBottom: 12,
          }}>{agents.length}</div>
          <div style={{ fontSize: 12, color: '#475569', lineHeight: 1.6 }}>
            {agents.length === 0 ? (
              <span style={{ color: '#a1a1aa' }}>暂无智能体引用此知识库</span>
            ) : (
              <span>共 <strong>{agents.length}</strong> 个智能体在生产环境调用此知识库</span>
            )}
          </div>
        </Surface>
      </div>

      <Surface padding={0}>
        <div style={{ padding: '10px 14px', borderBottom: '1px solid rgba(15,23,42,0.04)', fontSize: 11, fontWeight: 600, color: '#71717a', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
          引用此知识库的智能体
        </div>
        <Table
          scroll={{ x: 'max-content' }}
          dataSource={agents.map((a) => ({
            ...a,
            category: '药学审核',
            queries7d: Math.round((kb.queryStats7d ?? 0) / Math.max(agents.length, 1) * (0.6 + Math.random() * 0.8)),
            avgScore: (0.78 + Math.random() * 0.18).toFixed(3),
          }))}
          rowKey="id" size="middle" pagination={false}
          columns={[
            { title: '智能体', dataIndex: 'name', render: (v) => <strong>{v}</strong> },
            { title: '类别', dataIndex: 'category', width: 140, render: (v) => <StatusPill tone="info">{v}</StatusPill> },
            { title: '7d 查询', dataIndex: 'queries7d', width: 110, render: (v: number) => <span style={{ fontFamily: "'JetBrains Mono'", color: '#2563eb' }}>{v.toLocaleString()}</span> },
            { title: '平均得分', dataIndex: 'avgScore', width: 110, render: (v: string) => <span style={{ fontFamily: "'JetBrains Mono'", color: '#16a34a' }}>{v}</span> },
          ]}
        />
      </Surface>
    </div>
  );
}

/* =================== Tab 4: 设置 =================== */
function SettingsTab({ kb, navigate }: { kb: KnowledgeBaseItem; navigate: ReturnType<typeof useNavigate> }) {
  const [vis, setVis] = useState(kb.visibility);
  const [autoSync, setAutoSync] = useState(true);

  return (
    <div style={{ padding: 16, overflowY: 'auto', maxWidth: 720 }}>
      <Surface>
        <SettingRow label="可见性" desc="控制此知识库可被哪些用户检索">
          <Radio.Group value={vis} onChange={(e) => setVis(e.target.value)}>
            <Radio value="private">私有</Radio>
            <Radio value="department">科室</Radio>
            <Radio value="public">公开</Radio>
          </Radio.Group>
        </SettingRow>
        <SettingRow label="嵌入模型" desc="向量化模型（创建后不可更改）">
          <Space>
            <code style={{ fontFamily: "'JetBrains Mono'", padding: '3px 8px', background: '#f1f5f9', borderRadius: 4, fontSize: 12 }}>{kb.embedModel}</code>
            <span style={{ fontSize: 11, color: '#94a3b8' }}>{kb.vectorDim} 维</span>
          </Space>
        </SettingRow>
        <SettingRow label="切片策略" desc="文档分块方式（创建后不可更改）">
          <code style={{ fontFamily: "'JetBrains Mono'", padding: '3px 8px', background: '#f1f5f9', borderRadius: 4, fontSize: 12 }}>{kb.chunkStrategy}</code>
        </SettingRow>
        <SettingRow label="自动同步" desc="文档变更后自动重新切片向量化">
          <Switch checked={autoSync} onChange={setAutoSync} />
        </SettingRow>
        <SettingRow label="最近重建" desc="重新生成所有切片的向量">
          <Button size="small" icon={<ReloadOutlined />} onClick={async () => {
            try { await knowledgeApi.reindex(kb.id); message.success('重建索引已启动'); }
            catch (e: any) { message.error(e?.message ?? '操作失败'); }
          }}>
            重建索引
          </Button>
        </SettingRow>
      </Surface>

      <Surface style={{ marginTop: 16, borderColor: 'rgba(220,38,38,0.2)' }}>
        <div style={{
          fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
          textTransform: 'uppercase', color: '#dc2626', marginBottom: 4,
        }}>危险操作</div>
        <div style={{ fontSize: 12, color: '#71717a', marginBottom: 12 }}>
          删除知识库会一并删除所有文档与切片向量，操作不可恢复。
        </div>
        <Popconfirm
          title="确认删除该知识库？"
          onConfirm={async () => {
            try { await knowledgeApi.remove(kb.id); message.success('已删除'); navigate('/knowledge'); }
            catch (e: any) { message.error(e?.message ?? '删除失败'); }
          }}
          okText="删除" cancelText="取消" okButtonProps={{ danger: true }}
        >
          <Button danger icon={<DeleteOutlined />}>删除知识库</Button>
        </Popconfirm>
      </Surface>
    </div>
  );
}

function SettingRow({ label, desc, children }: { label: string; desc?: string; children: React.ReactNode }) {
  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      padding: '12px 0', borderBottom: '1px solid rgba(15,23,42,0.04)', gap: 16,
    }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13, fontWeight: 500, color: '#0f172a' }}>{label}</div>
        {desc && <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>{desc}</div>}
      </div>
      <div style={{ flexShrink: 0 }}>{children}</div>
    </div>
  );
}
