// 智能体编辑器 / 新建器（/agents/new + /agents/:id/edit）
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Button, Input, InputNumber, Select, Slider, Space, Checkbox, Modal, message, Tooltip,
} from 'antd';
import {
  ArrowLeftOutlined, ExperimentOutlined, RocketOutlined, SaveOutlined,
  PlusOutlined, DeleteOutlined,
} from '@ant-design/icons';
import { useHideChromeOnMount } from '@/stores/ui';
import { agents as mockAgents, stageInfo } from '@/mock/agents';
import { Surface, StatusPill } from '@/components/ui';
import { useApiQuery, useApiMutation } from '@/hooks/useApi';
import { agentApi } from '@/api/agent';
import type {
  AgentItem, AgentStage, AgentSkill, AgentTriggerRule,
} from '@/types';

const { TextArea } = Input;

// ─── 可用 Skill 池（mock）────────────────────────────────
const skillPool: AgentSkill[] = [
  { id: 1001, name: '药物相互作用查询', type: 'function_call', description: 'DDI 检查（Lexicomp + 院内规则）' },
  { id: 1002, name: '指南库 RAG 检索',  type: 'rag',           description: '协和药学指南库向量检索' },
  { id: 1003, name: '肾功能剂量计算器',  type: 'function_call', description: '按 eGFR/CrCl 自动调整剂量' },
  { id: 1004, name: 'CDR 患者档案查询',  type: 'function_call', description: '获取 CDR 患者全息切片' },
  { id: 1005, name: '药品字典查询',     type: 'function_call', description: 'ATC / 通用名互查' },
  { id: 1006, name: 'TDM 浓度模拟器',   type: 'function_call', description: 'PopPK 仿真预测稳态浓度' },
  { id: 1007, name: '审方规则库',       type: 'function_call', description: '5000+ 条配伍/剂量规则' },
  { id: 1008, name: 'PubMed 文献检索',  type: 'external_api',  description: 'PubMed/E-utils API' },
  { id: 1009, name: '医保目录查询',     type: 'function_call', description: '医保乙类自付/DRG 分组' },
  { id: 1010, name: '说明书检索',       type: 'rag',           description: '说明书全文检索' },
];

const modelOptions = [
  { value: 'Qwen2.5-32B-Instruct', label: 'Qwen2.5-32B-Instruct（标准）', ctx: '32K' },
  { value: 'Qwen2.5-72B-Instruct', label: 'Qwen2.5-72B-Instruct（高质量）', ctx: '32K' },
  { value: 'Qwen2.5-14B-Instruct', label: 'Qwen2.5-14B-Instruct（轻量）', ctx: '32K' },
];

const categoryOptions = [
  '临床药学核心', '处方医嘱点评', '药品评价遴选', '用药安全ADR',
  '用药教育', '药学门诊', 'PIVAS营养', '中药临床', '药事管控',
];

const triggerTypeOptions = [
  { value: 'event',  label: '事件触发' },
  { value: 'cohort', label: '群组批量' },
  { value: 'cron',   label: '定时任务' },
  { value: 'manual', label: '人工触发' },
];

// ─── State shape ────────────────────────────────────────
interface DraftAgent {
  name: string;
  code: string;
  category: string;
  description: string;
  stages: AgentStage[];
  status: AgentItem['status'];
  priority: 'P0' | 'P1' | 'P2';
  triggerTypes: string[];
  systemPrompt: string;
  promptTemplate: string;
  model: string;
  temperature: number;
  maxTokens: number;
  skillIds: number[];
  triggers: AgentTriggerRule[];
  inputSchema: string;
  outputSchema: string;
}

const emptyDraft: DraftAgent = {
  name: '', code: '', category: '临床药学核心', description: '',
  stages: ['inpatient'], status: 'draft', priority: 'P1',
  triggerTypes: ['manual'],
  systemPrompt: '', promptTemplate: '',
  model: 'Qwen2.5-32B-Instruct', temperature: 0.3, maxTokens: 2048,
  skillIds: [], triggers: [],
  inputSchema: '{\n  "type": "object",\n  "properties": {}\n}',
  outputSchema: '{\n  "type": "object",\n  "properties": {\n    "result": { "type": "string" }\n  }\n}',
};

function agentToDraft(a: AgentItem): DraftAgent {
  return {
    name: a.name,
    code: a.code,
    category: a.category,
    description: a.description ?? '',
    stages: a.stages,
    status: a.status,
    priority: a.priority ?? 'P1',
    triggerTypes: a.triggerTypes,
    systemPrompt: a.systemPrompt ?? '',
    promptTemplate: a.promptTemplate ?? '',
    model: a.model,
    temperature: a.temperature ?? 0.3,
    maxTokens: a.maxTokens ?? 2048,
    skillIds: (a.skills ?? []).map((s) => s.id),
    triggers: a.triggers ?? [],
    inputSchema: a.inputSchema ?? emptyDraft.inputSchema,
    outputSchema: a.outputSchema ?? emptyDraft.outputSchema,
  };
}

let _tseq = 9000;
const newTriggerId = () => `tr-${++_tseq}`;

export default function AgentEditor() {
  useHideChromeOnMount();
  const navigate = useNavigate();
  const { id } = useParams<{ id?: string }>();
  const isEdit = !!id && id !== 'new';
  const numericId = isEdit ? Number(id) : NaN;
  const { data: agentData } = useApiQuery(
    ['agent', numericId],
    () => agentApi.get(numericId),
    { enabled: isEdit && !Number.isNaN(numericId) },
  );
  const baseAgent = useMemo(
    () => agentData ?? (isEdit ? mockAgents.find((a) => String(a.id) === id) : undefined),
    [agentData, id, isEdit],
  );

  const saveMut = useApiMutation((vars: { id?: number; data: Parameters<typeof agentApi.create>[0] }) =>
    vars.id ? agentApi.update(vars.id, vars.data) : agentApi.create(vars.data),
  );

  const [draft, setDraft] = useState<DraftAgent>(
    baseAgent ? agentToDraft(baseAgent) : emptyDraft,
  );
  const [testOpen, setTestOpen] = useState(false);
  const [testInput, setTestInput] = useState('');
  const [testOutput, setTestOutput] = useState('');
  const [testRunning, setTestRunning] = useState(false);

  const update = <K extends keyof DraftAgent>(k: K, v: DraftAgent[K]) =>
    setDraft((d) => ({ ...d, [k]: v }));

  // ─── 占位符提取（{{xxx}}）──────────────────────────
  const placeholders = useMemo(() => {
    const re = /\{\{(\w+)\}\}/g;
    const set = new Set<string>();
    const all = `${draft.systemPrompt}\n${draft.promptTemplate}`;
    let m;
    while ((m = re.exec(all)) !== null) set.add(m[1]);
    return Array.from(set);
  }, [draft.systemPrompt, draft.promptTemplate]);

  // ─── 估算：耗时/Token/成本 ─────────────────────────
  const estimate = useMemo(() => {
    const promptLen = (draft.systemPrompt.length + draft.promptTemplate.length) / 2;
    const estTokens = Math.round(promptLen + draft.maxTokens * 0.6);
    const sec = Math.max(1.2, estTokens / 350);
    const cost = (estTokens / 1000) * 0.02; // 模拟 ¥0.02/1K
    return {
      seconds: sec.toFixed(1),
      tokens: estTokens,
      cost: cost.toFixed(3),
    };
  }, [draft.systemPrompt, draft.promptTemplate, draft.maxTokens]);

  // ─── trigger 增删改 ────────────────────────────────
  const addTrigger = () => {
    setDraft((d) => ({
      ...d,
      triggers: [...d.triggers, { id: newTriggerId(), type: 'manual', description: '人工触发', enabled: true }],
    }));
  };
  const removeTrigger = (tid: string) => {
    setDraft((d) => ({ ...d, triggers: d.triggers.filter((t) => t.id !== tid) }));
  };
  const updateTrigger = (tid: string, patch: Partial<AgentTriggerRule>) => {
    setDraft((d) => ({
      ...d,
      triggers: d.triggers.map((t) => (t.id === tid ? { ...t, ...patch } : t)),
    }));
  };

  const buildPayload = (status: AgentItem['status']) => ({
    name: draft.name,
    code: draft.code,
    category: draft.category,
    description: draft.description,
    stages: draft.stages,
    promptTemplate: draft.promptTemplate,
    systemPrompt: draft.systemPrompt,
    model: draft.model,
    temperature: draft.temperature,
    maxTokens: draft.maxTokens,
    inputSchema: draft.inputSchema,
    outputSchema: draft.outputSchema,
    triggers: draft.triggers,
    triggerTypes: Array.from(new Set(draft.triggers.map((t) => t.type))),
    toolCount: draft.skillIds.length,
    status,
  });

  const handleSaveDraft = () => {
    if (!draft.name.trim()) {
      message.warning('请填写智能体名称');
      return;
    }
    saveMut.mutate(
      { id: isEdit && !Number.isNaN(numericId) ? numericId : undefined, data: buildPayload('draft') },
      {
        onSuccess: () => message.success(isEdit ? '已保存为新草稿版本' : '草稿已保存'),
        onError: () => message.error('保存失败'),
      },
    );
  };

  const handlePublish = () => {
    if (!draft.name.trim()) {
      message.warning('请填写智能体名称');
      return;
    }
    Modal.confirm({
      title: '确认发布？',
      content: '发布后将创建新版本，并按当前触发规则启用。',
      okText: '发布', cancelText: '取消',
      onOk: () => {
        saveMut.mutate(
          { id: isEdit && !Number.isNaN(numericId) ? numericId : undefined, data: buildPayload('active') },
          {
            onSuccess: (saved) => {
              message.success(isEdit ? '已发布新版本' : '智能体已创建并发布');
              navigate(saved?.id ? `/agents/${saved.id}` : (isEdit ? `/agents/${id}` : '/agents'));
            },
            onError: () => message.error('发布失败'),
          },
        );
      },
    });
  };

  const handleRunTest = () => {
    setTestRunning(true);
    setTestOutput('');
    setTimeout(() => {
      const sampleOutput = {
        risk_level: 'medium',
        findings: [
          { title: '剂量需按 eGFR 调整', detail: 'eGFR=42 时建议剂量减半', priority: 'P0' },
          { title: '存在 QT 延长风险叠加', detail: '与氟康唑联用时建议监测心电', priority: 'P1' },
        ],
        suggestion: '建议剂量调整为 250mg q12h，3 天后复查 eGFR',
        require_pharmacist_review: true,
      };
      setTestOutput(JSON.stringify(sampleOutput, null, 2));
      setTestRunning(false);
    }, 1200);
  };

  // ─── Render ────────────────────────────────────────
  return (
    <div style={{
      margin: -24, height: '100vh',
      display: 'flex', flexDirection: 'column',
      background: '#ffffff',
    }}>
      {/* ─── Top Bar ─── */}
      <div style={{
        flexShrink: 0, height: 52, padding: '0 20px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16,
        background: '#ffffff',
        boxShadow: '0 1px 0 rgba(15,23,42,0.04)',
      }}>
        <Space size={10}>
          <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate(isEdit ? `/agents/${id}` : '/agents')} />
          <div style={{ lineHeight: 1.3 }}>
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>
              {isEdit ? '编辑智能体' : '新建智能体'}
            </div>
            <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }}>
              {isEdit
                ? `${baseAgent?.name ?? '智能体'}`
                : (draft.name.trim() ? draft.name : '未命名智能体')}
            </h2>
          </div>
          {isEdit && baseAgent && (
            <Space size={6} style={{ marginLeft: 12 }}>
              <StatusPill tone="info">v{baseAgent.currentVersion}</StatusPill>
              <StatusPill tone="neutral">{baseAgent.category}</StatusPill>
            </Space>
          )}
        </Space>
        <Space size={6}>
          <Button icon={<ExperimentOutlined />} onClick={() => setTestOpen(true)}>测试运行</Button>
          <Button onClick={() => navigate(isEdit ? `/agents/${id}` : '/agents')}>取消</Button>
          <Button icon={<SaveOutlined />} onClick={handleSaveDraft}>保存草稿</Button>
          <Button type="primary" icon={<RocketOutlined />} onClick={handlePublish}>发布</Button>
        </Space>
      </div>

      {/* ─── Body ─── */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        {/* 左主区 */}
        <div style={{ flex: 1, overflow: 'auto', padding: '20px 24px', background: '#fafafa' }}>
          {/* 基本信息 */}
          <SectionBox title="基本信息" subtitle="名称 / 描述 / 类别 / 阶段 / 优先级">
            <Row2>
              <Field label="名称" required>
                <Input value={draft.name} onChange={(e) => update('name', e.target.value)} placeholder="如：药学查房" />
              </Field>
              <Field label="标识 Code" required>
                <Input
                  value={draft.code}
                  onChange={(e) => update('code', e.target.value)}
                  placeholder="如：pharmacy_round"
                  style={{ fontFamily: "'JetBrains Mono', monospace" }}
                />
              </Field>
            </Row2>
            <Field label="描述">
              <TextArea
                value={draft.description}
                onChange={(e) => update('description', e.target.value)}
                rows={2}
                placeholder="简要说明智能体职责（1-2 句）"
              />
            </Field>
            <Row2>
              <Field label="业务类别">
                <Select
                  value={draft.category}
                  onChange={(v) => update('category', v)}
                  options={categoryOptions.map((c) => ({ value: c, label: c }))}
                  style={{ width: '100%' }}
                />
              </Field>
              <Field label="优先级">
                <Select
                  value={draft.priority}
                  onChange={(v) => update('priority', v)}
                  options={[
                    { value: 'P0', label: 'P0 · 核心' },
                    { value: 'P1', label: 'P1 · 重要' },
                    { value: 'P2', label: 'P2 · 普通' },
                  ]}
                  style={{ width: '100%' }}
                />
              </Field>
            </Row2>
            <Field label="所属阶段（多选）">
              <Select
                mode="multiple"
                value={draft.stages}
                onChange={(v) => update('stages', v as AgentStage[])}
                options={Object.entries(stageInfo).map(([k, v]) => ({ value: k, label: v.label }))}
                style={{ width: '100%', maxWidth: 480 }}
              />
            </Field>
          </SectionBox>

          {/* Prompt 配置 */}
          <SectionBox title="Prompt 配置" subtitle="系统 Prompt + 用户 Prompt 模板">
            <Field label="系统 Prompt">
              <TextArea
                value={draft.systemPrompt}
                onChange={(e) => update('systemPrompt', e.target.value)}
                rows={8}
                placeholder="定义智能体的角色 / 边界 / 输出要求..."
                style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12 }}
              />
            </Field>
            <Field label="用户 Prompt 模板">
              <TextArea
                value={draft.promptTemplate}
                onChange={(e) => update('promptTemplate', e.target.value)}
                rows={10}
                placeholder="使用 {{占位符}} 表示运行时填充的字段，如 {{patientName}}, {{eGFR}}"
                style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12 }}
              />
            </Field>
            {placeholders.length > 0 && (
              <div style={{
                marginTop: 4,
                padding: '8px 12px',
                background: '#eff6ff',
                border: '1px solid rgba(37,99,235,0.16)',
                borderRadius: 6,
              }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: '#1e40af', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 6 }}>
                  检测到 {placeholders.length} 个占位符
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {placeholders.map((p) => (
                    <code key={p} style={{
                      fontFamily: "'JetBrains Mono'", fontSize: 11,
                      padding: '2px 6px', background: '#ffffff', border: '1px solid #bfdbfe',
                      color: '#2563eb', borderRadius: 3,
                    }}>{`{{${p}}}`}</code>
                  ))}
                </div>
              </div>
            )}
          </SectionBox>

          {/* 模型与工具 */}
          <SectionBox title="模型与工具" subtitle="LLM 选择 / 关联 Skill / 模型参数">
            <Field label="LLM 模型">
              <Select
                value={draft.model}
                onChange={(v) => update('model', v)}
                options={modelOptions.map((m) => ({ value: m.value, label: m.label }))}
                style={{ width: '100%', maxWidth: 480 }}
              />
            </Field>
            <Row2>
              <Field label={`Temperature · ${draft.temperature.toFixed(2)}`}>
                <Slider
                  min={0} max={1} step={0.05}
                  value={draft.temperature}
                  onChange={(v) => update('temperature', v)}
                />
              </Field>
              <Field label="Max Tokens">
                <InputNumber
                  value={draft.maxTokens}
                  onChange={(v) => update('maxTokens', typeof v === 'number' ? v : 2048)}
                  min={256} max={8192} step={256}
                  style={{ width: '100%' }}
                />
              </Field>
            </Row2>
            <Field label="关联 Skill / 工具">
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 6 }}>
                {skillPool.map((s) => {
                  const checked = draft.skillIds.includes(s.id);
                  return (
                    <label
                      key={s.id}
                      style={{
                        display: 'flex', alignItems: 'flex-start', gap: 8,
                        padding: '8px 10px',
                        border: '1px solid ' + (checked ? 'rgba(37,99,235,0.4)' : 'rgba(9,9,11,0.08)'),
                        background: checked ? '#eff6ff' : '#ffffff',
                        borderRadius: 6, cursor: 'pointer',
                      }}
                    >
                      <Checkbox
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) update('skillIds', [...draft.skillIds, s.id]);
                          else update('skillIds', draft.skillIds.filter((x) => x !== s.id));
                        }}
                        style={{ marginTop: 2 }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ fontSize: 13, fontWeight: 500, color: '#09090b' }}>{s.name}</span>
                          <StatusPill tone={s.type === 'rag' ? 'info' : s.type === 'external_api' ? 'warning' : 'accent'}>
                            {s.type}
                          </StatusPill>
                        </div>
                        <div style={{ fontSize: 11, color: '#71717a', marginTop: 2 }}>{s.description}</div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </Field>
          </SectionBox>

          {/* 触发规则 */}
          <SectionBox
            title="触发规则"
            subtitle="何时运行此智能体"
            action={
              <Button size="small" icon={<PlusOutlined />} onClick={addTrigger}>添加触发规则</Button>
            }
          >
            <Field label="允许的触发类型">
              <Select
                mode="multiple"
                value={draft.triggerTypes}
                onChange={(v) => update('triggerTypes', v)}
                options={triggerTypeOptions}
                style={{ width: '100%', maxWidth: 480 }}
              />
            </Field>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {draft.triggers.length === 0 && (
                <div style={{
                  padding: '16px',
                  textAlign: 'center', color: '#a1a1aa', fontSize: 12,
                  border: '1px dashed rgba(9,9,11,0.12)', borderRadius: 6,
                  background: '#fafaf9',
                }}>
                  暂无具体触发规则。点击右上"添加触发规则"。
                </div>
              )}
              {draft.triggers.map((t) => (
                <div key={t.id} style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  padding: '8px 10px',
                  background: '#ffffff',
                  border: '1px solid rgba(9,9,11,0.08)', borderRadius: 6,
                }}>
                  <Select
                    size="small"
                    value={t.type}
                    onChange={(v) => updateTrigger(t.id, { type: v })}
                    style={{ width: 110 }}
                    options={[
                      { value: 'event',  label: '事件' },
                      { value: 'cron',   label: '定时' },
                      { value: 'cohort', label: '群组' },
                      { value: 'manual', label: '人工' },
                    ]}
                  />
                  <Input
                    size="small"
                    value={t.description}
                    onChange={(e) => updateTrigger(t.id, { description: e.target.value })}
                    placeholder="描述"
                    style={{ flex: 1 }}
                  />
                  <Input
                    size="small"
                    value={t.detail ?? ''}
                    onChange={(e) => updateTrigger(t.id, { detail: e.target.value })}
                    placeholder={
                      t.type === 'cron' ? 'cron 表达式 0 0 6 * * ?' :
                      t.type === 'event' ? '事件名 medication_order_created' :
                      t.type === 'cohort' ? '群组 code cohort:icu' : ''
                    }
                    style={{ width: 220, fontFamily: "'JetBrains Mono'", fontSize: 11 }}
                  />
                  <Checkbox
                    checked={t.enabled}
                    onChange={(e) => updateTrigger(t.id, { enabled: e.target.checked })}
                  >
                    <span style={{ fontSize: 12 }}>启用</span>
                  </Checkbox>
                  <Tooltip title="删除">
                    <Button size="small" type="text" icon={<DeleteOutlined />} onClick={() => removeTrigger(t.id)} />
                  </Tooltip>
                </div>
              ))}
            </div>
          </SectionBox>

          {/* 输入输出 Schema */}
          <SectionBox title="输入输出 Schema" subtitle="可选：约束输入字段 + 输出 JSON Schema">
            <Field label="Input Schema (JSON Schema)">
              <TextArea
                value={draft.inputSchema}
                onChange={(e) => update('inputSchema', e.target.value)}
                rows={8}
                style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12 }}
              />
            </Field>
            <Field label="Output Schema (JSON Schema)">
              <TextArea
                value={draft.outputSchema}
                onChange={(e) => update('outputSchema', e.target.value)}
                rows={10}
                style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12 }}
              />
            </Field>
          </SectionBox>

          <div style={{ height: 40 }} />
        </div>

        {/* 右栏 预览 */}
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
            }}>
              实时预览
            </div>
            <div style={{ fontSize: 12, color: '#94a3b8' }}>编辑左侧时即时刷新（mock）</div>
          </div>

          {/* 当前配置 */}
          <Surface padding={14}>
            <div style={{
              fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
              textTransform: 'uppercase', color: '#71717a', marginBottom: 10,
            }}>当前配置</div>
            <KV k="名称" v={draft.name || '—'} />
            <KV k="类别" v={draft.category} />
            <KV k="优先级" v={draft.priority} />
            <KV k="阶段" v={draft.stages.map((s) => stageInfo[s].label).join(' / ') || '—'} />
            <KV k="模型" v={draft.model} mono />
            <KV k="Temperature" v={draft.temperature.toFixed(2)} mono />
            <KV k="Max Tokens" v={String(draft.maxTokens)} mono />
            <KV k="关联工具" v={`${draft.skillIds.length} 个`} />
            <KV k="触发规则" v={`${draft.triggers.length} 条`} />
            <KV k="占位符" v={`${placeholders.length} 个`} />
          </Surface>

          {/* 指标预估 */}
          <div>
            <div style={{
              fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
              textTransform: 'uppercase', color: '#71717a', marginBottom: 8,
            }}>指标预估（单次调用）</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
              <EstCard label="耗时" value={`~${estimate.seconds}s`} color="#2563eb" />
              <EstCard label="Tokens" value={`~${(estimate.tokens / 1000).toFixed(1)}K`} color="#0f172a" />
              <EstCard label="成本" value={`¥${estimate.cost}`} color="#16a34a" />
            </div>
          </div>

          {/* 测试运行 */}
          <div>
            <div style={{
              fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
              textTransform: 'uppercase', color: '#71717a', marginBottom: 8,
            }}>测试运行</div>
            <Button block icon={<ExperimentOutlined />} onClick={() => setTestOpen(true)}>
              模拟输入并运行
            </Button>
            <div style={{ fontSize: 11, color: '#a1a1aa', marginTop: 6, lineHeight: 1.5 }}>
              用 mock 数据快速验证 prompt 是否能产出符合 schema 的输出。
            </div>
          </div>
        </div>
      </div>

      {/* ─── Test Modal ─── */}
      <Modal
        title="测试运行"
        open={testOpen}
        onCancel={() => { setTestOpen(false); setTestInput(''); setTestOutput(''); }}
        footer={[
          <Button key="close" onClick={() => setTestOpen(false)}>关闭</Button>,
          <Button key="run" type="primary" loading={testRunning} icon={<ExperimentOutlined />} onClick={handleRunTest}>
            {testRunning ? '运行中...' : '运行'}
          </Button>,
        ]}
        width={720}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 500, color: '#475569', marginBottom: 6 }}>
              测试输入（JSON）
            </div>
            <TextArea
              value={testInput}
              onChange={(e) => setTestInput(e.target.value)}
              rows={6}
              placeholder={`{\n  "patientName": "张三",\n  "patientAge": 68,\n  "eGFR": 42,\n  "currentMedications": ["头孢曲松 2g qd", "华法林 3mg qd"]\n}`}
              style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12 }}
            />
          </div>
          <div>
            <div style={{ fontSize: 12, fontWeight: 500, color: '#475569', marginBottom: 6, display: 'flex', justifyContent: 'space-between' }}>
              <span>输出（mock）</span>
              {testOutput && <StatusPill tone="success" dot>符合 schema</StatusPill>}
            </div>
            <pre style={{
              margin: 0,
              padding: 12,
              background: '#0f172a',
              color: '#e2e8f0',
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: 12, lineHeight: 1.55,
              borderRadius: 6,
              minHeight: 180,
              maxHeight: 320,
              overflow: 'auto',
              whiteSpace: 'pre-wrap',
            }}>
              {testRunning ? '运行中...' : (testOutput || '（点击下方"运行"查看 mock 输出）')}
            </pre>
          </div>
        </div>
      </Modal>
    </div>
  );
}

// ─── 局部小组件 ───────────────────────────────────────
function SectionBox({ title, subtitle, action, children }: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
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
  label: string;
  required?: boolean;
  children: React.ReactNode;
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

function EstCard({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div style={{
      padding: 10, background: '#fafaf9', borderRadius: 6,
      border: '1px solid rgba(9,9,11,0.06)',
    }}>
      <div style={{ fontSize: 10, color: '#94a3b8', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
        {label}
      </div>
      <div style={{
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: 16, fontWeight: 600, color, marginTop: 4,
        fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.01em',
      }}>{value}</div>
    </div>
  );
}
