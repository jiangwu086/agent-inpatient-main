// 智能体组编辑器（/agent-groups/new 和 /agent-groups/:id/edit）
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Button, Input, Select, Space, Modal, Tooltip, Checkbox, Drawer, Alert, message,
} from 'antd';
import {
  ArrowLeftOutlined, RocketOutlined, SaveOutlined,
  PlusOutlined, DeleteOutlined, ArrowUpOutlined, ArrowDownOutlined,
  ApartmentOutlined, MenuOutlined,
} from '@ant-design/icons';
import { useHideChromeOnMount } from '@/stores/ui';
import { Surface, StatusPill } from '@/components/ui';
import { useApiQuery, useApiMutation } from '@/hooks/useApi';
import { agentGroupApi, agentApi } from '@/api/agent';
import type {
  AgentGroupItem, AgentGroupNode, AgentGroupEdge, AgentTriggerRule, AgentItem,
} from '@/types';

const { TextArea } = Input;

interface DraftNode {
  id: string;
  agentId: number;
  agentName: string;
}

interface DraftGroup {
  name: string;
  description: string;
  category: string;
  status: AgentGroupItem['status'];
  priority: 'P0' | 'P1' | 'P2';
  nodes: DraftNode[];
  edges: AgentGroupEdge[];
  triggers: AgentTriggerRule[];
}

const emptyDraft: DraftGroup = {
  name: '', description: '', category: '审方', status: 'draft', priority: 'P1',
  nodes: [], edges: [], triggers: [],
};

const categoryOptions = ['审方', '出院', '入院', '安全', '院外', '会诊'];
const triggerOptions: Array<{ value: AgentTriggerRule['type']; label: string; detailLabel: string; placeholder: string; help: string }> = [
  {
    value: 'cron',
    label: '定时',
    detailLabel: 'Cron 表达式',
    placeholder: '例如 0 0 6 * * ?',
    help: '按固定时间自动运行，适合每日巡查、每周汇总、月度报告。',
  },
  {
    value: 'event',
    label: '事件',
    detailLabel: '事件名',
    placeholder: '例如 medication_order_created',
    help: 'HIS/CDR 产生指定业务事件时触发，适合新医嘱、新检验、出院带药等场景。',
  },
  {
    value: 'cohort',
    label: '群组',
    detailLabel: '群组 code',
    placeholder: '例如 cohort:icu 或 cohort:antibiotic',
    help: '指定群组刷新或命中患者后运行，适合动态人群监测。',
  },
  {
    value: 'manual',
    label: '人工',
    detailLabel: '无需配置',
    placeholder: '无需填写，用户手动点击运行',
    help: '不会自动调度，只能由药师或管理员手动触发。',
  },
];

function groupToDraft(g: AgentGroupItem): DraftGroup {
  return {
    name: g.name,
    description: g.description ?? '',
    category: g.category ?? '审方',
    status: g.status,
    priority: 'P1',
    nodes: g.nodes.map((n) => ({ id: n.id, agentId: n.agentId, agentName: n.agentName })),
    edges: [...g.edges],
    triggers: g.triggerType
      ? [{ id: 'tr-init', type: g.triggerType, description: triggerDesc(g.triggerType), detail: g.triggerDetail, enabled: true }]
      : [],
  };
}

function triggerDesc(t: AgentTriggerRule['type']) {
  return triggerOptions.find((o) => o.value === t)?.label + '触发';
}

function triggerMeta(t: AgentTriggerRule['type']) {
  return triggerOptions.find((o) => o.value === t) ?? triggerOptions[3];
}

let _seq = 100;
const newNodeId = () => `n${++_seq}`;
let _tseq = 9000;
const newTriggerId = () => `tr-${++_tseq}`;

export default function AgentGroupEditor() {
  useHideChromeOnMount();
  const navigate = useNavigate();
  const { id } = useParams<{ id?: string }>();
  const isEdit = !!id && id !== 'new';

  // snowflake id 超过 JS 安全整数，禁 Number()，保留 string（见 memory: snowflake_id_precision）
  const numericId = isEdit ? id : undefined;
  const { data: groupData } = useApiQuery(
    ['agent-group', numericId],
    () => agentGroupApi.get(numericId!),
    { enabled: isEdit && !!numericId },
  );
  const baseGroup = groupData;
  const { data: agentsData } = useApiQuery(['agent', 'list'], () => agentApi.list());
  const agents: AgentItem[] = agentsData ?? [];

  const saveMut = useApiMutation((vars: { id?: number | string; data: Parameters<typeof agentGroupApi.create>[0] }) =>
    vars.id ? agentGroupApi.update(vars.id, vars.data) : agentGroupApi.create(vars.data),
  );

  const [draft, setDraft] = useState<DraftGroup>(baseGroup ? groupToDraft(baseGroup) : emptyDraft);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSelected, setPickerSelected] = useState<number[]>([]);
  const [pickerKeyword, setPickerKeyword] = useState('');

  const update = <K extends keyof DraftGroup>(k: K, v: DraftGroup[K]) =>
    setDraft((d) => ({ ...d, [k]: v }));

  useEffect(() => {
    if (baseGroup && isEdit) setDraft(groupToDraft(baseGroup));
  }, [baseGroup, isEdit]);

  // ─── 节点操作 ──────────────────────────────────────
  const moveNode = (idx: number, dir: -1 | 1) => {
    const j = idx + dir;
    if (j < 0 || j >= draft.nodes.length) return;
    setDraft((d) => {
      const arr = [...d.nodes];
      [arr[idx], arr[j]] = [arr[j], arr[idx]];
      // 同步重建线性 edges
      const edges = rebuildLinearEdges(arr);
      return { ...d, nodes: arr, edges };
    });
  };

  const removeNode = (nid: string) => {
    setDraft((d) => {
      const arr = d.nodes.filter((n) => n.id !== nid);
      return { ...d, nodes: arr, edges: rebuildLinearEdges(arr) };
    });
  };

  const addNodesFromPicker = () => {
    const toAdd = pickerSelected
      .map((aid) => agents.find((a) => a.id === aid))
      .filter((a): a is NonNullable<typeof a> => !!a)
      .map((a) => ({ id: newNodeId(), agentId: a.id, agentName: a.name }));
    setDraft((d) => {
      const arr = [...d.nodes, ...toAdd];
      return { ...d, nodes: arr, edges: rebuildLinearEdges(arr) };
    });
    setPickerOpen(false);
    setPickerSelected([]);
    setPickerKeyword('');
  };

  const updateEdgeCondition = (from: string, to: string, condition: string) => {
    setDraft((d) => ({
      ...d,
      edges: d.edges.map((e) => (e.from === from && e.to === to ? { ...e, condition } : e)),
    }));
  };

  const ensureEdgeCondition = (from: string, to: string) => {
    setDraft((d) => ({
      ...d,
      edges: d.edges.map((e) => (
        e.from === from && e.to === to
          ? { ...e, condition: e.condition || 'success' }
          : e
      )),
    }));
  };

  // ─── 触发规则 ──────────────────────────────────────
  const addTrigger = () => {
    setDraft((d) => ({
      ...d,
      triggers: [...d.triggers, { id: newTriggerId(), type: 'manual', description: triggerDesc('manual'), enabled: true }],
    }));
  };
  const removeTrigger = (tid: string) =>
    setDraft((d) => ({ ...d, triggers: d.triggers.filter((t) => t.id !== tid) }));
  const updateTrigger = (tid: string, patch: Partial<AgentTriggerRule>) =>
    setDraft((d) => ({ ...d, triggers: d.triggers.map((t) => t.id === tid ? { ...t, ...patch } : t) }));

  // ─── 估算 ──────────────────────────────────────────
  const agentMap = useMemo(() => new Map(agents.map((a) => [a.id, a])), [agents]);
  const estimatedMs = draft.nodes.reduce((s, n) => s + (agentMap.get(n.agentId)?.avgDurationMs ?? 0), 0);

  // ─── 保存 / 发布 ────────────────────────────────────
  const buildPayload = (status: AgentGroupItem['status']) => ({
    code: `group_${draft.name.trim().toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '_') || Date.now()}`,
    name: draft.name,
    description: draft.description,
    category: draft.category,
    status,
    triggerType: draft.triggers.find((t) => t.enabled)?.type ?? 'manual',
    triggerDetail: draft.triggers.find((t) => t.enabled)?.detail ?? '',
    nodes: draft.nodes.map((n, i) => ({
      id: n.id,
      agentId: n.agentId,
      agentName: n.agentName,
      position: { x: 60 + i * 220, y: 80 },
    })),
    edges: draft.edges,
    triggers: draft.triggers,
  } as any);

  const handleSaveDraft = () => {
    if (!draft.name.trim()) { message.warning('请填写编排名称'); return; }
    if (draft.nodes.length === 0) { message.warning('请至少添加一个节点'); return; }
    saveMut.mutate(
      { id: isEdit && !!numericId ? numericId : undefined, data: buildPayload('draft') },
      {
        onSuccess: () => message.success(isEdit ? '已保存为新草稿' : '草稿已保存'),
        onError: () => message.error('保存失败'),
      },
    );
  };
  const handlePublish = () => {
    if (!draft.name.trim()) { message.warning('请填写编排名称'); return; }
    if (draft.nodes.length === 0) { message.warning('请至少添加一个节点'); return; }
    Modal.confirm({
      title: '确认发布？',
      content: '发布后将按当前节点 DAG 和触发规则启用此编排。',
      okText: '发布', cancelText: '取消',
      onOk: () => {
        saveMut.mutate(
          { id: isEdit && !!numericId ? numericId : undefined, data: buildPayload('active') },
          {
            onSuccess: (saved) => {
              message.success(isEdit ? '已发布新版本' : '编排已创建并发布');
              navigate(saved?.id ? `/agent-groups/${saved.id}` : (isEdit ? `/agent-groups/${id}` : '/agent-groups'));
            },
            onError: () => message.error('发布失败'),
          },
        );
      },
    });
  };

  // ─── Picker：可选 agent ────────────────────────────
  const pickerList = useMemo(() => {
    const kw = pickerKeyword.trim();
    const used = new Set(draft.nodes.map((n) => n.agentId));
    return agents
      .filter((a) => a.status !== 'archived')
      .filter((a) => !used.has(a.id))
      .filter((a) => !kw || a.name.includes(kw) || a.category.includes(kw));
  }, [draft.nodes, pickerKeyword]);

  // ─── Render ────────────────────────────────────────
  return (
    <div style={{
      margin: -24, height: '100vh',
      display: 'flex', flexDirection: 'column',
      background: '#ffffff',
    }}>
      {/* ─── Banner ─── */}
      <div style={{
        flexShrink: 0, height: 52, padding: '0 20px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16,
        background: '#ffffff',
        boxShadow: '0 1px 0 rgba(15,23,42,0.04)',
      }}>
        <Space size={10}>
          <Button type="text" icon={<ArrowLeftOutlined />}
            onClick={() => navigate(isEdit ? `/agent-groups/${id}` : '/agent-groups')} />
          <div style={{
            width: 32, height: 32, borderRadius: 8, flexShrink: 0,
            background: '#eff6ff', color: '#2563eb',
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16,
          }}>
            <ApartmentOutlined />
          </div>
          <div style={{ lineHeight: 1.3 }}>
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>
              {isEdit ? '编辑编排' : '新建编排'}
            </div>
            <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }}>
              {isEdit ? (baseGroup?.name ?? '智能体组') : (draft.name.trim() || '未命名编排')}
            </h2>
          </div>
        </Space>
        <Space size={6}>
          <Button onClick={() => navigate(isEdit ? `/agent-groups/${id}` : '/agent-groups')}>取消</Button>
          <Button icon={<SaveOutlined />} onClick={handleSaveDraft}>保存草稿</Button>
          <Button type="primary" icon={<RocketOutlined />} onClick={handlePublish}>发布</Button>
        </Space>
      </div>

      {/* ─── Body ─── */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        {/* 左主区 */}
        <div style={{ flex: 1, overflow: 'auto', padding: '20px 24px', background: '#fafafa' }}>

          {/* 基本信息 */}
          <SectionBox title="基本信息" subtitle="名称 / 描述 / 类别 / 状态">
            <Row2>
              <Field label="名称" required>
                <Input value={draft.name} onChange={(e) => update('name', e.target.value)}
                  placeholder="如：抗菌药物全流程审查组" />
              </Field>
              <Field label="类别">
                <Select value={draft.category} onChange={(v) => update('category', v)}
                  options={categoryOptions.map((c) => ({ value: c, label: c }))}
                  style={{ width: '100%' }} />
              </Field>
            </Row2>
            <Field label="描述">
              <TextArea value={draft.description} onChange={(e) => update('description', e.target.value)}
                rows={2} placeholder="简要说明此编排的业务目标（1-2 句）" />
            </Field>
            <Row2>
              <Field label="状态">
                <Select value={draft.status} onChange={(v) => update('status', v)} style={{ width: '100%' }}
                  options={[
                    { value: 'draft',  label: '草稿' },
                    { value: 'active', label: '已启用' },
                    { value: 'canary', label: '灰度' },
                    { value: 'paused', label: '已暂停' },
                  ]} />
              </Field>
              <Field label="优先级">
                <Select value={draft.priority} onChange={(v) => update('priority', v)} style={{ width: '100%' }}
                  options={[
                    { value: 'P0', label: 'P0 · 核心' },
                    { value: 'P1', label: 'P1 · 重要' },
                    { value: 'P2', label: 'P2 · 普通' },
                  ]} />
              </Field>
            </Row2>
          </SectionBox>

          {/* DAG 编辑 */}
          <SectionBox
            title="DAG 编辑"
            subtitle={`线性节点序列，节点之间默认按顺序连接`}
            action={
              <Button size="small" type="primary" icon={<PlusOutlined />} onClick={() => setPickerOpen(true)}>
                添加节点
              </Button>
            }
          >
            {draft.nodes.length === 0 && (
              <div style={{
                padding: '24px',
                textAlign: 'center', color: '#a1a1aa', fontSize: 12,
                border: '1px dashed rgba(9,9,11,0.12)', borderRadius: 6,
                background: '#fafaf9',
              }}>
                暂无节点。点击右上"添加节点"选择智能体加入编排。
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {draft.nodes.map((n, i) => {
                const a = agentMap.get(n.agentId);
                const isLast = i === draft.nodes.length - 1;
                return (
                  <div key={n.id}>
                    <div style={{
                      display: 'flex', alignItems: 'center', gap: 10,
                      padding: '10px 12px', background: '#ffffff',
                      border: '1px solid rgba(9,9,11,0.08)', borderRadius: 6,
                    }}>
                      <Tooltip title="拖动调整顺序"><MenuOutlined style={{ color: '#cbd5e1', cursor: 'grab' }} /></Tooltip>
                      <div style={{
                        width: 28, height: 28, borderRadius: '50%',
                        background: i === 0 ? '#dbeafe' : isLast ? '#dcfce7' : '#f1f5f9',
                        color: i === 0 ? '#1e40af' : isLast ? '#15803d' : '#475569',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontFamily: "'JetBrains Mono'", fontSize: 12, fontWeight: 600,
                        flexShrink: 0,
                      }}>{i + 1}</div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ fontSize: 13, fontWeight: 500, color: '#0f172a' }}>{n.agentName}</span>
                          {a?.category && <StatusPill tone="accent">{a.category}</StatusPill>}
                        </div>
                        <div style={{ fontSize: 11, color: '#71717a', marginTop: 2, fontFamily: "'JetBrains Mono'" }}>
                          {a?.model ?? '—'} · 耗时 ~{a?.avgDurationMs ? (a.avgDurationMs / 1000).toFixed(1) : '—'}s
                        </div>
                      </div>
                      <Space size={2}>
                        <Tooltip title="上移"><Button size="small" type="text" icon={<ArrowUpOutlined />}
                          disabled={i === 0} onClick={() => moveNode(i, -1)} /></Tooltip>
                        <Tooltip title="下移"><Button size="small" type="text" icon={<ArrowDownOutlined />}
                          disabled={isLast} onClick={() => moveNode(i, 1)} /></Tooltip>
                        <Tooltip title="移除"><Button size="small" type="text" danger icon={<DeleteOutlined />}
                          onClick={() => removeNode(n.id)} /></Tooltip>
                      </Space>
                    </div>
                    {!isLast && (
                      <div style={{ display: 'flex', alignItems: 'center', padding: '4px 0', gap: 8 }}>
                        <div style={{ width: 28, display: 'flex', justifyContent: 'center' }}>
                          <div style={{ width: 1, height: 14, background: '#cbd5e1' }} />
                        </div>
                        {draft.edges.find((e) => e.from === n.id && e.to === draft.nodes[i + 1]?.id)?.condition ? (
                          <Input
                            size="small"
                            value={draft.edges.find((e) => e.from === n.id && e.to === draft.nodes[i + 1]?.id)?.condition ?? ''}
                            onChange={(e) => updateEdgeCondition(n.id, draft.nodes[i + 1].id, e.target.value)}
                            placeholder="分支条件，如 success / risk=high"
                            style={{ width: 280, fontSize: 11, fontFamily: "'JetBrains Mono'" }}
                            allowClear
                          />
                        ) : (
                          <Button size="small" type="link" style={{ fontSize: 11, padding: 0 }}
                            onClick={() => ensureEdgeCondition(n.id, draft.nodes[i + 1].id)}>
                            + 添加分支条件
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </SectionBox>

          {/* 触发规则 */}
          <SectionBox
            title="触发规则"
            subtitle="决定此编排何时被自动调度"
            action={<Button size="small" icon={<PlusOutlined />} onClick={addTrigger}>添加触发规则</Button>}
          >
            {draft.triggers.length === 0 && (
              <div style={{
                padding: '16px',
                textAlign: 'center', color: '#a1a1aa', fontSize: 12,
                border: '1px dashed rgba(9,9,11,0.12)', borderRadius: 6,
                background: '#fafaf9',
              }}>
                暂无触发规则，当前为人工触发
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {draft.triggers.map((t) => (
                <div key={t.id} style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  padding: '8px 10px', background: '#ffffff',
                  border: '1px solid rgba(9,9,11,0.08)', borderRadius: 6,
                }}>
                  {(() => {
                    const meta = triggerMeta(t.type);
                    return (
                      <>
                  <Select
                    size="small" value={t.type}
                    onChange={(v) => updateTrigger(t.id, {
                      type: v,
                      description: triggerDesc(v),
                      detail: v === 'manual' ? '' : t.detail,
                    })}
                    style={{ width: 110 }}
                    options={triggerOptions.map((o) => ({ value: o.value, label: o.label }))}
                  />
                  <Input size="small" value={t.description}
                    onChange={(e) => updateTrigger(t.id, { description: e.target.value })}
                    placeholder="规则名称" style={{ flex: 1 }} />
                  <Input size="small" value={t.detail ?? ''}
                    onChange={(e) => updateTrigger(t.id, { detail: e.target.value })}
                    placeholder={`${meta.detailLabel}：${meta.placeholder}`}
                    disabled={t.type === 'manual'}
                    style={{ width: 220, fontFamily: "'JetBrains Mono'", fontSize: 11 }}
                  />
                      </>
                    );
                  })()}
                  <Checkbox checked={t.enabled}
                    onChange={(e) => updateTrigger(t.id, { enabled: e.target.checked })}>
                    <span style={{ fontSize: 12 }}>启用</span>
                  </Checkbox>
                  <Tooltip title="删除">
                    <Button size="small" type="text" icon={<DeleteOutlined />} onClick={() => removeTrigger(t.id)} />
                  </Tooltip>
                </div>
              ))}
            </div>
            <TriggerHelp triggers={draft.triggers} />
          </SectionBox>

          <div style={{ height: 40 }} />
        </div>

        {/* 右栏 */}
        <div style={{
          width: 360, flexShrink: 0,
          borderLeft: '1px solid rgba(9,9,11,0.08)',
          background: '#ffffff',
          overflow: 'auto', padding: 20,
          display: 'flex', flexDirection: 'column', gap: 16,
        }}>
          <div>
            <div style={{
              fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
              textTransform: 'uppercase', color: '#2563eb', marginBottom: 4,
            }}>DAG 预览</div>
            <div style={{ fontSize: 12, color: '#94a3b8' }}>线性编排的实时缩略</div>
          </div>

          <Surface padding={14}>
            <MiniDagPreview nodes={draft.nodes} />
          </Surface>

          <Surface padding={14}>
            <div style={{
              fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
              textTransform: 'uppercase', color: '#71717a', marginBottom: 10,
            }}>统计</div>
            <KV k="节点数" v={String(draft.nodes.length)} mono />
            <KV k="预估总耗时" v={estimatedMs > 0 ? `~${(estimatedMs / 1000).toFixed(1)}s` : '—'} mono />
            <KV k="触发规则" v={`${draft.triggers.length} 条`} mono />
            <KV k="类别" v={draft.category} />
            <KV k="状态" v={({ active: '已启用', canary: '灰度', paused: '已暂停', draft: '草稿' } as Record<string, string>)[draft.status]} />
          </Surface>

          <div style={{ fontSize: 11, color: '#94a3b8', lineHeight: 1.6 }}>
            提示：当前编辑器为线性 DAG（按节点顺序串联）。如需复杂分支 / 并行节点，请在节点之间点击"添加分支条件"。
          </div>
        </div>
      </div>

      {/* ─── Agent 选择 Drawer ─── */}
      <Drawer
        title="添加节点"
        open={pickerOpen}
        width={560}
        placement="right"
        onClose={() => { setPickerOpen(false); setPickerSelected([]); setPickerKeyword(''); }}
        extra={
          <Space>
            <Button onClick={() => { setPickerOpen(false); setPickerSelected([]); setPickerKeyword(''); }}>取消</Button>
            <Button type="primary" disabled={pickerSelected.length === 0} onClick={addNodesFromPicker}>
              添加 {pickerSelected.length || ''} 个节点
            </Button>
          </Space>
        }
      >
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 12 }}
          message="选择要加入 DAG 的智能体"
          description="节点会按添加顺序串联；加入后可在主编辑区上下移动、删除或为相邻节点添加分支条件。"
        />
        <Input placeholder="按名称 / 类别搜索"
          value={pickerKeyword} onChange={(e) => setPickerKeyword(e.target.value)}
          style={{ marginBottom: 12 }} allowClear />
        <div style={{ overflow: 'auto', display: 'grid', gridTemplateColumns: '1fr', gap: 8 }}>
          {pickerList.map((a) => {
            const checked = pickerSelected.includes(a.id);
            return (
              <label key={a.id} style={{
                display: 'flex', alignItems: 'flex-start', gap: 8,
                padding: '8px 10px',
                border: '1px solid ' + (checked ? 'rgba(37,99,235,0.4)' : 'rgba(9,9,11,0.08)'),
                background: checked ? '#eff6ff' : '#ffffff',
                borderRadius: 6, cursor: 'pointer',
              }}>
                <Checkbox checked={checked} onChange={(e) => {
                  if (e.target.checked) setPickerSelected((arr) => [...arr, a.id]);
                  else setPickerSelected((arr) => arr.filter((x) => x !== a.id));
                }} style={{ marginTop: 2 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: 13, fontWeight: 500, color: '#09090b' }}>{a.name}</span>
                    <StatusPill tone="accent">{a.category}</StatusPill>
                  </div>
                  <div style={{ fontSize: 11, color: '#71717a', marginTop: 2, fontFamily: "'JetBrains Mono'" }}>
                    {a.model} · ~{((a.avgDurationMs ?? 0) / 1000).toFixed(1)}s
                  </div>
                </div>
              </label>
            );
          })}
          {pickerList.length === 0 && (
            <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 24, color: '#a1a1aa', fontSize: 12 }}>
              没有可添加的智能体
            </div>
          )}
        </div>
      </Drawer>
    </div>
  );
}

// ─── 工具：根据节点序列重建线性 edges ──────────────────
function rebuildLinearEdges(nodes: DraftNode[]): AgentGroupEdge[] {
  const out: AgentGroupEdge[] = [];
  for (let i = 0; i < nodes.length - 1; i++) {
    out.push({ from: nodes[i].id, to: nodes[i + 1].id });
  }
  return out;
}

// ─── 右栏 mini DAG 预览 ───────────────────────────────
function MiniDagPreview({ nodes }: { nodes: DraftNode[] }) {
  if (nodes.length === 0) {
    return (
      <div style={{
        padding: 20, textAlign: 'center', color: '#a1a1aa', fontSize: 11,
        border: '1px dashed rgba(9,9,11,0.12)', borderRadius: 6,
      }}>
        还未添加节点
      </div>
    );
  }
  const W = 300, ROW_H = 36;
  const H = nodes.length * ROW_H + 16;
  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ display: 'block' }}>
      {nodes.map((n, i) => {
        const cy = 16 + i * ROW_H;
        const isLast = i === nodes.length - 1;
        return (
          <g key={n.id}>
            <circle cx={20} cy={cy} r={10}
              fill={i === 0 ? '#dbeafe' : isLast ? '#dcfce7' : '#f1f5f9'}
              stroke={i === 0 ? '#93c5fd' : isLast ? '#86efac' : '#e2e8f0'} />
            <text x={20} y={cy + 3} fontSize={10} textAnchor="middle" fontWeight={600}
              fill={i === 0 ? '#1e40af' : isLast ? '#15803d' : '#475569'}
              fontFamily="'JetBrains Mono', monospace">{i + 1}</text>
            <text x={38} y={cy + 4} fontSize={11} fill="#0f172a" fontFamily="'PingFang SC', sans-serif">
              {truncate(n.agentName, 22)}
            </text>
            {!isLast && (
              <line x1={20} y1={cy + 10} x2={20} y2={cy + ROW_H - 10}
                stroke="#cbd5e1" strokeWidth={1.2} />
            )}
          </g>
        );
      })}
    </svg>
  );
}

function TriggerHelp({ triggers }: { triggers: AgentTriggerRule[] }) {
  const activeTypes = new Set(triggers.map((t) => t.type));
  const visible = triggerOptions.filter((o) => activeTypes.has(o.value));
  const rows = visible.length > 0 ? visible : triggerOptions;
  return (
    <div style={{
      marginTop: 10,
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
      gap: 8,
    }}>
      {rows.map((o) => (
        <div key={o.value} style={{
          padding: '8px 10px',
          background: '#f8fafc',
          border: '1px solid rgba(15,23,42,0.06)',
          borderRadius: 6,
          fontSize: 11,
          lineHeight: 1.55,
          color: '#64748b',
        }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#0f172a', marginBottom: 2 }}>{o.label}怎么用</div>
          <div>{o.help}</div>
          {o.value !== 'manual' && (
            <div style={{ marginTop: 4, fontFamily: "'JetBrains Mono'", color: '#2563eb' }}>{o.placeholder}</div>
          )}
        </div>
      ))}
    </div>
  );
}

function truncate(s: string, n: number) {
  return s.length > n ? s.slice(0, n) + '…' : s;
}

// ─── 局部小组件 ───────────────────────────────────────
function SectionBox({ title, subtitle, action, children }: {
  title: string; subtitle?: string; action?: React.ReactNode; children: React.ReactNode;
}) {
  return (
    <section style={{ marginBottom: 20 }}>
      <header style={{
        display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between',
        gap: 12, marginBottom: 10,
      }}>
        <div>
          <h3 style={{
            margin: 0, fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
            textTransform: 'uppercase', color: '#71717a',
          }}>{title}</h3>
          {subtitle && <div style={{ marginTop: 2, color: '#3f3f46', fontSize: 12 }}>{subtitle}</div>}
        </div>
        {action}
      </header>
      <Surface padding={16}>{children}</Surface>
    </section>
  );
}

function Field({ label, required, children }: {
  label: string; required?: boolean; children: React.ReactNode;
}) {
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{
        fontSize: 12, fontWeight: 500, color: '#475569', marginBottom: 6,
        display: 'flex', alignItems: 'center', gap: 4,
      }}>
        {label}
        {required && <span style={{ color: '#dc2626' }}>*</span>}
      </div>
      {children}
    </div>
  );
}

function Row2({ children }: { children: React.ReactNode }) {
  return <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>{children}</div>;
}

function KV({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'baseline',
      padding: '6px 0', borderBottom: '1px solid rgba(9,9,11,0.04)', gap: 12,
    }}>
      <span style={{ fontSize: 11, color: '#71717a', flexShrink: 0 }}>{k}</span>
      <span style={{
        fontSize: 12, color: '#09090b', fontWeight: 500,
        textAlign: 'right', minWidth: 0,
        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
        ...(mono ? { fontFamily: "'JetBrains Mono', monospace", fontVariantNumeric: 'tabular-nums' } : {}),
      }}>{v}</span>
    </div>
  );
}
