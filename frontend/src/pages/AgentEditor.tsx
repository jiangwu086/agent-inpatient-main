// 智能体编辑器 / 新建器（/agents/new + /agents/:id/edit）
import * as React from 'react';
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Button, Input, InputNumber, Select, Slider, Space, Checkbox, Modal, message, Tooltip, Alert,
} from 'antd';
import {
  ArrowLeftOutlined, ExperimentOutlined, RocketOutlined, SaveOutlined,
  PlusOutlined, DeleteOutlined,
} from '@ant-design/icons';
import { useHideChromeOnMount } from '@/stores/ui';
import { stageInfo } from '@/mock/agents';  // 仅保留 stage UI 元信息（静态枚举显示用）
import { Surface, StatusPill } from '@/components/ui';
import { useApiQuery, useApiMutation } from '@/hooks/useApi';
import { agentApi } from '@/api/agent';
import { promptApi } from '@/api/prompt';
import type {
  AgentItem, AgentStage, AgentSkill, AgentTriggerRule, PromptTemplateItem,
} from '@/types';

const { TextArea } = Input;

const skillPool: AgentSkill[] = [];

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

const triggerOptions: Array<{ value: AgentTriggerRule['type']; label: string; detailLabel: string; placeholder: string; help: string }> = [
  {
    value: 'cron',
    label: '定时',
    detailLabel: 'Cron 表达式',
    placeholder: '例如 0 0 6 * * ?',
    help: '按固定时间自动运行，适合每日审方、固定时间巡查、周期性报告。',
  },
  {
    value: 'event',
    label: '事件',
    detailLabel: '事件名',
    placeholder: '例如 medication_order_created',
    help: '当 HIS/CDR 产生指定事件时运行，适合新医嘱、新检验、出院带药等实时场景。',
  },
  {
    value: 'cohort',
    label: '群组',
    detailLabel: '群组 code',
    placeholder: '例如 cohort:icu 或 cohort:antibiotic',
    help: '对指定患者群组批量运行，适合 ICU、高危药、抗菌药等人群监测。',
  },
  {
    value: 'manual',
    label: '人工',
    detailLabel: '无需配置',
    placeholder: '无需填写，用户手动点击运行',
    help: '不自动调度，只能由药师或管理员手动触发。',
  },
];

const schemaExamples = {
  input: '{\n  "type": "object",\n  "required": ["patient", "medications"],\n  "properties": {\n    "patient": {\n      "type": "object",\n      "properties": {\n        "id": { "type": "string" },\n        "name": { "type": "string" },\n        "age": { "type": "number" },\n        "egfr": { "type": "number" }\n      }\n    },\n    "medications": {\n      "type": "array",\n      "items": { "type": "object" }\n    }\n  }\n}',
  output: '{\n  "type": "object",\n  "required": ["riskLevel", "suggestion"],\n  "properties": {\n    "riskLevel": {\n      "type": "string",\n      "enum": ["high", "medium", "low", "normal"]\n    },\n    "findings": {\n      "type": "array",\n      "items": {\n        "type": "object",\n        "properties": {\n          "title": { "type": "string" },\n          "detail": { "type": "string" },\n          "priority": { "type": "string" }\n        }\n      }\n    },\n    "suggestion": { "type": "string" },\n    "requirePharmacistReview": { "type": "boolean" }\n  }\n}',
};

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
  promptTemplateId?: string | number;
  promptVersion?: number;
  promptOverride: boolean;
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
  promptTemplateId: undefined, promptVersion: undefined, promptOverride: false,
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
    promptTemplateId: undefined,
    promptVersion: undefined,
    promptOverride: false,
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

function triggerDesc(t: AgentTriggerRule['type']) {
  return triggerOptions.find((o) => o.value === t)?.label + '触发';
}

function triggerMeta(t: AgentTriggerRule['type']) {
  return triggerOptions.find((o) => o.value === t) ?? triggerOptions[3];
}

export default function AgentEditor() {
  useHideChromeOnMount();
  const navigate = useNavigate();
  const { id } = useParams<{ id?: string }>();
  const isEdit = !!id && id !== 'new';
  const numericId = isEdit ? String(id) : '';
  const { data: agentData } = useApiQuery(
    ['agent', numericId],
    () => agentApi.get(numericId as any),
    { enabled: isEdit && !!numericId },
  );
  const baseAgent = agentData;
  const { data: promptTemplatesData } = useApiQuery(['prompt-template', 'list'], () => promptApi.list({ size: 200 }));
  const promptTemplates: PromptTemplateItem[] = promptTemplatesData ?? [];

  const saveMut = useApiMutation((vars: { id?: number; data: Parameters<typeof agentApi.create>[0] }) =>
    vars.id ? agentApi.update(vars.id, vars.data) : agentApi.create(vars.data),
  );

  const [draft, setDraft] = useState<DraftAgent>(
    baseAgent ? agentToDraft(baseAgent) : emptyDraft,
  );
  // 编辑模式下 API 异步返回，必须在 baseAgent 到位后同步 draft，
  // 否则 useState 初始值是 emptyDraft，表单一直空（"名称 —" bug）
  React.useEffect(() => {
    if (baseAgent && isEdit) setDraft(agentToDraft(baseAgent));
  }, [baseAgent, isEdit]);
  const [testOpen, setTestOpen] = useState(false);
  const [testInput, setTestInput] = useState('');
  const [testOutput, setTestOutput] = useState('');
  const [testRunning, setTestRunning] = useState(false);

  const update = <K extends keyof DraftAgent>(k: K, v: DraftAgent[K]) =>
    setDraft((d) => ({ ...d, [k]: v }));

  const selectedPrompt = useMemo(
    () => promptTemplates.find((p) => String(p.id) === String(draft.promptTemplateId)),
    [draft.promptTemplateId, promptTemplates],
  );
  const selectedPromptVersion = useMemo(() => {
    if (!selectedPrompt) return undefined;
    return selectedPrompt.versions.find((v) => v.version === draft.promptVersion)
      ?? selectedPrompt.versions.find((v) => v.status === 'active')
      ?? selectedPrompt.versions[0];
  }, [draft.promptVersion, selectedPrompt]);

  const applyPromptTemplate = (templateId?: string | number, version?: number) => {
    const tpl = promptTemplates.find((p) => String(p.id) === String(templateId));
    const ver = tpl
      ? (tpl.versions.find((v) => v.version === version)
          ?? tpl.versions.find((v) => v.status === 'active')
          ?? tpl.versions[0])
      : undefined;
    setDraft((d) => ({
      ...d,
      promptTemplateId: tpl?.id,
      promptVersion: ver?.version,
      promptOverride: false,
      systemPrompt: ver?.systemPrompt ?? '',
      promptTemplate: ver?.content ?? '',
    }));
  };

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
      triggers: [...d.triggers, { id: newTriggerId(), type: 'manual', description: triggerDesc('manual'), enabled: true }],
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

  const persistAgent = async (status: AgentItem['status']) => {
    const saved = isEdit && numericId
      ? await agentApi.update(Number(numericId), buildPayload(status))
      : await agentApi.create(buildPayload(status));
    const version = await agentApi.createVersion(saved.id, {
      model: draft.model,
      temperature: draft.temperature,
      maxTokens: draft.maxTokens,
      promptTemplateId: draft.promptTemplateId,
      promptInline: `${draft.systemPrompt}\n\n${draft.promptTemplate}`.trim(),
      inputSchemaJson: draft.inputSchema,
      outputSchemaJson: draft.outputSchema,
      toolsJson: JSON.stringify({ skillIds: draft.skillIds }),
      changeNote: draft.promptTemplateId
        ? `使用 Prompt 模板：${selectedPrompt?.name ?? draft.promptTemplateId} v${draft.promptVersion ?? ''}`
        : '手动编辑 Prompt',
    });
    if (status === 'active') {
      await agentApi.publishVersion(saved.id, Number(version.version));
    }
    return saved;
  };

  const handleSaveDraft = () => {
    if (!draft.name.trim()) {
      message.warning('请填写智能体名称');
      return;
    }
    persistAgent('draft')
      .then(() => message.success(isEdit ? '已保存为新草稿版本' : '草稿已保存'))
      .catch(() => message.error('保存失败'));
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
        return persistAgent('active')
          .then((saved) => {
            message.success(isEdit ? '已发布新版本' : '智能体已创建并发布');
            navigate(saved?.id ? `/agents/${saved.id}` : (isEdit ? `/agents/${id}` : '/agents'));
          })
          .catch(() => message.error('发布失败'));
      },
    });
  };

  const handleRunTest = () => {
    setTestRunning(false);
    setTestOutput('编辑态不提供本地模拟输出。请先发布智能体，再在详情页用真实患者和后端运行链路执行。');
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
          <SectionBox title="Prompt 配置" subtitle="优先选择模板版本；必要时开启覆盖编辑">
            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 12 }}
              message="推荐用法：选择模板和版本，智能体保存时会记录模板引用"
              description="系统 Prompt 定义角色、边界和输出规范；用户 Prompt 模板定义运行时要填入的患者、医嘱、检验等变量。只有需要在当前智能体上做局部改动时，才开启覆盖编辑。"
            />
            <Row2>
              <Field label="Prompt 模板">
                <Select
                  showSearch
                  allowClear
                  value={draft.promptTemplateId}
                  placeholder="选择模板"
                  optionFilterProp="label"
                  onChange={(v) => applyPromptTemplate(v)}
                  options={promptTemplates.map((p) => ({
                    value: p.id,
                    label: `${p.name} · ${p.category} · v${p.currentVersion}`,
                  }))}
                  style={{ width: '100%' }}
                />
              </Field>
              <Field label="模板版本">
                <Select
                  disabled={!selectedPrompt}
                  value={draft.promptVersion}
                  placeholder="选择版本"
                  onChange={(v) => applyPromptTemplate(draft.promptTemplateId, v)}
                  options={(selectedPrompt?.versions ?? []).map((v) => ({
                    value: v.version,
                    label: `v${v.version} · ${v.status}`,
                  }))}
                  style={{ width: '100%' }}
                />
              </Field>
            </Row2>
            {selectedPrompt && (
              <div style={{
                marginBottom: 12, padding: '8px 10px', border: '1px solid rgba(37,99,235,0.16)',
                background: '#eff6ff', borderRadius: 6, fontSize: 12, color: '#1e40af', lineHeight: 1.6,
              }}>
                <strong>{selectedPrompt.name}</strong>
                <span style={{ marginLeft: 8, color: '#64748b' }}>{selectedPrompt.description}</span>
                <Checkbox
                  checked={draft.promptOverride}
                  onChange={(e) => update('promptOverride', e.target.checked)}
                  style={{ float: 'right' }}
                >
                  <span style={{ fontSize: 12 }}>覆盖编辑</span>
                </Checkbox>
              </div>
            )}
            <PromptUsageCards override={draft.promptOverride} selected={!!selectedPrompt} />
            <Field label="系统 Prompt">
              <TextArea
                value={draft.systemPrompt}
                onChange={(e) => update('systemPrompt', e.target.value)}
                disabled={!!selectedPrompt && !draft.promptOverride}
                rows={8}
                placeholder="定义智能体的角色 / 边界 / 输出要求..."
                style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12 }}
              />
            </Field>
            <Field label="用户 Prompt 模板">
              <TextArea
                value={draft.promptTemplate}
                onChange={(e) => update('promptTemplate', e.target.value)}
                disabled={!!selectedPrompt && !draft.promptOverride}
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
                  {(() => {
                    const meta = triggerMeta(t.type);
                    return (
                      <>
                  <Select
                    size="small"
                    value={t.type}
                    onChange={(v) => updateTrigger(t.id, {
                      type: v,
                      description: triggerDesc(v),
                      detail: v === 'manual' ? '' : t.detail,
                    })}
                    style={{ width: 110 }}
                    options={triggerOptions.map((o) => ({ value: o.value, label: o.label }))}
                  />
                  <Input
                    size="small"
                    value={t.description}
                    onChange={(e) => updateTrigger(t.id, { description: e.target.value })}
                    placeholder="规则名称"
                    style={{ flex: 1 }}
                  />
                  <Input
                    size="small"
                    value={t.detail ?? ''}
                    onChange={(e) => updateTrigger(t.id, { detail: e.target.value })}
                    placeholder={`${meta.detailLabel}：${meta.placeholder}`}
                    disabled={t.type === 'manual'}
                    style={{ width: 220, fontFamily: "'JetBrains Mono'", fontSize: 11 }}
                  />
                      </>
                    );
                  })()}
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
            <TriggerHelp triggers={draft.triggers} />
          </SectionBox>

          {/* 输入输出 Schema */}
          <SectionBox
            title="输入输出 Schema"
            subtitle="约束输入字段 + 输出 JSON 结构"
            action={
              <Space size={6}>
                <Button size="small" onClick={() => update('inputSchema', schemaExamples.input)}>填入输入示例</Button>
                <Button size="small" onClick={() => update('outputSchema', schemaExamples.output)}>填入输出示例</Button>
              </Space>
            }
          >
            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 12 }}
              message="Schema 用来让智能体输入可校验、输出可落库"
              description="Input Schema 约束运行时必须提供哪些字段；Output Schema 约束模型必须返回什么 JSON，方便写入审方、监护、报告等业务表。"
            />
            <SchemaUsageCards />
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
            <div style={{ fontSize: 12, color: '#94a3b8' }}>编辑左侧时即时刷新</div>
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
              查看运行入口
            </Button>
            <div style={{ fontSize: 11, color: '#a1a1aa', marginTop: 6, lineHeight: 1.5 }}>
              编辑态不执行本地模拟；发布后在详情页选择真实患者运行。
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
              <span>运行结果</span>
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
              {testRunning ? '运行中...' : (testOutput || '暂无真实运行结果')}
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

function PromptUsageCards({ selected, override }: { selected: boolean; override: boolean }) {
  const rows = [
    {
      title: 'Prompt 模板',
      body: '从模板库选择标准模板，适合大多数智能体。后续模板升级时，可以按版本追踪来源。',
    },
    {
      title: '模板版本',
      body: '选择 active 或历史版本。保存智能体版本时会记录当前模板版本，方便回滚和审计。',
    },
    {
      title: '覆盖编辑',
      body: '只在当前智能体需要局部差异时开启。开启后保存的是本智能体版本里的覆盖内容。',
    },
    {
      title: '占位符',
      body: '用 {{patient.name}}、{{drug}}、{{egfr}} 这类变量，运行时由患者档案、医嘱、检验结果填入。',
    },
  ];
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 8 }}>
        {rows.map((r) => (
          <div key={r.title} style={{
            padding: '8px 10px',
            background: '#f8fafc',
            border: '1px solid rgba(15,23,42,0.06)',
            borderRadius: 6,
            fontSize: 11,
            lineHeight: 1.55,
            color: '#64748b',
          }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: '#0f172a', marginBottom: 2 }}>{r.title}怎么用</div>
            <div>{r.body}</div>
          </div>
        ))}
      </div>
      {selected && !override && (
        <div style={{ marginTop: 8, fontSize: 11, color: '#16a34a' }}>
          当前使用模板内容，Prompt 正文已锁定；如需改动，请开启“覆盖编辑”。
        </div>
      )}
      {selected && override && (
        <div style={{ marginTop: 8, fontSize: 11, color: '#d97706' }}>
          当前处于覆盖编辑，保存后会形成智能体自己的 Prompt 版本。
        </div>
      )}
    </div>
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

function SchemaUsageCards() {
  const rows = [
    {
      title: 'Input Schema',
      body: '描述智能体运行时需要哪些输入。比如患者、诊断、医嘱、检验值；缺关键字段时可以提前拦截。',
    },
    {
      title: 'Output Schema',
      body: '描述模型必须返回的 JSON。比如风险等级、发现项、建议、是否需要药师复核。',
    },
    {
      title: '落库与报告',
      body: '输出字段稳定后，后端才能把结果写进审方任务、监护任务、报告正文和审计日志。',
    },
  ];
  return (
    <div style={{ marginBottom: 12, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 8 }}>
      {rows.map((r) => (
        <div key={r.title} style={{
          padding: '8px 10px',
          background: '#f8fafc',
          border: '1px solid rgba(15,23,42,0.06)',
          borderRadius: 6,
          fontSize: 11,
          lineHeight: 1.55,
          color: '#64748b',
        }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#0f172a', marginBottom: 2 }}>{r.title}怎么用</div>
          <div>{r.body}</div>
        </div>
      ))}
    </div>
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
