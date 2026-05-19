import { Tabs, Form, Input, Select, Slider, Checkbox, InputNumber, Space, Button, Tag } from 'antd';
import { ArrowLeftOutlined, SaveOutlined, ExperimentOutlined, RocketOutlined, RollbackOutlined } from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { useHideChromeOnMount } from '@/stores/ui';
import { agents } from '@/mock';
import { stageInfo } from '@/mock/agents';
import { Surface, PageTitle, StatusPill, Section, KeyValue, HR } from '@/components/ui';

const { TextArea } = Input;

const versions = [
  { v: 3.2, date: '2026-05-15', author: '张药师', note: '加入剂量公式', current: true },
  { v: 3.1, date: '2026-04-22', author: '王主任', note: '增加 LOINC 字典引用' },
  { v: 3.0, date: '2026-03-10', author: '张药师', note: '完整重写，引入 RAG' },
  { v: 2.4, date: '2026-01-30', author: '王主任', note: '小调整' },
];

export default function AgentEditor() {
  useHideChromeOnMount();
  const { id } = useParams();
  const navigate = useNavigate();
  const agent = agents.find((a) => String(a.id) === id) ?? agents[0];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Space>
          <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/agents')}>智能体列表</Button>
        </Space>
        <Space>
          <Button icon={<ExperimentOutlined />}>测试</Button>
          <Button icon={<SaveOutlined />}>保存草稿</Button>
          <Button type="primary" icon={<RocketOutlined />}>发布</Button>
        </Space>
      </div>

      <PageTitle
        eyebrow={agent.category}
        title={agent.name}
        description={agent.description}
        action={
          <Space size={6}>
            <StatusPill tone="info">v{agent.currentVersion}</StatusPill>
            {agent.stages.map((s) => <StatusPill key={s} tone="accent">{stageInfo[s].label}</StatusPill>)}
          </Space>
        }
      />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 16 }}>
        <Surface padding={0}>
          <Tabs
            defaultActiveKey="basic"
            tabBarStyle={{ padding: '0 20px', margin: 0 }}
            items={[
              {
                key: 'basic', label: '基础信息',
                children: (
                  <div style={{ padding: '0 20px 20px' }}>
                    <Form layout="vertical" initialValues={{
                      name: agent.name, category: agent.category, description: agent.description,
                      triggerTypes: agent.triggerTypes, triggerEvent: agent.triggerEvent ?? '', stages: agent.stages,
                      depts: ['cardio', 'icu', 'pulmonary'], highRisk: true,
                    }}>
                      <Form.Item label={<L>名称</L>} name="name"><Input /></Form.Item>
                      <Form.Item label={<L>分类</L>} name="category">
                        <Select options={['临床药学核心', '处方医嘱点评', '用药安全ADR', '用药教育', 'PIVAS营养', '药事管控'].map((v) => ({ value: v, label: v }))} />
                      </Form.Item>
                      <Form.Item label={<L>描述</L>} name="description"><TextArea rows={2} /></Form.Item>
                      <Form.Item label={<L>所属阶段</L>} name="stages">
                        <Select mode="multiple" options={Object.entries(stageInfo).map(([k, v]) => ({ value: k, label: v.label }))} />
                      </Form.Item>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                        <Form.Item label={<L>触发方式</L>} name="triggerTypes">
                          <Select mode="multiple" options={[
                            { value: 'event', label: '事件触发' },
                            { value: 'cohort', label: '群组批量' },
                            { value: 'cron', label: '定时任务' },
                            { value: 'manual', label: '人工触发' },
                          ]} />
                        </Form.Item>
                        <Form.Item label={<L>触发事件</L>} name="triggerEvent">
                          <Select options={[
                            { value: 'medication_order_created', label: 'medication_order_created' },
                            { value: 'observation_critical_value', label: 'observation_critical_value' },
                            { value: 'encounter_discharge_planned', label: 'encounter_discharge_planned' },
                          ]} />
                        </Form.Item>
                      </div>
                      <Form.Item label={<L>适用科室（空 = 全院）</L>} name="depts">
                        <Select mode="multiple" options={[
                          { value: 'cardio', label: '心血管内科' },
                          { value: 'icu', label: 'ICU' },
                          { value: 'pulmonary', label: '呼吸科' },
                          { value: 'oncology', label: '肿瘤科' },
                        ]} />
                      </Form.Item>
                      <Form.Item name="highRisk" valuePropName="checked">
                        <Checkbox>高风险智能体（输出需药师二次确认才落地）</Checkbox>
                      </Form.Item>
                    </Form>
                  </div>
                ),
              },
              {
                key: 'prompt', label: 'Prompt',
                children: (
                  <div style={{ padding: '0 20px 20px' }}>
                    <Form layout="vertical">
                      <Form.Item label={<L>系统 Prompt</L>}>
                        <TextArea rows={14} defaultValue={`你是一名经验丰富的临床药师，专攻抗菌药物合理使用。请根据以下患者信息审查医嘱合理性。

患者档案:
  姓名: {{patient.name}}
  年龄: {{patient.age}}
  性别: {{patient.gender}}
  过敏史: {{patient.allergies}}
  eGFR: {{observation.egfr.latest}}

本次医嘱:
  {{medication_order.drug_name}} {{medication_order.dosage}} {{medication_order.frequency}}

请按以下 JSON Schema 输出审查意见: {{output_schema}}`} style={{ fontFamily: "'JetBrains Mono'", fontSize: 12 }} />
                      </Form.Item>
                      <Form.Item label={<L>模型参数</L>}>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16 }}>
                          <Select defaultValue="Qwen2.5-32B" options={[
                            { value: 'Qwen2.5-32B', label: 'Qwen2.5-32B-Instruct' },
                            { value: 'Qwen2.5-72B', label: 'Qwen2.5-72B-Instruct' },
                          ]} />
                          <div>
                            <span style={{ fontSize: 11, color: '#94a3b8' }}>Temperature</span>
                            <Slider defaultValue={0.2} max={1} step={0.1} />
                          </div>
                          <div>
                            <span style={{ fontSize: 11, color: '#94a3b8' }}>Max tokens</span>
                            <InputNumber defaultValue={2000} min={500} max={8000} style={{ width: '100%' }} />
                          </div>
                        </div>
                      </Form.Item>
                    </Form>
                  </div>
                ),
              },
              {
                key: 'data', label: '数据范围',
                children: (
                  <div style={{ padding: '0 20px 20px' }}>
                    <Section title="需要的患者数据切片">
                      {[
                        { key: 'patient', label: 'Patient', sub: '基本信息 / 过敏 / 体格' },
                        { key: 'encounter', label: 'Encounter', sub: '当前就诊 / 科室 / 床位' },
                        { key: 'condition', label: 'Condition', sub: '诊断 ICD-10' },
                        { key: 'medication', label: 'MedicationRequest', sub: '当前医嘱' },
                        { key: 'observation_egfr', label: 'Observation · eGFR', sub: '最近 7 天' },
                        { key: 'observation_lft', label: 'Observation · 肝功能', sub: '最近 30 天' },
                      ].map((d) => (
                        <div key={d.key} style={{ padding: '10px 0', borderBottom: '1px dashed #f1f5f9', display: 'flex', justifyContent: 'space-between' }}>
                          <div>
                            <Checkbox defaultChecked style={{ fontSize: 13 }}><strong>{d.label}</strong></Checkbox>
                            <div style={{ marginLeft: 24, fontSize: 11, color: '#94a3b8' }}>{d.sub}</div>
                          </div>
                          <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#94a3b8' }}>{d.key}</code>
                        </div>
                      ))}
                    </Section>
                  </div>
                ),
              },
              {
                key: 'tools', label: '工具 / Skill',
                children: (
                  <div style={{ padding: '0 20px 20px' }}>
                    <Section title="内部工具">
                      <Checkbox.Group defaultValue={['cdr_query', 'guideline_search']}>
                        <Space direction="vertical">
                          <Checkbox value="cdr_query">CDR 查询（患者档案全息查询）</Checkbox>
                          <Checkbox value="guideline_search">指南检索（RAG）</Checkbox>
                          <Checkbox value="drug_dict">药品字典查询</Checkbox>
                        </Space>
                      </Checkbox.Group>
                    </Section>
                    <Section title="外部 Skill（来自 Skill 系统）">
                      <div style={{ display: 'grid', gap: 8 }}>
                        {[
                          { code: 'drug_interaction_check', name: '药物相互作用检查', mode: 'async' },
                          { code: 'dose_adjustment_egfr', name: '肾功能剂量调整', mode: 'sync' },
                          { code: 'tdm_simulator', name: 'TDM 浓度模拟', mode: 'async' },
                        ].map((s) => (
                          <div key={s.code} style={{ padding: '10px 12px', border: '1px solid #e2e8f0', borderRadius: 6, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div>
                              <Checkbox defaultChecked>{s.name}</Checkbox>
                              <code style={{ marginLeft: 8, fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#94a3b8' }}>{s.code}</code>
                            </div>
                            <StatusPill tone={s.mode === 'async' ? 'info' : 'success'}>{s.mode}</StatusPill>
                          </div>
                        ))}
                      </div>
                    </Section>
                  </div>
                ),
              },
              {
                key: 'output', label: '输出 Schema',
                children: (
                  <div style={{ padding: '0 20px 20px' }}>
                    <Section title="JSON Schema (Output)" subtitle="智能体输出必须满足此 schema，否则视为失败">
                      <TextArea
                        rows={20}
                        style={{ fontFamily: "'JetBrains Mono'", fontSize: 12 }}
                        defaultValue={`{
  "type": "object",
  "required": ["risk_level", "findings", "suggestion"],
  "properties": {
    "risk_level": { "type": "string", "enum": ["high", "medium", "low", "normal"] },
    "findings": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "title": { "type": "string" },
          "detail": { "type": "string" },
          "evidence": {
            "type": "object",
            "properties": {
              "source": { "type": "string" },
              "quote":  { "type": "string" },
              "page":   { "type": "integer" }
            }
          }
        }
      }
    },
    "suggestion": { "type": "string" }
  }
}`}
                      />
                    </Section>
                  </div>
                ),
              },
              {
                key: 'canary', label: '灰度',
                children: (
                  <div style={{ padding: '0 20px 20px' }}>
                    <Section title="灰度发布">
                      <KeyValue label="灰度比例" mono>50%</KeyValue>
                      <KeyValue label="灰度科室">心血管内科 / ICU</KeyValue>
                      <KeyValue label="自动转全量">3 天后 (2026-05-22)</KeyValue>
                    </Section>
                    <Section title="灰度期间指标 (5/15 至今)">
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
                        {[
                          { label: '调用', value: '247', tone: '#0f172a' },
                          { label: '采纳率', value: '89%', tone: '#15803d' },
                          { label: '平均耗时', value: '12.5s', tone: '#0f172a' },
                          { label: '失败率', value: '0.4%', tone: '#15803d' },
                        ].map((m) => (
                          <div key={m.label} style={{ padding: 12, background: '#fafaf9', borderRadius: 6, border: '1px solid #f1f5f9' }}>
                            <div style={{ fontSize: 10, color: '#94a3b8', letterSpacing: '0.08em', textTransform: 'uppercase' }}>{m.label}</div>
                            <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 22, fontWeight: 600, color: m.tone, marginTop: 4 }}>{m.value}</div>
                          </div>
                        ))}
                      </div>
                    </Section>
                  </div>
                ),
              },
            ]}
          />
        </Surface>

        <Surface>
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#2563eb', marginBottom: 4 }}>
            版本历史
          </div>
          <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 16 }}>每次保存生成新版本，可对比 / 回滚</div>

          {versions.map((v) => (
            <div key={v.v} style={{
              padding: '12px 0', borderBottom: '1px dashed #f1f5f9',
              opacity: v.current ? 1 : 0.7,
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 14, fontWeight: 600, color: v.current ? '#2563eb' : '#475569' }}>
                  v{v.v}
                </span>
                {v.current && <StatusPill tone="success" dot>当前</StatusPill>}
              </div>
              <div style={{ fontSize: 12, color: '#475569', marginBottom: 4 }}>{v.note}</div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#94a3b8' }}>
                <span>{v.author} · {v.date}</span>
                {!v.current && (
                  <Space size={4}>
                    <Button size="small" type="link" style={{ padding: 0, height: 'auto', fontSize: 11 }}>对比</Button>
                    <Button size="small" type="link" style={{ padding: 0, height: 'auto', fontSize: 11 }} icon={<RollbackOutlined />}>回滚</Button>
                  </Space>
                )}
              </div>
            </div>
          ))}
        </Surface>
      </div>
    </div>
  );
}

function L({ children }: { children: any }) {
  return <span style={{ fontSize: 12, fontWeight: 500, color: '#475569' }}>{children}</span>;
}
