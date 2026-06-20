// Connector 编辑器 (/admin/connectors/new | /admin/connectors/:id/edit)
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Space, Input, Select, InputNumber, Radio, Form, Collapse, message } from 'antd';
import {
  ArrowLeftOutlined, SaveOutlined, ThunderboltOutlined,
  DatabaseOutlined, ApiOutlined, GlobalOutlined, FileOutlined,
} from '@ant-design/icons';
import { useHideChromeOnMount } from '@/stores/ui';
import { Surface, StatusPill } from '@/components/ui';
import { useApiQuery } from '@/hooks/useApi';
import { connectorApi } from '@/api/connector';
import type { ConnectorItem } from '@/types';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const sourceTypeOptions = [
  { value: 'db_pull',           label: 'DB Pull',           icon: <DatabaseOutlined />, desc: '从关系型数据库定时拉取增量（HIS 给只读账号）' },
  { value: 'rest_api_pull',     label: 'REST API Pull',     icon: <ApiOutlined />,      desc: 'HIS 给一组 REST 接口，我们定时拉取（最常见）' },
  { value: 'hl7_mllp',          label: 'HL7 v2 MLLP',       icon: <ApiOutlined />,      desc: '监听端口接收 HL7 v2 消息' },
  { value: 'fhir_subscription', label: 'FHIR Subscription', icon: <ApiOutlined />,      desc: '订阅 FHIR R4 资源变更通知' },
  { value: 'webhook',           label: 'Webhook',           icon: <GlobalOutlined />,   desc: '提供 REST 接口接收 HIS 推送' },
  { value: 'file_watch',        label: 'File Watch',        icon: <FileOutlined />,     desc: '监视目录扫描新增文件' },
];

export default function ConnectorEditor() {
  useHideChromeOnMount();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isNew = !id;
  const { data: initialData } = useApiQuery(['connector', 'detail', id], () => connectorApi.get(id!), { enabled: !isNew });
  const initial = isNew ? null : (initialData ?? null);

  const [form] = Form.useForm();

  // sourceType 由表单驱动，做条件渲染
  const [sourceType, setSourceType] = useState<ConnectorItem['sourceType']>(
    initial?.sourceType ?? 'rest_api_pull',
  );

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      const saved = isNew
        ? await connectorApi.create(values)
        : await connectorApi.update(id!, values);
      message.success(isNew ? 'Connector 已创建' : 'Connector 已保存');
      navigate(isNew ? `/admin/connectors/${saved.id}` : `/admin/connectors/${id}`);
    } catch (e: any) {
      if (e?.errorFields) message.error('请补全必填字段');
      else message.error(e?.message ?? '保存失败');
    }
  };
  const handleTest = async () => {
    try {
      const values = await form.validateFields().catch(() => null);
      if (!values && isNew) { message.error('请先填写连接配置'); return; }
      const r = isNew
        ? { ok: false, message: '请先保存再测试连接' }
        : await connectorApi.test(id!);
      if (r.ok) message.success(`连接测试成功${r.latencyMs ? ` · ${r.latencyMs}ms` : ''}`);
      else message.error(r.message ?? '连接测试失败');
    } catch (e: any) { message.error(e?.message ?? '测试失败'); }
  };

  const initialValues = initial ?? {
    sourceType: 'rest_api_pull', syncMode: 'incremental', syncIntervalSec: 60,
    retryPolicy: { maxRetries: 3, backoffMs: 1000 },
    restConfig: { authType: 'bearer' },
    dbConfig:   { maxPoolSize: 5, connectionTimeoutMs: 10_000 },
    hl7Config:  { mllpPort: 6661 },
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
            <Button size="small" icon={<ThunderboltOutlined />} onClick={handleTest}>测试连接</Button>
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
          <Surface padding={16} style={{ marginBottom: 14 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 12 }}>
              <Form.Item name="code" label="编码" rules={[{ required: true, message: '必填' }]}
                tooltip="唯一标识；保存后不可改。命名建议 hospital_module_purpose，如 pumch_his_main">
                <Input placeholder="pumch_his_main" style={{ fontFamily: MONO }} />
              </Form.Item>
              <Form.Item name="name" label="显示名" rules={[{ required: true, message: '必填' }]}>
                <Input placeholder="协和 HIS 主库" />
              </Form.Item>
            </div>
            <Collapse ghost size="small"
              items={[{
                key: 'more', label: <span style={{ fontSize: 12, color: '#64748b' }}>更多元信息（描述 / 厂商 / 负责人，可选）</span>,
                children: (
                  <>
                    <Form.Item name="description" label="描述">
                      <Input.TextArea rows={2} placeholder="该数据源的业务定位与同步范围（可选）" />
                    </Form.Item>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
                      <Form.Item name="vendor" label="厂商">
                        <Input placeholder="东软 / 卫宁 / 嘉和..." />
                      </Form.Item>
                      <Form.Item name="vendorVersion" label="版本">
                        <Input placeholder="v7.2.3" style={{ fontFamily: MONO }} />
                      </Form.Item>
                      <Form.Item name="ownerName" label="负责人">
                        <Input placeholder="李工 / 信息科" />
                      </Form.Item>
                    </div>
                  </>
                ),
              }]}
            />
          </Surface>

          <Surface padding={16}>
            <SectionHeader title="连接类型与配置" subtitle="左侧选类型 · 右侧填配置" />
            <div style={{ display: 'grid', gridTemplateColumns: '280px 1fr', gap: 16, marginTop: 12 }}>
              {/* 左：类型卡片列表 */}
              <Form.Item name="sourceType" noStyle>
                <Radio.Group buttonStyle="solid" style={{ width: '100%' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {sourceTypeOptions.map((o) => {
                      const checked = sourceType === o.value;
                      return (
                        <Radio.Button key={o.value} value={o.value} style={{
                          height: 'auto', padding: '10px 12px',
                          display: 'block', textAlign: 'left',
                          border: `1px solid ${checked ? '#2563eb' : '#e4e4e7'}`,
                          background: checked ? '#eff6ff' : '#ffffff',
                          color: checked ? '#1e40af' : '#09090b',
                        }}>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <span style={{ fontSize: 14, color: checked ? '#2563eb' : '#475569' }}>{o.icon}</span>
                              <span style={{ fontWeight: 600 }}>{o.label}</span>
                            </div>
                            <div style={{ fontSize: 11, color: checked ? '#3b82f6' : '#52525b', marginTop: 4, lineHeight: 1.4, whiteSpace: 'normal' }}>{o.desc}</div>
                          </div>
                        </Radio.Button>
                      );
                    })}
                  </div>
                </Radio.Group>
              </Form.Item>

              {/* 右：动态配置区 */}
              <div>
                <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#71717a', marginBottom: 10 }}>
                  {sourceTypeOptions.find((o) => o.value === sourceType)?.label} · 连接配置
                </div>

            {sourceType === 'rest_api_pull' && <RestSection form={form} />}

            {sourceType === 'db_pull' && (
              <div>
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12 }}>
                  <Form.Item name={['dbConfig', 'jdbcUrl']} label="JDBC URL"
                    rules={[{ required: true, message: '必填' }]}
                    extra={<span style={{ fontSize: 11, color: '#64748b' }}>oracle / sqlserver / dm / kingbase 驱动包请放到 -Dloader.path 指定目录</span>}>
                    <Input placeholder="jdbc:oracle:thin:@//10.10.5.32:1521/HIS_PROD" style={{ fontFamily: MONO }} />
                  </Form.Item>
                  <Form.Item name={['dbConfig', 'driverClassName']} label="驱动类（可不填，按 URL 推断）">
                    <Select allowClear placeholder="自动" options={[
                      { value: 'org.postgresql.Driver',                          label: 'PostgreSQL' },
                      { value: 'oracle.jdbc.OracleDriver',                       label: 'Oracle' },
                      { value: 'com.microsoft.sqlserver.jdbc.SQLServerDriver',   label: 'SQL Server' },
                      { value: 'dm.jdbc.driver.DmDriver',                        label: '达梦 DM' },
                      { value: 'com.kingbase8.Driver',                           label: '金仓 Kingbase' },
                      { value: 'com.mysql.cj.jdbc.Driver',                       label: 'MySQL' },
                    ]} />
                  </Form.Item>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 140px 160px', gap: 12 }}>
                  <Form.Item name={['dbConfig', 'username']} label="账号"
                    rules={[{ required: true, message: '必填' }]}
                    extra={<span style={{ fontSize: 11, color: '#64748b' }}>HIS 侧请给只读账号</span>}>
                    <Input placeholder="agent_ro" style={{ fontFamily: MONO }} autoComplete="off" />
                  </Form.Item>
                  <Form.Item name={['dbConfig', 'password']} label="密码">
                    <Input.Password placeholder="保存时自动 AES-GCM 加密" style={{ fontFamily: MONO }} autoComplete="new-password" />
                  </Form.Item>
                  <Form.Item name={['dbConfig', 'maxPoolSize']} label="连接池上限">
                    <InputNumber min={1} max={20} style={{ width: '100%' }} placeholder="5" />
                  </Form.Item>
                  <Form.Item name={['dbConfig', 'connectionTimeoutMs']} label="建连超时 (ms)">
                    <InputNumber min={1000} max={60000} step={1000} style={{ width: '100%' }} placeholder="10000" />
                  </Form.Item>
                </div>
                <Form.Item name={['dbConfig', 'validationQuery']} label="心跳 SQL（达梦/金仓 强烈建议显式填）">
                  <Input placeholder="SELECT 1 FROM dual" style={{ fontFamily: MONO }} />
                </Form.Item>
                <div style={{
                  padding: '10px 12px', background: '#eff6ff', border: '1px solid #dbeafe', borderRadius: 4,
                  fontSize: 12, color: '#1e40af',
                }}>
                  💡 保存连接后，到 Connector 详情页"接口列表"里逐条新增 endpoint —— 每条配自己的 SELECT SQL（用 <code style={{ fontFamily: MONO }}>{'{{lastSync}}'}</code> 占位）、cron 周期、resourceType 与 mapping。
                </div>
              </div>
            )}

            {sourceType === 'hl7_mllp' && (
              <div>
                <div style={{ display: 'grid', gridTemplateColumns: '200px 1fr', gap: 12 }}>
                  <Form.Item name={['hl7Config', 'mllpPort']} label="监听端口"
                    rules={[{ required: true, message: '必填' }]}
                    extra={<span style={{ fontSize: 11, color: '#64748b' }}>LIS 常用 6661 / 2575；防火墙记得放行</span>}>
                    <InputNumber min={1024} max={65535} style={{ width: '100%', fontFamily: MONO }} placeholder="6661" />
                  </Form.Item>
                  <Form.Item label="支持的消息类型">
                    <Input value="ORU^R01（检验结果）, ADT^A01/A03/A08（入出转）, ORM^O01（医嘱）" disabled
                      style={{ fontFamily: MONO, fontSize: 12 }} />
                  </Form.Item>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
                  <Form.Item label="MLLP 帧格式">
                    <Input value={'<VT 0x0B> message <FS 0x1C><CR 0x0D>'} disabled
                      style={{ fontFamily: MONO, fontSize: 12 }} />
                  </Form.Item>
                  <Form.Item label="ACK 行为">
                    <Input value="标准 MSA|AA|<control_id>，解析失败回 MSA|AE" disabled
                      style={{ fontFamily: MONO, fontSize: 12 }} />
                  </Form.Item>
                </div>
                <div style={{
                  padding: '10px 12px', background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: 4,
                  fontSize: 12, color: '#9a3412',
                }}>
                  ⚠️ 启用 / 改端口后约 60s 自动 reconcile 完成。改端口前请先停掉 LIS 推送，避免连接拒绝在重启窗口堆积。
                </div>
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
              <WebhookSection form={form} />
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
              </div>
            </div>
          </Surface>

          <div style={{ height: 40 }} />
        </Form>
      </div>
    </div>
  );
}

function RestSection({ form }: { form: any }) {
  const authType: string = Form.useWatch(['restConfig', 'authType'], form) ?? 'bearer';
  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 220px', gap: 12 }}>
        <Form.Item name={['restConfig', 'baseUrl']} label="Base URL" rules={[{ required: true, message: '必填' }]}>
          <Input placeholder="https://his.pumch.cn/api/v2" style={{ fontFamily: MONO }} />
        </Form.Item>
        <Form.Item name={['restConfig', 'authType']} label="认证方式" initialValue="bearer">
          <Select options={[
            { value: 'none',   label: '无（公网/局域网）' },
            { value: 'bearer', label: 'Bearer Token' },
            { value: 'basic',  label: 'Basic Auth' },
            { value: 'apikey', label: 'API Key (header)' },
            { value: 'oauth2', label: 'OAuth2 Client Credentials' },
            { value: 'mtls',   label: 'mTLS 双向证书' },
          ]} />
        </Form.Item>
      </div>

      {/* bearer / apikey / basic 共用 */}
      {(authType === 'bearer' || authType === 'basic' || authType === 'apikey') && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <Form.Item name={['restConfig', 'authToken']}
            label={authType === 'basic' ? 'user:pass' : authType === 'apikey' ? 'API Key 值' : 'Bearer Token'}
            rules={[{ required: true, message: '必填' }]}>
            <Input.Password placeholder={authType === 'basic' ? 'username:password' : '保存时自动 AES-GCM 加密'} style={{ fontFamily: MONO }} autoComplete="new-password" />
          </Form.Item>
          {authType === 'apikey' ? (
            <Form.Item name={['restConfig', 'authHeaderName']} label="API Key Header 名"
              rules={[{ required: true, message: '必填' }]} initialValue="X-Api-Key">
              <Input placeholder="X-Api-Key" style={{ fontFamily: MONO }} />
            </Form.Item>
          ) : <div />}
        </div>
      )}

      {/* OAuth2 Client Credentials */}
      {authType === 'oauth2' && (
        <div>
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 12 }}>
            <Form.Item name={['restConfig', 'oauth2TokenUrl']} label="Token Endpoint"
              rules={[{ required: true, message: '必填' }]}>
              <Input placeholder="https://idp.hospital.local/oauth2/token" style={{ fontFamily: MONO }} />
            </Form.Item>
            <Form.Item name={['restConfig', 'oauth2ClientId']} label="Client ID" rules={[{ required: true, message: '必填' }]}>
              <Input placeholder="agent-inpatient" style={{ fontFamily: MONO }} autoComplete="off" />
            </Form.Item>
            <Form.Item name={['restConfig', 'oauth2AuthMethod']} label="Client 鉴权方式" initialValue="form">
              <Select options={[
                { value: 'form',  label: 'POST form (client_id / client_secret 字段)' },
                { value: 'basic', label: 'HTTP Basic (Authorization 头)' },
              ]} />
            </Form.Item>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <Form.Item name={['restConfig', 'oauth2ClientSecret']} label="Client Secret"
              rules={[{ required: true, message: '必填' }]}>
              <Input.Password placeholder="保存时 AES-GCM 加密" style={{ fontFamily: MONO }} autoComplete="new-password" />
            </Form.Item>
            <Form.Item name={['restConfig', 'oauth2Scope']} label="Scope（可选）">
              <Input placeholder="read:patient read:encounter" style={{ fontFamily: MONO }} />
            </Form.Item>
          </div>
          <div style={{ padding: '8px 12px', background: '#f1f5f9', border: '1px solid #e2e8f0',
            borderRadius: 4, fontSize: 12, color: '#475569' }}>
            🔁 Token 自动缓存到过期前 60 秒；请求失败可手动失效（DB 重启或刷连接器配置）。
          </div>
        </div>
      )}

      {/* mTLS */}
      {authType === 'mtls' && (
        <div>
          <Form.Item name={['restConfig', 'mtlsCertPem']} label="客户端证书 (PEM)"
            rules={[{ required: true, message: '必填' }]}
            extra={<span style={{ fontSize: 11, color: '#64748b' }}>含完整 BEGIN / END CERTIFICATE 段，可一次粘多个组成证书链</span>}>
            <Input.TextArea rows={5}
              placeholder={'-----BEGIN CERTIFICATE-----\nMIID...\n-----END CERTIFICATE-----'}
              style={{ fontFamily: MONO, fontSize: 11 }} />
          </Form.Item>
          <Form.Item name={['restConfig', 'mtlsKeyPem']} label="客户端私钥 (PKCS#8 PEM)"
            rules={[{ required: true, message: '必填' }]}
            extra={<span style={{ fontSize: 11, color: '#64748b' }}>BEGIN PRIVATE KEY 头；如果是 RSA 头请用 openssl pkcs8 转一下。保存时 AES-GCM 加密</span>}>
            <Input.TextArea rows={5}
              placeholder={'-----BEGIN PRIVATE KEY-----\nMIIE...\n-----END PRIVATE KEY-----'}
              style={{ fontFamily: MONO, fontSize: 11 }} />
          </Form.Item>
          <Form.Item name={['restConfig', 'mtlsCaPem']} label="信任 CA (PEM，可空则用 JVM 默认信任库)"
            extra={<span style={{ fontSize: 11, color: '#64748b' }}>如果对端用自签 / 内网 CA，请把根证书粘这里</span>}>
            <Input.TextArea rows={4}
              placeholder={'-----BEGIN CERTIFICATE-----\nMIID...\n-----END CERTIFICATE-----'}
              style={{ fontFamily: MONO, fontSize: 11 }} />
          </Form.Item>
        </div>
      )}

      <Form.Item name={['restConfig', 'commonHeaders']} label="通用请求 Header (JSON)" style={{ marginTop: 8 }}>
        <Input.TextArea rows={2}
          placeholder='{"Accept": "application/json", "X-Tenant-Id": "pumch"}'
          style={{ fontFamily: MONO, fontSize: 12 }} />
      </Form.Item>
      <div style={{ padding: '10px 12px', background: '#eff6ff', border: '1px solid #dbeafe',
        borderRadius: 4, fontSize: 12, color: '#1e40af' }}>
        💡 保存基础连接后，到 Connector 详情页"接口列表" Tab 逐条添加 HIS 给的 endpoint（path / method / cron / 关联 Mapping）。
      </div>
    </div>
  );
}

function WebhookSection({ form }: { form: any }) {
  const code: string = Form.useWatch('code', form) ?? '';
  const inboundUrl = code ? `/api/v1/connector/inbound/${code}` : '/api/v1/connector/inbound/<连接器编码>';
  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <Form.Item label="入站 URL（HIS 推送目标）"
          extra={<span style={{ fontSize: 11, color: '#64748b' }}>路径由连接器编码自动派生</span>}>
          <Input value={inboundUrl} readOnly style={{ fontFamily: MONO, background: '#f1f5f9' }} />
        </Form.Item>
        <Form.Item name={['webhookConfig', 'sharedSecret']} label="HMAC 共享密钥"
          rules={[{ required: true, message: '必填' }]}
          extra={<span style={{ fontSize: 11, color: '#64748b' }}>32 位随机串以上；保存后 AES-GCM 入库</span>}>
          <Input.Password placeholder="whsec_随机字符串" style={{ fontFamily: MONO }} autoComplete="new-password" />
        </Form.Item>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
        <Form.Item label="签名算法">
          <Input value="HMAC-SHA256" disabled style={{ fontFamily: MONO }} />
        </Form.Item>
        <Form.Item label="签名 Header">
          <Input value="X-Signature" disabled style={{ fontFamily: MONO }} />
        </Form.Item>
        <Form.Item label="时间戳 Header">
          <Input value="X-Timestamp (毫秒)" disabled style={{ fontFamily: MONO }} />
        </Form.Item>
      </div>
      <div style={{
        padding: '10px 12px', background: '#eff6ff', border: '1px solid #dbeafe', borderRadius: 4,
        fontSize: 12, color: '#1e40af', lineHeight: 1.6,
      }}>
        <div style={{ fontWeight: 600, marginBottom: 4 }}>HIS 推送端约定：</div>
        <div>
          POST <code style={{ fontFamily: MONO }}>{inboundUrl}</code>{' '}
          带头 <code style={{ fontFamily: MONO }}>X-Timestamp</code>（毫秒）+{' '}
          <code style={{ fontFamily: MONO }}>X-Signature</code>={' '}
          <code style={{ fontFamily: MONO }}>hex(HMAC_SHA256(secret, ts + "." + body))</code>
        </div>
        <div style={{ marginTop: 4, color: '#475569' }}>
          5 分钟时钟容差；24h 内同 body 哈希视为重放直接返 200。落库即返响应，CDR 解析失败不影响 ACK。
        </div>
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
