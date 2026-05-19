import { Card, Row, Col, Table, Tag, Space, Button, Radio, Typography, Progress, Input, Select, Tooltip } from 'antd';
import { ArrowLeftOutlined, PlayCircleOutlined, SaveOutlined, CodeOutlined } from '@ant-design/icons';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

const { Text } = Typography;

const sourceFields = [
  { name: 'PAT_ID',        type: 'VARCHAR', sample: 'P000123', mapped: true,  target: 'patient_id' },
  { name: 'PAT_NAME',      type: 'VARCHAR', sample: '王某某',   mapped: true,  target: 'name' },
  { name: 'SEX_CD',        type: 'CHAR(1)', sample: '1',       mapped: true,  target: 'gender' },
  { name: 'BIRTH_DATE',    type: 'DATE',    sample: '1958-03-21', mapped: true, target: 'birth_date' },
  { name: 'IDCARD_NO',     type: 'VARCHAR', sample: '110****X', mapped: true,  target: 'id_card_hash' },
  { name: 'DEPT_CODE',     type: 'VARCHAR', sample: 'CARDIO',  mapped: true,  target: 'department' },
  { name: 'ADMIT_DATE',    type: 'TIMESTAMP', sample: '2026-05-15 10:30', mapped: true, target: 'admit_date' },
  { name: 'ALLERGY_TEXT',  type: 'CLOB',    sample: '青霉素，磺胺...', mapped: true, target: 'allergies' },
  { name: 'HEIGHT',        type: 'NUMERIC', sample: '172',     mapped: false, target: null },
  { name: 'WEIGHT',        type: 'NUMERIC', sample: '75',      mapped: false, target: null },
];

const targetFields = [
  { name: 'patient_id', type: 'string', required: true,  coverage: 1.0 },
  { name: 'name',       type: 'string', required: true,  coverage: 1.0 },
  { name: 'gender',     type: 'enum',   required: true,  coverage: 0.98 },
  { name: 'birth_date', type: 'date',   required: true,  coverage: 1.0 },
  { name: 'age',        type: 'int',    required: false, coverage: 1.0, computed: true },
  { name: 'department', type: 'ref',    required: true,  coverage: 1.0 },
  { name: 'admit_date', type: 'datetime', required: false, coverage: 1.0 },
  { name: 'allergies',  type: 'array',  required: false, coverage: 0.42 },
  { name: 'height_cm',  type: 'decimal', required: false, coverage: 0.0 },
  { name: 'weight_kg',  type: 'decimal', required: false, coverage: 0.0 },
];

export default function MappingEditor() {
  const navigate = useNavigate();
  const [selected, setSelected] = useState('SEX_CD');
  const [viewMode, setViewMode] = useState<'visual' | 'yaml'>('visual');

  return (
    <div>
      <Card style={{ marginBottom: 16 }} bodyStyle={{ padding: '10px 16px' }}>
        <Space style={{ width: '100%', justifyContent: 'space-between' }}>
          <Space>
            <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/admin/mappings')}>Mapping 列表</Button>
            <Text strong>协和-HIS-主库 / Patient 映射 (v12)</Text>
            <Tag color="processing">draft</Tag>
          </Space>
          <Space>
            <Radio.Group value={viewMode} onChange={(e) => setViewMode(e.target.value)} buttonStyle="solid" size="small">
              <Radio.Button value="visual">可视化</Radio.Button>
              <Radio.Button value="yaml"><CodeOutlined /> YAML 源码</Radio.Button>
            </Radio.Group>
            <Button icon={<PlayCircleOutlined />}>测试</Button>
            <Button type="primary" icon={<SaveOutlined />}>保存</Button>
          </Space>
        </Space>
      </Card>

      <Row gutter={16}>
        <Col span={10}>
          <Card title="📥 源数据 (HIS)" extra={<Tag>V_PATIENT_INFO</Tag>}>
            <Table
              size="small"
              pagination={false}
              dataSource={sourceFields}
              rowKey="name"
              onRow={(r) => ({ onClick: () => setSelected(r.name), style: { cursor: 'pointer', background: selected === r.name ? '#e6f4ff' : '' } })}
              columns={[
                { title: '字段', dataIndex: 'name', render: (v, r: any) => <code>{v}</code> },
                { title: '类型', dataIndex: 'type', render: (v) => <Text type="secondary" style={{ fontSize: 11 }}>{v}</Text> },
                { title: '样例', dataIndex: 'sample', ellipsis: true },
                {
                  title: '映射', width: 80, dataIndex: 'mapped',
                  render: (m: boolean, r: any) => m ? <Tag color="success" style={{ fontSize: 10 }}>→ {r.target}</Tag> : <Tag color="warning" style={{ fontSize: 10 }}>未映射</Tag>,
                },
              ]}
            />
          </Card>
        </Col>

        <Col span={4} style={{ textAlign: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ fontSize: 32, color: '#1677ff' }}>→</div>
        </Col>

        <Col span={10}>
          <Card title="📤 标准模型 (Patient)" extra={<Tag color="blue">FHIR R4 子集</Tag>}>
            <Table
              size="small"
              pagination={false}
              dataSource={targetFields}
              rowKey="name"
              columns={[
                { title: '字段', dataIndex: 'name', render: (v, r: any) => <code>{v}{r.computed && <Tag color="purple" style={{ marginLeft: 6, fontSize: 10 }}>computed</Tag>}</code> },
                { title: '类型', dataIndex: 'type', render: (v) => <Text type="secondary" style={{ fontSize: 11 }}>{v}</Text> },
                { title: '必填', dataIndex: 'required', width: 60, render: (v) => v ? <Tag color="red" style={{ fontSize: 10 }}>✓</Tag> : <Text type="secondary">—</Text> },
                {
                  title: '命中率', dataIndex: 'coverage', width: 130,
                  render: (v) => (
                    <Progress
                      percent={v * 100}
                      size="small"
                      status={v === 1 ? 'success' : v === 0 ? 'exception' : 'active'}
                      format={(p) => <span style={{ fontSize: 10 }}>{p?.toFixed(0)}%</span>}
                    />
                  ),
                },
              ]}
            />
          </Card>
        </Col>
      </Row>

      <Card title={<>选中字段: <code style={{ background: '#fff1b8', padding: '2px 6px' }}>{selected}</code> → <code style={{ background: '#d9f7be', padding: '2px 6px' }}>gender</code></>} style={{ marginTop: 16 }}>
        <Space direction="vertical" size={16} style={{ width: '100%' }}>
          <div>
            <Text strong>转换方式:</Text>
            <Radio.Group value="value_map" style={{ marginLeft: 12 }}>
              <Radio value="direct">直连</Radio>
              <Radio value="value_map">值映射</Radio>
              <Radio value="expression">表达式</Radio>
              <Radio value="dictionary">字典引用</Radio>
              <Radio value="llm_extract">LLM 抽取</Radio>
            </Radio.Group>
          </div>

          <div>
            <Text strong>值映射规则:</Text>
            <div style={{ marginTop: 8, padding: 12, background: '#fafafa', borderRadius: 6 }}>
              <Space direction="vertical" size={6}>
                <Space><Input value="1" style={{ width: 80 }} readOnly /><span>→</span><Input value="male" style={{ width: 120 }} readOnly /></Space>
                <Space><Input value="2" style={{ width: 80 }} readOnly /><span>→</span><Input value="female" style={{ width: 120 }} readOnly /></Space>
                <Space><Tag>其他</Tag><span>→</span><Input value="unknown" style={{ width: 120 }} readOnly /></Space>
                <Button size="small" type="link" style={{ padding: 0 }}>+ 添加规则</Button>
              </Space>
            </div>
          </div>

          <Space>
            <Text strong>默认值:</Text>
            <Input value="unknown" style={{ width: 160 }} readOnly />
            <span style={{ marginLeft: 12 }}>必填:</span>
            <Tag color="red">是</Tag>
          </Space>
        </Space>
      </Card>

      <Card title="📊 字段命中率概览" style={{ marginTop: 16 }}>
        <Space direction="vertical" style={{ width: '100%' }} size={6}>
          {targetFields.map((f) => (
            <div key={f.name} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <code style={{ width: 140, fontSize: 12 }}>{f.name}</code>
              <Progress percent={f.coverage * 100} size="small" style={{ flex: 1 }} status={f.coverage === 0 ? 'exception' : 'success'} />
              <span style={{ width: 80, fontSize: 12, color: f.coverage === 0 ? '#f5222d' : '#999' }}>
                {f.coverage === 0 ? '⚠️ 未映射' : f.coverage < 0.5 ? '⚠️ 待提升' : '✓ 良好'}
              </span>
            </div>
          ))}
        </Space>
      </Card>
    </div>
  );
}
