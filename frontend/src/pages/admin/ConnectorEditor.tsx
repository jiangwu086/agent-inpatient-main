// Connector 编辑器 (/admin/connectors/new | /admin/connectors/:id/edit)
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Space, Input, Select, InputNumber, Radio, Form, message } from 'antd';
import {
  ArrowLeftOutlined, SaveOutlined, ThunderboltOutlined,
  DatabaseOutlined, ApiOutlined, GlobalOutlined, FileOutlined,
} from '@ant-design/icons';
import { useHideChromeOnMount } from '@/stores/ui';
import { connectorsFull } from '@/mock';
import { Surface, StatusPill } from '@/components/ui';
import type { ConnectorItem } from '@/types';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const sourceTypeOptions = [
  { value: 'db_pull',           label: 'DB Pull',           icon: <DatabaseOutlined />, desc: '从关系型数据库定时拉取增量' },
  { value: 'hl7_mllp',          label: 'HL7 v2 MLLP',       icon: <ApiOutlined />,      desc: '监听端口接收 HL7 v2 消息' },
  { value: 'fhir_subscription', label: 'FHIR Subscription', icon: <ApiOutlined />,      desc: '订阅 FHIR R4 资源变更通知' },
  { value: 'webhook',           label: 'Webhook',           icon: <GlobalOutlined />,   desc: '提供 REST 接口接收推送' },
  { value: 'file_watch',        label: 'File Watch',        icon: <FileOutlined />,     desc: '监视目录扫描新增文件' },
];

export default function ConnectorEditor() {
  useHideChromeOnMount();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isNew = !id;
  const initial = useMemo(() => {
    if (isNew) return null;
    return connectorsFull.find((c) => String(c.id) === id) ?? null;
  }, [id, isNew]);

  const [form] = Form.useForm();

  // sourceType 由表单驱动，做条件渲染
  const [sourceType, setSourceType] = useState<ConnectorItem['sourceType']>(
    initial?.sourceType ?? 'db_pull',
  );

  const handleSave = () => {
    form.validateFields().then(() => {
      message.success(isNew ? 'Connector 已创建（mock）' : 'Connector 已保存（mock）');
      navigate(isNew ? '/admin/connectors' : `/admin/connectors/${id}`);
    }).catch(() => message.error('请补全必填字段'));
  };

  const initialValues = initial ?? {
    sourceType: 'db_pull', syncMode: 'incremental', syncIntervalSec: 60,
    retryPolicy: { maxRetries: 3, backoffMs: 1000 },
    dbConfig: { host: '', port: 5432, database: '', schema: 'public', username: '', sslMode: 'require' as const },
  };

  return (
    <div style={{
      margin: -24, height: '100vh',
      display: 'flex', flexDirection: 'column',
      background: '#ffffff',
    }}>
      {/* Banner */}
      <div style={{
        flexShrink: 0, padding: '10px 20px 12px',
        background: '#ffffff',
        boxShadow: '0 1px 0 rgba(15,23,42,0.04)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <Space size={12} style={{ minWidth: 0 }}>
            <Button type="text" icon={<ArrowLeftOutlined />}
              onClick={() => navigate(isNew ? '/admin/connectors' : `/admin/connectors/${id}`)} />
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#2563eb', marginBottom: 2 }}>
                Connector {isNew ? '新建' : '编辑'}
              </div>
              <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
                {initial ? initial.name : '新数据源接入'}
                {!isNew && initial && <code style={{ fontFamily: MONO, fontSize: 12, color: '#64748b', fontWeight: 400 }}>{initial.code}</code>}
                <StatusPill tone="warning" dot>编辑中</StatusPill>
              </h2>
            </div>
          </Space>
          <Space size={6}>
            <Button size="small" icon={<ThunderboltOutlined />} onClick={() => message.success('连接测试成功（mock）')}>测试连接</Button>
            <Button size="small">取消</Button>
            <Button size="small" type="primary" icon={<SaveOutlined />} onClick={handleSave}>保存</Button>
          </Space>
        </div>
      </div>

      <div style={{ flex: 1, overflow: 'auto', background: '#f8fafc', padding: 16 }}>
        <Form form={form} layout="vertical" size="middle" initialValues={initialValues}
          onValuesChange={(changed) => {
            if (changed.sourceType) setSourceType(changed.sourceType);
          }}
        >
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
            <Surface padding={16}>
              <SectionHeader title="基础信息" />
              <Form.Item name="code" label="连接器编码 (code)" rules={[{ required: true, message: '必填' }]}>
                <Input placeholder="xy_his_main" style={{ fontFamily: MONO }} />
              </Form.Item>
              <Form.Item name="name" label="显示名称" rules={[{ required: true, message: '必填' }]}>
                <Input placeholder="协和-HIS-主库" />
              </Form.Item>
              <Form.Item name="description" label="描述">
                <Input.TextArea rows={2} placeholder="该数据源的业务定位与同步范围" />
              </Form.Item>
              <Form.Item name="vendor" label="厂商">
                <Input placeholder="东软 HIS-Symphony / 卫宁 LIS / 嘉和病历..." />
              </Form.Item>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <Form.Item name="vendorVersion" label="厂商版本">
                  <Input placeholder="v7.2.3" style={{ fontFamily: MONO }} />
                </Form.Item>
                <Form.Item name="ownerName" label="负责人">
                  <Input placeholder="李工 / 信息科" />
                </Form.Item>
              </div>
            </Surface>

            <Surface padding={16}>
              <SectionHeader title="同步策略" />
              <Form.Item name="syncMode" label="同步模式">
                <Radio.Group buttonStyle="solid">
                  <Radio.Button value="realtime">实时</Radio.Button>
                  <Radio.Button value="incremental">增量轮询</Radio.Button>
                  <Radio.Button value="batch">批次</Radio.Button>
                </Radio.Group>
              </Form.Item>
              <Form.Item name="syncIntervalSec" label="同步间隔 (秒) · 实时模式无需填">
                <InputNumber min={1} max={86400} style={{ width: 200 }} />
              </Form.Item>
              <Form.Item label="重试策略">
                <Space>
                  <Form.Item name={['retryPolicy', 'maxRetries']} noStyle>
                    <InputNumber min={0} max={20} placeholder="最大重试" style={{ width: 110 }} />
                  </Form.Item>
                  <span style={{ color: '#71717a', fontSize: 12 }}>次, 退避</span>
                  <Form.Item name={['retryPolicy', 'backoffMs']} noStyle>
                    <InputNumber min={100} max={300000} step={500} placeholder="退避 ms" style={{ width: 130 }} />
                  </Form.Item>
                  <span style={{ color: '#71717a', fontSize: 12 }}>ms</span>
                </Space>
              </Form.Item>
              <Form.Item name="resourceTypes" label="承接资源类型">
                <Select mode="tags" placeholder="Patient / Encounter / MedicationRequest ..."
                  options={['Patient', 'Encounter', 'MedicationRequest', 'Condition', 'Observation', 'DiagnosticReport', 'AllergyIntolerance', 'Procedure', 'MedicationAdministration', 'MedicationDispense', 'ImagingStudy', 'DocumentReference', 'AdverseEvent'].map((r) => ({ value: r, label: r }))}
                />
              </Form.Item>
            </Surface>
          </div>

          <Surface padding={16}>
            <SectionHeader title="连接类型" subtitle="不同类型的 Connector 后续的连接配置不同" />
            <Form.Item name="sourceType">
              <Radio.Group buttonStyle="solid">
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
                  {sourceTypeOptions.map((o) => (
                    <Radio.Button key={o.value} value={o.value} style={{
                      height: 'auto', padding: '10px 12px',
                      display: 'flex', alignItems: 'flex-start', textAlign: 'left',
                    }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ fontSize: 14 }}>{o.icon}</span>
                          <span style={{ fontWeight: 600 }}>{o.label}</span>
                        </div>
                        <div style={{ fontSize: 11, color: '#71717a', marginTop: 4, lineHeight: 1.4, whiteSpace: 'normal' }}>{o.desc}</div>
                      </div>
                    </Radio.Button>
                  ))}
                </div>
              </Radio.Group>
            </Form.Item>
          </Surface>

          <Surface padding={16} style={{ marginTop: 14 }}>
            <SectionHeader title={`${sourceTypeOptions.find((o) => o.value === sourceType)?.label} · 连接配置`}
              subtitle="按 sourceType 动态渲染" />

            {sourceType === 'db_pull' && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
                <Form.Item name={['dbConfig', 'host']} label="host" rules={[{ required: true }]}>
                  <Input placeholder="10.10.5.32" style={{ fontFamily: MONO }} />
                </Form.Item>
                <Form.Item name={['dbConfig', 'port']} label="port">
                  <InputNumber min={1} max={65535} style={{ width: '100%', fontFamily: MONO }} />
                </Form.Item>
                <Form.Item name={['dbConfig', 'database']} label="database" rules={[{ required: true }]}>
                  <Input placeholder="his_prod" style={{ fontFamily: MONO }} />
                </Form.Item>
                <Form.Item name={['dbConfig', 'schema']} label="schema">
                  <Input placeholder="public" style={{ fontFamily: MONO }} />
                </Form.Item>
                <Form.Item name={['dbConfig', 'username']} label="username">
                  <Input placeholder="agent_ro" style={{ fontFamily: MONO }} />
                </Form.Item>
                <Form.Item name={['dbConfig', 'sslMode']} label="SSL 模式">
                  <Select options={['disable', 'require', 'verify-ca'].map((v) => ({ value: v, label: v }))} />
                </Form.Item>
                <Form.Item name="dbPullSql" label="拉取 SQL (支持 :last_sync 占位)" style={{ gridColumn: 'span 3' }}>
                  <Input.TextArea rows={4}
                    placeholder="SELECT * FROM v_inpatient_realtime WHERE updated_at > :last_sync ORDER BY updated_at ASC LIMIT 500"
                    style={{ fontFamily: MONO, fontSize: 12 }} />
                </Form.Item>
              </div>
            )}

            {sourceType === 'hl7_mllp' && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
                <Form.Item name={['hl7Config', 'listenHost']} label="监听 host">
                  <Input placeholder="0.0.0.0" style={{ fontFamily: MONO }} />
                </Form.Item>
                <Form.Item name={['hl7Config', 'listenPort']} label="监听 port" rules={[{ required: true }]}>
                  <InputNumber min={1} max={65535} style={{ width: '100%', fontFamily: MONO }} />
                </Form.Item>
                <Form.Item name={['hl7Config', 'encoding']} label="字符编码">
                  <Select options={['UTF-8', 'GB18030'].map((v) => ({ value: v, label: v }))} />
                </Form.Item>
                <Form.Item name={['hl7Config', 'ackMode']} label="ACK 模式">
                  <Select options={[
                    { value: 'AL', label: 'AL (Always Application Level)' },
                    { value: 'AE', label: 'AE (Always Error)' },
                    { value: 'NE', label: 'NE (Never)' },
                  ]} />
                </Form.Item>
                <Form.Item label="消息类型" style={{ gridColumn: 'span 4' }}>
                  <Input placeholder="ORU^R01, ADT^A01, ADT^A03 (mock 只读)"
                    defaultValue="ORU^R01, ADT^A01, ADT^A03" disabled style={{ fontFamily: MONO }} />
                </Form.Item>
              </div>
            )}

            {sourceType === 'fhir_subscription' && (
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 12 }}>
                <Form.Item name={['fhirConfig', 'baseUrl']} label="FHIR Base URL" rules={[{ required: true }]}>
                  <Input placeholder="http://pacs.xy.local/fhir" style={{ fontFamily: MONO }} />
                </Form.Item>
                <Form.Item name={['fhirConfig', 'authType']} label="认证方式">
                  <Select options={['none', 'basic', 'oauth2', 'apikey'].map((v) => ({ value: v, label: v }))} />
                </Form.Item>
                <Form.Item name={['fhirConfig', 'subscriptionId']} label="Subscription ID">
                  <Input placeholder="sub-pacs-9821" style={{ fontFamily: MONO }} />
                </Form.Item>
                <Form.Item name={['fhirConfig', 'resources']} label="订阅资源" style={{ gridColumn: 'span 3' }}>
                  <Select mode="multiple" placeholder="ImagingStudy / DiagnosticReport ..."
                    options={['Patient', 'Encounter', 'Observation', 'DiagnosticReport', 'ImagingStudy', 'MedicationRequest'].map((v) => ({ value: v, label: v }))} />
                </Form.Item>
              </div>
            )}

            {sourceType === 'webhook' && (
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 12 }}>
                <Form.Item name={['webhookConfig', 'path']} label="接收路径" rules={[{ required: true }]}>
                  <Input placeholder="/api/agent-inpatient/drug-stock" style={{ fontFamily: MONO }} />
                </Form.Item>
                <Form.Item name={['webhookConfig', 'signatureHeader']} label="签名 Header">
                  <Input placeholder="X-Drug-Signature" style={{ fontFamily: MONO }} />
                </Form.Item>
                <Form.Item name={['webhookConfig', 'secret']} label="HMAC Secret">
                  <Input.Password placeholder="whsec_***" style={{ fontFamily: MONO }} />
                </Form.Item>
                <Form.Item label="签名算法" style={{ gridColumn: 'span 3' }}>
                  <Input value="HMAC-SHA256" disabled style={{ fontFamily: MONO }} />
                </Form.Item>
              </div>
            )}

            {sourceType === 'file_watch' && (
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 12 }}>
                <Form.Item name={['fileConfig', 'watchDir']} label="监视目录" rules={[{ required: true }]}>
                  <Input placeholder="/data/exchange/adr/inbox" style={{ fontFamily: MONO }} />
                </Form.Item>
                <Form.Item name={['fileConfig', 'pattern']} label="文件模式 (glob)">
                  <Input placeholder="ADR_*.xml" style={{ fontFamily: MONO }} />
                </Form.Item>
                <Form.Item name={['fileConfig', 'pollIntervalSec']} label="扫描间隔 (秒)">
                  <InputNumber min={5} max={3600} style={{ width: '100%', fontFamily: MONO }} />
                </Form.Item>
                <Form.Item name={['fileConfig', 'archiveDir']} label="归档目录" style={{ gridColumn: 'span 3' }}>
                  <Input placeholder="/data/exchange/adr/archive" style={{ fontFamily: MONO }} />
                </Form.Item>
              </div>
            )}
          </Surface>

          <div style={{ height: 40 }} />
        </Form>
      </div>
    </div>
  );
}

function SectionHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <h3 style={{ margin: 0, fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>
        {title}
      </h3>
      {subtitle && <div style={{ marginTop: 2, color: '#3f3f46', fontSize: 12 }}>{subtitle}</div>}
    </div>
  );
}
