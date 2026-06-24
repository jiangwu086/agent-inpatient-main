// Skill 编辑器（/skills/new + /skills/:id/edit）
import { useMemo, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Button, Input, InputNumber, Select, Space, Radio, message, Modal,
} from 'antd';
import {
  ArrowLeftOutlined, SaveOutlined, RocketOutlined,
  SettingOutlined, BookOutlined, CloudOutlined, BellOutlined,
} from '@ant-design/icons';
import { useHideChromeOnMount } from '@/stores/ui';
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
  apiToken?: string;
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
  timeoutSeconds: number;
  retries: number;
  rateLimit: number;
  source: string;
  version: string;
  docUrl: string;
}

const emptyDraft: DraftSkill = {
  code: '', name: '', category: '药学计算', description: '',
  type: 'function_call',
  functionCode: undefined,
  apiUrl: '', apiMethod: 'POST', apiHeader: '', apiAuth: 'bearer', apiToken: '',
  knowledgeBase: undefined,
  webhookUrl: '', triggerEvent: 'order.created',
  inputSchema: '{\n  "type": "object",\n  "properties": {}\n}',
  outputSchema: '{\n  "type": "object",\n  "properties": {\n    "result": { "type": "string" }\n  }\n}',
  example: '{}',
  timeoutMs: 30000, timeoutSeconds: 300, retries: 2, rateLimit: 60,
  source: '外部 Skill 系统', version: 'v1.0', docUrl: '',
};

const ppiInputSchema = JSON.stringify({
  type: 'object',
  required: ['external_skill_id', 'input'],
  properties: {
    external_skill_id: { type: 'string', const: 'ppi_single.v1' },
    input: {
      type: 'object',
      required: ['records'],
      properties: {
        job_id: { type: 'string' },
        user_id: { type: 'string' },
        profile_codes: { type: 'array', items: { type: 'string' }, default: ['comprehensive'] },
        records: {
          type: 'array',
          minItems: 1,
          items: {
            type: 'object',
            required: ['record_id', 'drugs'],
            properties: {
              record_id: { type: 'string' },
              row_index: { type: ['number', 'string', 'null'] },
              prescription_no: { type: 'string' },
              patient: { type: 'object' },
              department: { type: 'string' },
              doctor_name: { type: 'string' },
              diagnosis: { type: 'array', items: { type: 'string' } },
              visit_type: { type: 'string' },
              drugs: {
                type: 'array',
                minItems: 1,
                items: {
                  type: 'object',
                  required: ['drug_name'],
                  properties: {
                    drug_id: { type: 'string' },
                    drug_name: { type: 'string' },
                    spec: { type: 'string' },
                    dose: { type: ['number', 'string'] },
                    dose_unit: { type: 'string' },
                    frequency: { type: 'string' },
                    freq_per_day: { type: 'number' },
                    route: { type: 'string' },
                    days: { type: ['number', 'string', 'null'] },
                    quantity: { type: 'string' },
                    raw_drug: { type: 'object' },
                  },
                },
              },
              raw_record: { type: 'object' },
            },
          },
        },
      },
    },
    options: {
      type: 'object',
      properties: {
        mode: { type: 'string', default: 'production' },
        client_reference_id: { type: 'string' },
      },
    },
  },
}, null, 2);

const ppiOutputSchema = JSON.stringify({
  type: 'object',
  required: ['external_run_id', 'external_skill_id', 'status', 'result'],
  properties: {
    external_run_id: { type: 'string' },
    external_skill_id: { type: 'string' },
    status: { type: 'string' },
    result: {
      type: 'object',
      required: ['result_schema_version', 'records'],
      properties: {
        result_schema_version: { type: 'string', const: 'record_findings_v1' },
        task_id: { type: 'string' },
        status: { type: 'string' },
        progress: { type: 'integer' },
        records: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              record_id: { type: 'string' },
              status: { type: 'string' },
              findings: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    finding_status: { type: 'string' },
                    dimension: { type: 'string' },
                    severity: { type: 'string' },
                    title: { type: 'string' },
                    conclusion: { type: 'string' },
                    trigger_reason: { type: 'string' },
                    action_recommendation: { type: ['string', 'object', 'array', 'null'] },
                    evidence: { type: 'array' },
                  },
                },
              },
            },
          },
        },
      },
    },
  },
}, null, 2);

const ppiExample = JSON.stringify({
  external_skill_id: 'ppi_single.v1',
  input: {
    job_id: 'platform-ppi-single-json-v1-case-001',
    user_id: 'hospital-platform-user-001',
    profile_codes: ['comprehensive'],
    records: [{
      record_id: 'rx-record-001',
      row_index: 1,
      prescription_no: '53416',
      patient: { id: 'c0983814', name: '患者姓名', gender: '女', age: 27 },
      department: '消化内科门诊',
      doctor_name: '医生姓名',
      diagnosis: ['食管炎'],
      visit_type: '门诊',
      drugs: [{
        drug_id: 'drug-001',
        drug_name: '艾司奥美拉唑肠溶胶囊',
        spec: '20mg',
        dose: 20,
        dose_unit: 'mg',
        frequency: 'qd',
        freq_per_day: 1,
        route: '口服',
        days: 14,
        quantity: '14',
        raw_drug: {},
      }],
      raw_record: {},
    }],
  },
  options: { mode: 'production', client_reference_id: 'platform-ppi-single-json-v1-case-001' },
}, null, 2);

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
    timeoutSeconds: s.timeoutSeconds ?? Math.ceil((s.timeoutMs ?? 300000) / 1000),
    retries: 2,
    rateLimit: 60,
    apiUrl: (s.type === 'external_api' || s.type === 'external_async_api') ? (s.endpointUrl ?? '') : '',
    apiMethod: 'POST',
    apiHeader: '',
    apiAuth: s.authMethod === 'apikey' ? 'api_key' : ((s.authMethod as DraftSkill['apiAuth']) ?? 'bearer'),
    apiToken: '',
    functionCode: s.type === 'function_call' ? registeredFunctions[0].code : undefined,
    knowledgeBase: s.type === 'rag' ? knowledgeBases[0].code : undefined,
    webhookUrl: s.type === 'webhook' ? 'https://hooks.example.com/skill' : '',
    triggerEvent: 'order.created',
    source: s.source ?? '外部 Skill 系统',
    version: s.version ?? 'v1.0',
    docUrl: s.docUrl ?? '',
  };
}

export default function SkillEditor() {
  useHideChromeOnMount();
  const navigate = useNavigate();
  const { id } = useParams<{ id?: string }>();
  const isEdit = !!id && id !== 'new';
  const { data: skillData } = useApiQuery(
    ['skill', id],
    () => skillApi.get(id!),
    { enabled: isEdit },
  );
  const baseSkill = skillData;

  const [draft, setDraft] = useState<DraftSkill>(
    baseSkill ? skillToDraft(baseSkill) : emptyDraft,
  );

  useEffect(() => {
    if (baseSkill) setDraft(skillToDraft(baseSkill));
  }, [baseSkill]);

  const update = <K extends keyof DraftSkill>(k: K, v: DraftSkill[K]) =>
    setDraft((d) => ({ ...d, [k]: v }));

  const saveMut = useApiMutation((vars: { id?: string | number; data: Parameters<typeof skillApi.create>[0] }) =>
    vars.id ? skillApi.update(vars.id, vars.data) : skillApi.create(vars.data),
  );

  const buildPayload = (): Parameters<typeof skillApi.create>[0] => {
    const endpointUrl = draft.type === 'webhook' ? draft.webhookUrl : draft.apiUrl;
    const authMethod = draft.apiAuth === 'api_key' ? 'apikey' : draft.apiAuth;
    return {
      code: draft.code,
      name: draft.name,
      category: draft.category,
      type: draft.type,
      description: draft.description,
      source: draft.source,
      version: draft.version,
      docUrl: draft.docUrl,
      invocationMode: draft.type === 'external_async_api' || draft.type === 'webhook' ? 'async' : 'sync',
      endpointUrl,
      authMethod,
      authRef: draft.apiToken?.trim() || undefined,
      inputSchema: draft.inputSchema,
      outputSchema: draft.outputSchema,
      example: draft.example,
      inputSchemaJson: draft.inputSchema,
      outputSchemaJson: draft.outputSchema,
      exampleJson: draft.example,
      timeoutMs: draft.timeoutMs,
      timeoutSeconds: draft.timeoutSeconds,
      retryCount: draft.retries,
    };
  };

  const applyPpiTemplate = () => {
    setDraft((d) => ({
      ...d,
      code: 'ppi_single.v1',
      name: 'PPI-Single 点评',
      category: '风险评估',
      type: 'external_async_api',
      description: '接收结构化处方 JSON，异步执行 PPI 合理用药点评，按处方记录返回 findings 结论、触发原因、建议动作与证据。',
      apiUrl: 'https://myclaw.chocwell.com/api/v1/external/skill-runs',
      apiMethod: 'POST',
      apiAuth: 'bearer',
      source: 'PPI-Single 外部 Skill 系统',
      version: '2026-05-22 rev.2',
      docUrl: '/Users/baiyumi/chocwell/药学/skill对接/3-ppi-single-external-api-contract-2026-05-22.md',
      inputSchema: ppiInputSchema,
      outputSchema: ppiOutputSchema,
      example: ppiExample,
      timeoutMs: 300000,
      timeoutSeconds: 300,
      retries: 0,
      rateLimit: 60,
    }));
    message.success('已套用 PPI-Single 外部 Skill 模板');
  };

  const handleSaveDraft = () => {
    if (!draft.name.trim() || !draft.code.trim()) {
      message.warning('请填写名称和编码');
      return;
    }
    saveMut.mutate(
      { id: isEdit ? id : undefined, data: buildPayload() },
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
          { id: isEdit ? id : undefined, data: buildPayload() },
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
        <SectionBox
          title="基本信息"
          subtitle="编码 / 名称 / 分类 / 描述 / 类型"
          action={!isEdit ? <Button size="small" onClick={applyPpiTemplate}>套用 PPI-Single 模板</Button> : undefined}
        >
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
                <Radio value="external_async_api"><CloudOutlined /> Async API</Radio>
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

          {(draft.type === 'external_api' || draft.type === 'external_async_api') && (
            <>
              <Row2>
                <Field label={draft.type === 'external_async_api' ? '创建任务 URL' : 'URL'} required>
                  <Input
                    value={draft.apiUrl}
                    onChange={(e) => update('apiUrl', e.target.value)}
                    placeholder={draft.type === 'external_async_api'
                      ? 'https://myclaw.chocwell.com/api/v1/external/skill-runs'
                      : 'https://api.example.com/v1/invoke'}
                    style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12 }}
                  />
                </Field>
                <Field label="Method">
                  <Select
                    value={draft.apiMethod}
                    onChange={(v) => update('apiMethod', v)}
                    disabled={draft.type === 'external_async_api'}
                    options={[
                      { value: 'GET', label: 'GET' }, { value: 'POST', label: 'POST' },
                      { value: 'PUT', label: 'PUT' }, { value: 'DELETE', label: 'DELETE' },
                    ]}
                    style={{ width: '100%' }}
                  />
                </Field>
              </Row2>
              <Row2>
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
                    style={{ width: '100%' }}
                  />
                </Field>
                <Field label={draft.apiAuth === 'basic' ? '凭据（user:password）' : 'Token / API Key'}>
                  <Input.Password
                    value={draft.apiToken}
                    onChange={(e) => update('apiToken', e.target.value)}
                    placeholder={draft.apiAuth === 'bearer' ? '<external-api-key>' : '留空表示不更新密钥'}
                  />
                </Field>
              </Row2>
              <Field label="Headers (一行一条 key: value)">
                <TextArea
                  value={draft.apiHeader}
                  onChange={(e) => update('apiHeader', e.target.value)}
                  rows={3}
                  placeholder={draft.type === 'external_async_api'
                    ? '异步外部 Skill 会自动添加 Content-Type 与 Idempotency-Key'
                    : 'Content-Type: application/json\nX-Tenant-Id: HOSPITAL-001'}
                  style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12 }}
                />
              </Field>
              {draft.type === 'external_async_api' && (
                <div style={{ marginTop: -6, marginBottom: 14, color: '#64748b', fontSize: 12, lineHeight: 1.7 }}>
                  调用时后端会先 POST 创建任务，读取 <code>external_run_id</code>，再 GET 同一 URL + <code>/{'{external_run_id}'}</code> 轮询到终态。
                </div>
              )}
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
            <Field label="轮询总超时 (秒)">
              <InputNumber
                value={draft.timeoutSeconds}
                onChange={(v) => update('timeoutSeconds', typeof v === 'number' ? v : 300)}
                min={5} max={1800} step={5}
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
          <Row2>
            <Field label="来源系统">
              <Input value={draft.source} onChange={(e) => update('source', e.target.value)} placeholder="如：PPI-Single 外部 Skill 系统" />
            </Field>
            <Field label="版本">
              <Input value={draft.version} onChange={(e) => update('version', e.target.value)} placeholder="如：2026-05-22 rev.2" />
            </Field>
          </Row2>
          <Field label="接口文档">
            <Input value={draft.docUrl} onChange={(e) => update('docUrl', e.target.value)} placeholder="接口文档 URL 或本地文档路径" />
          </Field>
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
