import { Table, Space, Button, Radio, Input } from 'antd';
import { ArrowLeftOutlined, PlayCircleOutlined, SaveOutlined, CodeOutlined } from '@ant-design/icons';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { StatusPill, Surface, KeyValue, Section } from '@/components/ui';

const sourceFields = [
  { name: 'PAT_ID',       type: 'VARCHAR',   sample: 'P000123',    mapped: true,  target: 'patient_id' },
  { name: 'PAT_NAME',     type: 'VARCHAR',   sample: '王某某',      mapped: true,  target: 'name' },
  { name: 'SEX_CD',       type: 'CHAR(1)',   sample: '1',          mapped: true,  target: 'gender' },
  { name: 'BIRTH_DATE',   type: 'DATE',      sample: '1958-03-21', mapped: true,  target: 'birth_date' },
  { name: 'IDCARD_NO',    type: 'VARCHAR',   sample: '110****X',   mapped: true,  target: 'id_card_hash' },
  { name: 'DEPT_CODE',    type: 'VARCHAR',   sample: 'CARDIO',     mapped: true,  target: 'department' },
  { name: 'ADMIT_DATE',   type: 'TIMESTAMP', sample: '2026-05-15', mapped: true,  target: 'admit_date' },
  { name: 'ALLERGY_TEXT', type: 'CLOB',      sample: '青霉素，磺胺...', mapped: true, target: 'allergies' },
  { name: 'HEIGHT',       type: 'NUMERIC',   sample: '172',        mapped: false, target: null },
  { name: 'WEIGHT',       type: 'NUMERIC',   sample: '75',         mapped: false, target: null },
];

const targetFields = [
  { name: 'patient_id', type: 'string',   required: true,  coverage: 1.0 },
  { name: 'name',       type: 'string',   required: true,  coverage: 1.0 },
  { name: 'gender',     type: 'enum',     required: true,  coverage: 0.98 },
  { name: 'birth_date', type: 'date',     required: true,  coverage: 1.0 },
  { name: 'age',        type: 'int',      required: false, coverage: 1.0, computed: true },
  { name: 'department', type: 'ref',      required: true,  coverage: 1.0 },
  { name: 'admit_date', type: 'datetime', required: false, coverage: 1.0 },
  { name: 'allergies',  type: 'array',    required: false, coverage: 0.42 },
  { name: 'height_cm',  type: 'decimal',  required: false, coverage: 0.0 },
  { name: 'weight_kg',  type: 'decimal',  required: false, coverage: 0.0 },
];

export default function MappingEditor() {
  const navigate = useNavigate();
  const [selected, setSelected] = useState('SEX_CD');
  const [viewMode, setViewMode] = useState<'visual' | 'yaml'>('visual');

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Space>
          <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/admin/mappings')}>返回</Button>
          <div>
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#2563eb' }}>
              Mapping 编辑器
            </div>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600, color: '#0f172a' }}>
              协和-HIS-主库 / Patient 映射 <span style={{ fontFamily: "'JetBrains Mono'", color: '#94a3b8', fontWeight: 400, marginLeft: 6 }}>v12</span>
            </h2>
          </div>
          <StatusPill tone="warning" dot>draft</StatusPill>
        </Space>
        <Space>
          <Radio.Group value={viewMode} onChange={(e) => setViewMode(e.target.value)} buttonStyle="solid" size="small">
            <Radio.Button value="visual">可视化</Radio.Button>
            <Radio.Button value="yaml"><CodeOutlined /> YAML</Radio.Button>
          </Radio.Group>
          <Button icon={<PlayCircleOutlined />}>测试</Button>
          <Button type="primary" icon={<SaveOutlined />}>保存</Button>
        </Space>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 60px 1fr', gap: 12, alignItems: 'stretch' }}>
        <Surface padding={0}>
          <div style={{ padding: '12px 16px', borderBottom: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#2563eb', marginBottom: 4 }}>
              源数据 · HIS
            </div>
            <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 12, color: '#64748b' }}>V_PATIENT_INFO</div>
          </div>
          <Table
            size="small" pagination={false} dataSource={sourceFields} rowKey="name"
            style={{ margin: 0 }}
            onRow={(r) => ({
              onClick: () => setSelected(r.name),
              style: { cursor: 'pointer', background: selected === r.name ? '#eff6ff' : '' },
            })}
            columns={[
              { title: '字段', dataIndex: 'name', render: (v) => <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 12 }}>{v}</code> },
              { title: '类型', dataIndex: 'type', width: 80, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#94a3b8' }}>{v}</span> },
              { title: '样例', dataIndex: 'sample', ellipsis: true, render: (v) => <span style={{ fontSize: 12 }}>{v}</span> },
              {
                title: '', dataIndex: 'mapped', width: 110, align: 'right' as const,
                render: (m: boolean, r: any) => m
                  ? <StatusPill tone="success">→ {r.target}</StatusPill>
                  : <StatusPill tone="warning">未映射</StatusPill>,
              },
            ]}
          />
        </Surface>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 28, color: '#2563eb' }}>→</div>

        <Surface padding={0}>
          <div style={{ padding: '12px 16px', borderBottom: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#2563eb', marginBottom: 4 }}>
              标准模型 · Patient
            </div>
            <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 12, color: '#64748b' }}>FHIR R4 · WS445 核心集</div>
          </div>
          <Table
            size="small" pagination={false} dataSource={targetFields} rowKey="name"
            columns={[
              {
                title: '字段', dataIndex: 'name',
                render: (v, r: any) => (
                  <Space size={4}>
                    <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 12 }}>{v}</code>
                    {r.computed && <StatusPill tone="accent">computed</StatusPill>}
                  </Space>
                ),
              },
              { title: '类型', dataIndex: 'type', width: 80, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#94a3b8' }}>{v}</span> },
              { title: '必填', dataIndex: 'required', width: 50, render: (v) => v ? <StatusPill tone="danger">必</StatusPill> : <span style={{ color: '#cbd5e1' }}>—</span> },
              {
                title: '命中率', dataIndex: 'coverage', width: 130,
                render: (v) => (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <div style={{ flex: 1, height: 4, background: '#f1f5f9', borderRadius: 2, overflow: 'hidden' }}>
                      <div style={{
                        width: `${v * 100}%`, height: '100%',
                        background: v === 0 ? '#b91c1c' : v < 0.5 ? '#b45309' : '#2563eb',
                        transition: 'width 400ms',
                      }} />
                    </div>
                    <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#0f172a', minWidth: 32, textAlign: 'right' }}>
                      {(v * 100).toFixed(0)}%
                    </span>
                  </div>
                ),
              },
            ]}
          />
        </Surface>
      </div>

      <Surface style={{ marginTop: 16 }}>
        <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#2563eb' }}>
            选中字段
          </span>
          <code style={{ background: '#fef3c7', padding: '2px 8px', borderRadius: 3, fontFamily: "'JetBrains Mono'", fontSize: 13 }}>{selected}</code>
          <span style={{ color: '#2563eb' }}>→</span>
          <code style={{ background: '#dcfce7', padding: '2px 8px', borderRadius: 3, fontFamily: "'JetBrains Mono'", fontSize: 13 }}>gender</code>
        </div>

        <Section title="转换方式">
          <Radio.Group value="value_map" style={{ display: 'flex', gap: 16 }}>
            <Radio value="direct">直连</Radio>
            <Radio value="value_map">值映射</Radio>
            <Radio value="expression">表达式</Radio>
            <Radio value="dictionary">字典引用</Radio>
            <Radio value="llm_extract">LLM 抽取</Radio>
          </Radio.Group>
        </Section>

        <Section title="值映射规则">
          <div style={{ background: '#fafaf9', padding: 14, borderRadius: 6, border: '1px solid #f1f5f9' }}>
            <Space direction="vertical" size={6}>
              {[
                { from: '1', to: 'male' },
                { from: '2', to: 'female' },
              ].map((r) => (
                <Space key={r.from}>
                  <Input value={r.from} style={{ width: 80, fontFamily: "'JetBrains Mono'" }} readOnly />
                  <span style={{ color: '#2563eb' }}>→</span>
                  <Input value={r.to} style={{ width: 120, fontFamily: "'JetBrains Mono'" }} readOnly />
                </Space>
              ))}
              <Space>
                <StatusPill tone="neutral">其他</StatusPill>
                <span style={{ color: '#2563eb' }}>→</span>
                <Input value="unknown" style={{ width: 120, fontFamily: "'JetBrains Mono'" }} readOnly />
              </Space>
              <Button size="small" type="link" style={{ padding: 0 }}>+ 添加规则</Button>
            </Space>
          </div>
        </Section>

        <Section title="选项">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, maxWidth: 480 }}>
            <KeyValue label="默认值" mono>unknown</KeyValue>
            <KeyValue label="必填">是</KeyValue>
          </div>
        </Section>
      </Surface>
    </div>
  );
}
