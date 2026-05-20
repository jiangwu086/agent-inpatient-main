// Skill 编辑器（/skills/new + /skills/:id/edit）
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Button, Input, InputNumber, Select, Space, Radio, message, Modal,
} from 'antd';
import {
  ArrowLeftOutlined, SaveOutlined, RocketOutlined,
  SettingOutlined, BookOutlined, CloudOutlined, BellOutlined,
} from '@ant-design/icons';
import { useHideChromeOnMount } from '@/stores/ui';
import { skillsLibrary as mockSkillsLibrary } from '@/mock';
import { Surface, StatusPill } from '@/components/ui';
import { useApiQuery, useApiMutation } from '@/hooks/useApi';
import { skillApi } from '@/api/skill';
import type { SkillItem } from '@/types';

const { TextArea } = Input;

const categoryOptions: SkillItem['category'][] = [
  '药学计算', '数据查询', '风险评估', '生成任务', '通知', '外部 API',
];

// 已注册函数 mock 池
const registeredFunctions = [
  { code: 'fn_drug_dictionary',  name: '药品字典查询' },
  { code: 'fn_lab_result',       name: '检验结果查询' },
  { code: 'fn_egfr_calc',        name: 'eGFR 计算' },
  { code: 'fn_dose_recommend',   name: '剂量推荐引擎' },
  { code: 'fn_pdf_render',       name: 'PDF 渲染' },
];

// 知识库 mock
const knowledgeBases = [
  { code: 'kb_antimicrobial_2024', name: '抗菌药物指南 2024' },
  { code: 'kb_cardio_2025',         name: '心血管指南 2025' },
  { code: 'kb_drug_label',          name: '药品说明书全集' },
  { code: 'kb_internal_sop',        name: '院内 SOP' },
];

// Webhook 触发事件 mock
const webhookEvents = [
  'order.created', 'order.signed', 'patient.admission', 'adr.reported', 'lab.critical',
];

// ─── State shape ────────────────────────────────────
interface DraftSkill {
  code: string;
  name: string;
  category: SkillItem['category'];
  description: string;
  type: SkillItem['type'];
  // function_call
  functionCode?: string;
  // external_api
  apiUrl?: string;
  apiMethod?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  apiHeader?: string;
  apiAuth?: 'none' | 'bearer' | 'basic' | 'api_key';
  // rag
  knowledgeBase?: string;
  // webhook
  webhookUrl?: string;
  triggerEvent?: string;
  // schema / example
  inputSchema: string;
  outputSchema: string;
  example: string;
  // 高级
  timeoutMs: number;
  retries: number;
  rateLimit: number;
}

const emptyDraft: DraftSkill = {
  code: '', name: '', category: '药学计算', description: '',
  type: 'function_call',
  functionCode: undefined,
  apiUrl: '', apiMethod: 'POST', apiHeader: '', apiAuth: 'bearer',
  knowledgeBase: undefined,
  webhookUrl: '', triggerEvent: 'order.created',
  inputSchema: '{\n  "type": "object",\n  "properties": {}\n}',
  outputSchema: '{\n  "type": "object",\n  "properties": {\n    "result": { "type": "string" }\n  }\n}',
  example: '{}',
  timeoutMs: 30000, retries: 2, rateLimit: 60,
};

function skillToDraft(s: SkillItem): DraftSkill {
  return {
    code: s.code,
    name: s.name,
    category: s.category,
    description: s.description,
    type: s.type,
    inputSchema: s.inputSchema ?? emptyDraft.inputSchema,
    outputSchema: s.outputSchema ?? emptyDraft.outputSchema,
    example: s.example ?? emptyDraft.example,
    timeoutMs: s.timeoutMs ?? 30000,
    retries: 2,
    rateLimit: 60,
    apiUrl: s.type === 'external_api' ? 'https://api.example.com/v1/invoke' : '',
    apiMethod: 'POST',
    apiHeader: '',
    apiAuth: 'bearer',
    functionCode: s.type === 'function_call' ? registeredFunctions[0].code : undefined,
    knowledgeBase: s.type === 'rag' ? knowledgeBases[0].code : undefined,
    webhookUrl: s.type === 'webhook' ? 'https://hooks.example.com/skill' : '',
    triggerEvent: 'order.created',
  };
}

export default function SkillEditor() {
  useHideChromeOnMount();
  const navigate = useNavigate();
  const { id } = useParams<{ id?: string }>();
  const isEdit = !!id && id !== 'new';
  const numericId = isEdit ? Number(id) : NaN;
  const { data: skillData } = useApiQuery(
    ['skill', numericId],
    () => skillApi.get(numericId),
    { enabled: isEdit && !Number.isNaN(numericId) },
  );
  const baseSkill = useMemo(
    () => skillData ?? (isEdit ? mockSkillsLibrary.find((s) => String(s.id) === id) : undefined),
    [skillData, id, isEdit],
  );

  const [draft, setDraft] = useState<DraftSkill>(
    baseSkill ? skillToDraft(baseSkill) : emptyDraft,
  );

  const update = <K extends keyof DraftSkill>(k: K, v: DraftSkill[K]) =>
    setDraft((d) => ({ ...d, [k]: v }));

  const saveMut = useApiMutation((vars: { id?: number; data: Parameters<typeof skillApi.create>[0] }) =>
    vars.id ? skillApi.update(vars.id, vars.data) : skillApi.create(vars.data),
  );

  const buildPayload = (): Parameters<typeof skillApi.create>[0] => ({
    code: draft.code,
    name: draft.name,
    category: draft.category,
    type: draft.type,
    description: draft.description,
    inputSchema: draft.inputSchema,
    outputSchema: draft.outputSchema,
    timeoutMs: draft.timeoutMs,
  });

  const handleSaveDraft = () => {
    if (!draft.name.trim() || !draft.code.trim()) {
      message.warning('请填写名称和编码');
      return;
    }
    saveMut.mutate(
      { id: isEdit && !Number.isNaN(numericId) ? numericId : undefined, data: buildPayload() },
      {
        onSuccess: () => message.success('草稿已保存'),
        onError: () => message.error('保存失败'),
      },
    );
  };

  const handlePublish = () => {
    if (!draft.name.trim() || !draft.code.trim()) {
      message.warning('请填写名称和编码');
      return;
    }
    Modal.confirm({
      title: '确认发布？',
      content: '发布后此本地 Skill 将可被智能体引用。',
      okText: '发布', cancelText: '取消',
      onOk: () => {
        saveMut.mutate(
          { id: isEdit && !Number.isNaN(numericId) ? numericId : undefined, data: buildPayload() },
          {
            onSuccess: (saved) => {
              message.success(isEdit ? '已发布新版本' : '本地 Skill 已创建并发布');
              navigate(saved?.id ? `/skills/${saved.id}` : (isEdit ? `/skills/${id}` : '/skills'));
            },
            onError: () => message.error('发布失败'),
          },
        );
      },
    });
  };

  return (
    <div style={{
      margin: -24, height: '100vh',
      display: 'flex', flexDirection: 'column',
      background: '#ffffff',
    }}>
      {/* Top Bar */}
      <div style={{
        flexShrink: 0, height: 52, padding: '0 20px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16,
        background: '#ffffff',
        boxShadow: '0 1px 0 rgba(15,23,42,0.04)',
      }}>
        <Space size={10}>
          <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate(isEdit ? `/skills/${id}` : '/skills')} />
          <div style={{ lineHeight: 1.3 }}>
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>
              {isEdit ? '编辑 Skill' : '新建本地 Skill'}
            </div>
            <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }}>
              {isEdit
                ? (baseSkill?.name ?? 'Skill')
                : (draft.name.trim() ? draft.name : '未命名 Skill')}
            </h2>
          </div>
          {isEdit && baseSkill && (
            <Space size={6} style={{ marginLeft: 12 }}>
              <StatusPill tone="info">{baseSkill.version}</StatusPill>
              <StatusPill tone="neutral">{baseSkill.category}</StatusPill>
            </Space>
          )}
          {!isEdit && (
            <div style={{
              marginLeft: 12, fontSize: 11, color: '#94a3b8', maxWidth: 420,
            }}>
              本地 Skill = 包装一个外部能力（已注册函数 / API / RAG / Webhook），使智能体可调用
            </div>
          )}
        </Space>
        <Space size={6}>
          <Button onClick={() => navigate(isEdit ? `/skills/${id}` : '/skills')}>取消</Button>
          <Button icon={<SaveOutlined />} onClick={handleSaveDraft}>保存草稿</Button>
          <Button type="primary" icon={<RocketOutlined />} onClick={handlePublish}>发布</Button>
        </Space>
      </div>

      {/* Body */}
      <div style={{ flex: 1, overflow: 'auto', padding: '20px 24px', background: '#fafafa' }}>
        {/* 基本信息 */}
        <SectionBox title="基本信息" subtitle="编码 / 名称 / 分类 / 描述 / 类型">
          <Row2>
            <Field label="编码（Code）" required>
              <Input
                value={draft.code}
                onChange={(e) => update('code', e.target.value)}
                placeholder="如：drug_lookup_local"
                style={{ fontFamily: "'JetBrains Mono', monospace" }}
              />
            </Field>
            <Field label="名称" required>
              <Input value={draft.name} onChange={(e) => update('name', e.target.value)} placeholder="如：药品信息查询（本地）" />
            </Field>
          </Row2>
          <Row2>
            <Field label="分类">
              <Select
                value={draft.category}
                onChange={(v) => update('category', v)}
                options={categoryOptions.map((c) => ({ value: c, label: c }))}
                style={{ width: '100%' }}
              />
            </Field>
            <Field label="类型">
              <Radio.Group value={draft.type} onChange={(e) => update('type', e.target.value)}>
                <Radio value="function_call"><SettingOutlined /> Function</Radio>
                <Radio value="rag"><BookOutlined /> RAG</Radio>
                <Radio value="external_api"><CloudOutlined /> External API</Radio>
                <Radio value="webhook"><BellOutlined /> Webhook</Radio>
              </Radio.Group>
            </Field>
          </Row2>
          <Field label="描述">
            <TextArea
              value={draft.description}
              onChange={(e) => update('description', e.target.value)}
              rows={2}
              placeholder="说明此 Skill 的能力 / 输入 / 输出 / 适用场景"
            />
          </Field>
        </SectionBox>

        {/* 接入信息 */}
        <SectionBox title="接入信息" subtitle="不同类型使用不同的接入方式">
          {draft.type === 'function_call' && (
            <Field label="已注册函数">
              <Select
                value={draft.functionCode}
                onChange={(v) => update('functionCode', v)}
                placeholder="选择一个已注册的内置函数"
                style={{ width: '100%', maxWidth: 480 }}
                options={registeredFunctions.map((f) => ({
                  value: f.code,
                  label: (
                    <span>
                      <span style={{ fontFamily: "'JetBrains Mono'", color: '#64748b' }}>{f.code}</span>
                      <span style={{ marginLeft: 8 }}>{f.name}</span>
                    </span>
                  ),
                }))}
              />
            </Field>
          )}

          {draft.type === 'external_api' && (
            <>
              <Row2>
                <Field label="URL" required>
                  <Input
                    value={draft.apiUrl}
                    onChange={(e) => update('apiUrl', e.target.value)}
                    placeholder="https://api.example.com/v1/invoke"
                    style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12 }}
                  />
                </Field>
                <Field label="Method">
                  <Select
                    value={draft.apiMethod}
                    onChange={(v) => update('apiMethod', v)}
                    options={[
                      { value: 'GET', label: 'GET' }, { value: 'POST', label: 'POST' },
                      { value: 'PUT', label: 'PUT' }, { value: 'DELETE', label: 'DELETE' },
                    ]}
                    style={{ width: '100%' }}
                  />
                </Field>
              </Row2>
              <Field label="Headers (一行一条 key: value)">
                <TextArea
                  value={draft.apiHeader}
                  onChange={(e) => update('apiHeader', e.target.value)}
                  rows={3}
                  placeholder={'Content-Type: application/json\nX-Tenant-Id: HOSPITAL-001'}
                  style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12 }}
                />
              </Field>
              <Field label="Auth">
                <Select
                  value={draft.apiAuth}
                  onChange={(v) => update('apiAuth', v)}
                  options={[
                    { value: 'none',    label: '无' },
                    { value: 'bearer',  label: 'Bearer Token' },
                    { value: 'basic',   label: 'Basic Auth' },
                    { value: 'api_key', label: 'API Key' },
                  ]}
                  style={{ width: 220 }}
                />
              </Field>
            </>
          )}

          {draft.type === 'rag' && (
            <Field label="关联知识库">
              <Select
                value={draft.knowledgeBase}
                onChange={(v) => update('knowledgeBase', v)}
                placeholder="选择已建好的知识库"
                style={{ width: '100%', maxWidth: 480 }}
                options={knowledgeBases.map((k) => ({
                  value: k.code,
                  label: (
                    <span>
                      <span style={{ fontFamily: "'JetBrains Mono'", color: '#64748b' }}>{k.code}</span>
                      <span style={{ marginLeft: 8 }}>{k.name}</span>
                    </span>
                  ),
                }))}
              />
            </Field>
          )}

          {draft.type === 'webhook' && (
            <>
              <Field label="Webhook URL" required>
                <Input
                  value={draft.webhookUrl}
                  onChange={(e) => update('webhookUrl', e.target.value)}
                  placeholder="https://hooks.example.com/skill"
                  style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12 }}
                />
              </Field>
              <Field label="触发事件">
                <Select
                  value={draft.triggerEvent}
                  onChange={(v) => update('triggerEvent', v)}
                  options={webhookEvents.map((e) => ({ value: e, label: e }))}
                  style={{ width: 280 }}
                />
              </Field>
            </>
          )}
        </SectionBox>

        {/* Schema */}
        <SectionBox title="输入 / 输出 Schema" subtitle="JSON Schema · 用于校验 LLM 调用此 Skill 时的参数和返回">
          <Row2>
            <Field label="Input Schema">
              <TextArea
                value={draft.inputSchema}
                onChange={(e) => update('inputSchema', e.target.value)}
                rows={10}
                style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12 }}
              />
            </Field>
            <Field label="Output Schema">
              <TextArea
                value={draft.outputSchema}
                onChange={(e) => update('outputSchema', e.target.value)}
                rows={10}
                style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12 }}
              />
            </Field>
          </Row2>
          <Field label="调用示例（JSON）">
            <TextArea
              value={draft.example}
              onChange={(e) => update('example', e.target.value)}
              rows={5}
              placeholder='{"drug": "华法林", "egfr": 28}'
              style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12 }}
            />
          </Field>
        </SectionBox>

        {/* 高级 */}
        <SectionBox title="高级" subtitle="超时 / 重试 / 速率限制">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14 }}>
            <Field label="超时 (ms)">
              <InputNumber
                value={draft.timeoutMs}
                onChange={(v) => update('timeoutMs', typeof v === 'number' ? v : 30000)}
                min={1000} max={600000} step={1000}
                style={{ width: '100%' }}
              />
            </Field>
            <Field label="重试次数">
              <InputNumber
                value={draft.retries}
                onChange={(v) => update('retries', typeof v === 'number' ? v : 0)}
                min={0} max={5}
                style={{ width: '100%' }}
              />
            </Field>
            <Field label="速率限制 (次/分钟)">
              <InputNumber
                value={draft.rateLimit}
                onChange={(v) => update('rateLimit', typeof v === 'number' ? v : 60)}
                min={1} max={10000}
                style={{ width: '100%' }}
              />
            </Field>
          </div>
        </SectionBox>

        <div style={{ height: 40 }} />
      </div>
    </div>
  );
}

// ─── 局部小组件 ─────────────────────────────────────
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
