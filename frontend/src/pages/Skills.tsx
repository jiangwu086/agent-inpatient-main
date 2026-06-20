// Skill 库列表（/skills）
import { Space, Button, Table, Select, Switch, message, Modal, Input, Tag } from 'antd';
import {
  PlusOutlined, CloudDownloadOutlined,
  SettingOutlined, BookOutlined, CloudOutlined, BellOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import type { ReactNode } from 'react';
import { StatusPill, Surface, ViewToggle } from '@/components/ui';
import { EmptyState, CardListSkeleton, TableSkeleton } from '@/components/EmptyState';
import { useViewMode } from '@/hooks/useViewMode';
import { useApiQuery } from '@/hooks/useApi';
import { skillApi } from '@/api/skill';
import type { SkillItem } from '@/types';

// ─── helpers ───────────────────────────────────────────
const typeIcon = (t: SkillItem['type']): ReactNode =>
  ({
    function_call: <SettingOutlined />,
    rag: <BookOutlined />,
    external_api: <CloudOutlined />,
    external_async_api: <CloudOutlined />,
    webhook: <BellOutlined />,
  } as Record<string, ReactNode>)[t] ?? <SettingOutlined />;

const typeLabel = (t: SkillItem['type']) =>
  ({ function_call: 'Function', rag: 'RAG', external_api: 'External API', external_async_api: 'Async API', webhook: 'Webhook' } as Record<string, string>)[t] ?? t;

const typeTone = (t: SkillItem['type']) =>
  ({ function_call: 'accent', rag: 'info', external_api: 'warning', external_async_api: 'warning', webhook: 'neutral' } as const)[t];

const statusLabel = (s: SkillItem['status']) =>
  ({ active: '可用', inactive: '停用', deprecated: '已弃用' } as Record<string, string>)[s] ?? s;

const statusTone = (s: SkillItem['status']) =>
  ({ active: 'success', inactive: 'neutral', deprecated: 'danger' } as const)[s];

const fmtNum = (n?: number) => (n ?? 0).toLocaleString('zh-CN');
const fmtPct = (n?: number) => `${((n ?? 0) * 100).toFixed(2)}%`;
const fmtDateTime = (s: string) =>
  new Date(s).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });

// 注：分类选项动态从当前 skill 列表派生（见组件内 categoriesFromList）。空列表时显示空选项。

// ─── 卡片 ─────────────────────────────────────────────
function SkillCard({ s, onToggleSub }: { s: SkillItem; onToggleSub: (id: string | number) => void }) {
  const navigate = useNavigate();
  return (
    <Surface
      hoverable
      onClick={() => navigate(`/skills/${s.id}`)}
      style={{ marginBottom: 12 }}
    >
      {/* 顶部：徽章 + version */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
        <StatusPill tone={typeTone(s.type)}>
          <span style={{ marginRight: 2 }}>{typeIcon(s.type)}</span>{typeLabel(s.type)}
        </StatusPill>
        <StatusPill tone={statusTone(s.status)} dot>{statusLabel(s.status)}</StatusPill>
        <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#94a3b8' }}>{s.version}</span>
        {s.isSubscribed && <StatusPill tone="info">已订阅</StatusPill>}
      </div>

      {/* 名称 + code */}
      <div style={{ marginBottom: 6 }}>
        <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: '#0f172a', letterSpacing: '-0.01em' }}>
          {s.name}
        </h3>
        <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
          {s.code}
        </div>
      </div>

      {/* 描述 */}
      <p style={{
        margin: '0 0 12px', color: '#64748b', fontSize: 12, lineHeight: 1.55,
        display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
        overflow: 'hidden',
      }}>{s.description}</p>

      {/* mini 元信息 */}
      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10,
        padding: 12, background: '#fafaf9', borderRadius: 6, border: '1px solid #f1f5f9',
        marginBottom: 10,
      }}>
        <MiniMeta label="分类" value={s.category} />
        <MiniMeta label="来源" value={s.source} mono={false} />
        <MiniMeta label="7d 调用" value={fmtNum(s.invocations7d)} mono />
        <MiniMeta label="平均耗时" value={`${((s.avgDurationMs ?? 0) / 1000).toFixed(1)}s`} mono />
        <MiniMeta
          label="错误率"
          value={fmtPct(s.errorRate)}
          mono
          tone={(s.errorRate ?? 0) > 0.02 ? '#dc2626' : (s.errorRate ?? 0) > 0.01 ? '#d97706' : '#16a34a'}
        />
        <MiniMeta label="超时" value={`${Math.round((s.timeoutMs ?? 0) / 1000)}s`} mono />
      </div>

      {/* 底部 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Space size={10} style={{ fontSize: 11, color: '#94a3b8' }}>
          <span>{(s.usedByAgents ?? []).length} 个智能体引用</span>
          <span>·</span>
          <span style={{ fontFamily: "'JetBrains Mono'" }}>同步 {fmtDateTime(s.syncedAt)}</span>
        </Space>
        <Space size={8} onClick={(e) => e.stopPropagation()}>
          <Switch
            size="small"
            checked={!!s.isSubscribed}
            disabled={s.status === 'deprecated'}
            onChange={() => onToggleSub(s.id)}
          />
          <span style={{ fontSize: 11, color: '#71717a' }}>订阅</span>
          <Button size="small" type="link" onClick={() => navigate(`/skills/${s.id}`)}>查看</Button>
        </Space>
      </div>
    </Surface>
  );
}

function MiniMeta({ label, value, mono, tone }: { label: string; value: string; mono?: boolean; tone?: string }) {
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ fontSize: 10, color: '#94a3b8', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 3 }}>
        {label}
      </div>
      <div style={{
        fontSize: 12, color: tone ?? '#0f172a', fontWeight: 500,
        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
        ...(mono ? { fontFamily: "'JetBrains Mono', monospace", fontVariantNumeric: 'tabular-nums' } : {}),
      }}>{value}</div>
    </div>
  );
}

// ─── 表格 ─────────────────────────────────────────────
function SkillsTable({ data, onToggleSub }: { data: SkillItem[]; onToggleSub: (id: string | number) => void }) {
  const navigate = useNavigate();
  return (
    <Surface padding={0}>
      <Table loading={false}
        dataSource={data}
        rowKey="id"
        size="middle"
        pagination={{ pageSize: 20 }}
        scroll={{ x: 'max-content' }}
        onRow={(s) => ({ onClick: () => navigate(`/skills/${s.id}`), style: { cursor: 'pointer' } })}
        columns={[
          {
            title: '状态', dataIndex: 'status', width: 90,
            render: (st: SkillItem['status']) => <StatusPill tone={statusTone(st)} dot>{statusLabel(st)}</StatusPill>,
          },
          {
            title: 'Skill',
            render: (_, s: SkillItem) => (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span>{typeIcon(s.type)}</span>
                  <span style={{ fontWeight: 500 }}>{s.name}</span>
                </div>
                <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
                  {s.code} · {s.description}
                </div>
              </div>
            ),
          },
          {
            title: '类型', dataIndex: 'type', width: 110,
            render: (t: SkillItem['type']) => <StatusPill tone={typeTone(t)}>{typeLabel(t)}</StatusPill>,
          },
          { title: '分类', dataIndex: 'category', width: 100 },
          { title: '来源', dataIndex: 'source', width: 140, render: (v) => <span style={{ fontSize: 11, color: '#64748b' }}>{v}</span> },
          { title: '版本', dataIndex: 'version', width: 80, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12, color: '#64748b' }}>{v}</span> },
          {
            title: '7d 调用', dataIndex: 'invocations7d', width: 100, align: 'right' as const,
            render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontWeight: 500 }}>{fmtNum(v)}</span>,
          },
          {
            title: '错误率', dataIndex: 'errorRate', width: 90, align: 'right' as const,
            render: (v) => (
              <span style={{
                fontFamily: "'JetBrains Mono'",
                color: (v ?? 0) > 0.02 ? '#dc2626' : (v ?? 0) > 0.01 ? '#d97706' : '#16a34a',
              }}>{fmtPct(v)}</span>
            ),
          },
          {
            title: '操作', width: 130, align: 'right' as const,
            render: (_, s: SkillItem) => (
              <Space size={4} onClick={(e) => e.stopPropagation()}>
                <a onClick={() => navigate(`/skills/${s.id}`)} style={{ color: '#2563eb' }}>查看</a>
                <span style={{ color: '#cbd5e1' }}>·</span>
                <a
                  onClick={() => onToggleSub(s.id)}
                  style={{ color: s.isSubscribed ? '#71717a' : '#2563eb' }}
                >
                  {s.isSubscribed ? '取消订阅' : '订阅'}
                </a>
              </Space>
            ),
          },
        ]}
      />
    </Surface>
  );
}

// ─── 主组件 ───────────────────────────────────────────
export default function Skills() {
  const navigate = useNavigate();
  const [view, setView] = useViewMode('skills', 'cards');
  const [type, setType] = useState<string[]>([]);
  const [status, setStatus] = useState<string[]>([]);
  const [category, setCategory] = useState<string[]>([]);
  const { data: skillsData, isLoading, refetch } = useApiQuery(['skill', 'list'], () => skillApi.list());
  const [list, setList] = useState<SkillItem[]>([]);
  const allCategories = Array.from(new Set(list.map((s) => s.category)));
  useEffect(() => {
    if (skillsData) setList(skillsData);
  }, [skillsData]);

  const toggleSub = (id: string | number) => {
    const skill = list.find((s) => s.id === id);
    const nextSub = !skill?.isSubscribed;
    setList((arr) => arr.map((s) => (s.id === id ? { ...s, isSubscribed: nextSub } : s)));
    (nextSub ? skillApi.subscribe(id) : skillApi.unsubscribe(id))
      .then(() => message.success(nextSub ? '已订阅' : '已取消订阅'))
      .catch(() => message.error('操作失败'));
  };

  const typeCount = (t: SkillItem['type']) => list.filter((s) => s.type === t).length;
  const statusCount = (st: SkillItem['status']) => list.filter((s) => s.status === st).length;
  const subCount = list.filter((s) => s.isSubscribed).length;
  const asyncCount = list.filter((s) => (s.timeoutMs ?? 0) > 60000).length;
  const syncCount = list.length - asyncCount;

  const filtered = list.filter((s) => {
    if (type.length > 0 && !type.includes(s.type)) return false;
    if (status.length > 0 && !status.includes(s.status)) return false;
    if (category.length > 0 && !category.includes(s.category)) return false;
    return true;
  });

  // ── OpenAPI 批量导入 ──
  const [importOpen, setImportOpen] = useState(false);
  const [step, setStep] = useState<'input' | 'pick'>('input');
  const [specUrl, setSpecUrl] = useState('');
  const [specJson, setSpecJson] = useState('');
  const [codePrefix, setCodePrefix] = useState('api');
  const [previewing, setPreviewing] = useState(false);
  const [previewInfo, setPreviewInfo] = useState<{ title?: string; version?: string; baseUrl?: string }>({});
  const [endpoints, setEndpoints] = useState<any[]>([]);
  const [picked, setPicked] = useState<React.Key[]>([]);
  const [keyword, setKeyword] = useState('');

  const resetImport = () => {
    setStep('input'); setSpecUrl(''); setSpecJson(''); setCodePrefix('api');
    setPreviewInfo({}); setEndpoints([]); setPicked([]); setKeyword('');
  };
  const doPreview = async () => {
    if (!specUrl && !specJson) { message.warning('请填 spec URL 或粘贴 JSON'); return; }
    setPreviewing(true);
    try {
      const r = await skillApi.importOpenApiPreview({ specUrl, specJson, codePrefix });
      setPreviewInfo({ title: r.title, version: r.version, baseUrl: r.baseUrl });
      setEndpoints(r.endpoints);
      setPicked(r.endpoints.map((e: any) => e.code));
      setStep('pick');
    } catch (e: any) { message.error(e?.message ?? '解析失败'); }
    finally { setPreviewing(false); }
  };
  const doSave = async () => {
    const eps = endpoints.filter((e) => picked.includes(e.code));
    if (eps.length === 0) { message.warning('请选择至少一个端点'); return; }
    try {
      const r = await skillApi.importOpenApiSave({ baseUrl: previewInfo.baseUrl, endpoints: eps });
      message.success(`已导入 ${r.added} 个端点（跳过同名 ${r.skipped}）`);
      setImportOpen(false); resetImport(); refetch();
    } catch (e: any) { message.error(e?.message ?? '导入失败'); }
  };
  const filteredEndpoints = endpoints.filter((e) =>
    !keyword || (e.path + ' ' + e.summary + ' ' + e.method).toLowerCase().includes(keyword.toLowerCase()),
  );

  return (
    <div>
      {/* Toolbar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 12, flexWrap: 'wrap' }}>
        <Space size={6} wrap>
          <Select
            mode="multiple" allowClear placeholder="类型" value={type} onChange={setType}
            style={{ minWidth: 180 }} maxTagCount="responsive"
            options={[
              { value: 'function_call', label: `Function (${typeCount('function_call')})` },
              { value: 'rag',           label: `RAG (${typeCount('rag')})` },
              { value: 'external_api',  label: `External API (${typeCount('external_api')})` },
              { value: 'webhook',       label: `Webhook (${typeCount('webhook')})` },
            ]}
          />
          <Select
            mode="multiple" allowClear placeholder="状态" value={status} onChange={setStatus}
            style={{ minWidth: 180 }} maxTagCount="responsive"
            options={[
              { value: 'active',     label: `可用 (${statusCount('active')})` },
              { value: 'inactive',   label: `停用 (${statusCount('inactive')})` },
              { value: 'deprecated', label: `已弃用 (${statusCount('deprecated')})` },
            ]}
          />
          <Select
            mode="multiple" allowClear placeholder="分类" value={category} onChange={setCategory}
            style={{ minWidth: 160 }} maxTagCount="responsive"
            options={allCategories.map((c) => ({
              value: c,
              label: `${c} (${list.filter((s) => s.category === c).length})`,
            }))}
          />
        </Space>
        <Space size={8}>
          <ViewToggle value={view} onChange={setView} />
          <Button icon={<CloudDownloadOutlined />} onClick={() => setImportOpen(true)}>从 OpenAPI 批量导入</Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/skills/new')}>新建本地 Skill</Button>
        </Space>
      </div>

      {/* 统计行 */}
      <div style={{ marginBottom: 10, fontSize: 12, color: '#71717a' }}>
        共 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{list.length}</strong>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <span style={{ color: '#16a34a' }}>可用 {statusCount('active')}</span>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <span style={{ color: '#2563eb' }}>异步 {asyncCount}</span>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <span style={{ color: '#16a34a' }}>同步 {syncCount}</span>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        已订阅 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{subCount}</strong>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        显示 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{filtered.length}</strong> 个
      </div>

      {view === 'cards' && <div>{filtered.map((s) => <SkillCard key={s.id} s={s} onToggleSub={toggleSub} />)}</div>}
      {view === 'list' && <SkillsTable data={filtered} onToggleSub={toggleSub} />}

      <Modal
        title="从 OpenAPI / Swagger 批量导入"
        open={importOpen}
        onCancel={() => { setImportOpen(false); resetImport(); }}
        width={920}
        footer={step === 'input' ? (
          <Space>
            <Button onClick={() => { setImportOpen(false); resetImport(); }}>取消</Button>
            <Button type="primary" loading={previewing} onClick={doPreview}>解析端点</Button>
          </Space>
        ) : (
          <Space>
            <Button onClick={() => setStep('input')}>返回</Button>
            <Button type="primary" onClick={doSave} disabled={picked.length === 0}>
              导入 {picked.length} 个 / {endpoints.length}
            </Button>
          </Space>
        )}
      >
        {step === 'input' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ fontSize: 12, color: '#71717a' }}>
              支持 OpenAPI 3 (<code>/v3/api-docs</code>) 和 Swagger 2 (<code>/v2/api-docs</code>) 规范。两种方式：
              填 spec URL 让后端拉取，或直接粘贴 JSON 文本。
            </div>
            <div>
              <div style={{ fontSize: 12, color: '#71717a', marginBottom: 4 }}>Spec URL</div>
              <Input value={specUrl} onChange={(e) => setSpecUrl(e.target.value)}
                placeholder="如 http://service-host:8080/v3/api-docs" />
            </div>
            <div>
              <div style={{ fontSize: 12, color: '#71717a', marginBottom: 4 }}>或粘贴 JSON 文本</div>
              <Input.TextArea value={specJson} onChange={(e) => setSpecJson(e.target.value)}
                rows={6} placeholder='{"openapi":"3.0.0","paths":{...}}' />
            </div>
            <div>
              <div style={{ fontSize: 12, color: '#71717a', marginBottom: 4 }}>Skill code 前缀（命名空间）</div>
              <Input value={codePrefix} onChange={(e) => setCodePrefix(e.target.value)} placeholder="如 his / lis / pacs" />
              <div style={{ fontSize: 11, color: '#a1a1aa', marginTop: 4 }}>
                生成的 code 形如 <code>{codePrefix}-get-api-v1-xxx</code>，重名会跳过
              </div>
            </div>
          </div>
        ) : (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
              <div style={{ fontSize: 12 }}>
                <strong>{previewInfo.title}</strong>
                <span style={{ color: '#a1a1aa', marginLeft: 6 }}>v{previewInfo.version}</span>
                <div style={{ fontSize: 11, color: '#71717a' }}>baseUrl: {previewInfo.baseUrl || '—'}</div>
              </div>
              <Input.Search
                placeholder="过滤端点 (路径 / 摘要 / 方法)"
                style={{ marginLeft: 'auto', width: 280 }}
                value={keyword} onChange={(e) => setKeyword(e.target.value)}
              />
            </div>
            <Table
              size="small"
              rowKey="code"
              dataSource={filteredEndpoints}
              pagination={{ pageSize: 15, showSizeChanger: false }}
              scroll={{ y: 380 }}
              rowSelection={{
                selectedRowKeys: picked,
                onChange: setPicked,
              }}
              columns={[
                { title: '方法', dataIndex: 'method', width: 80, render: (m: string) => (
                  <Tag color={m === 'GET' ? 'blue' : m === 'POST' ? 'green' : m === 'DELETE' ? 'red' : 'gold'}>{m}</Tag>
                ) },
                { title: '路径', dataIndex: 'path', render: (v) => <code style={{ fontSize: 11 }}>{v}</code> },
                { title: '摘要', dataIndex: 'summary', ellipsis: true },
                { title: 'tag', dataIndex: 'tag', width: 120, ellipsis: true,
                  render: (v) => v ? <Tag>{v}</Tag> : <span style={{ color: '#cbd5e1' }}>—</span> },
                { title: 'Skill code', dataIndex: 'code', width: 220,
                  render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>{v}</span> },
              ]}
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
