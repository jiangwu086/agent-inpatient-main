import { Tabs, Form, Input, Select, Switch, Space, Button, InputNumber } from 'antd';
import { SaveOutlined, ApiOutlined, RobotOutlined, BellOutlined, SafetyOutlined } from '@ant-design/icons';
import { Surface, PageTitle, StatusPill, KeyValue, Section } from '@/components/ui';

export default function Settings() {
  return (
    <div>
      <PageTitle
        eyebrow="系统"
        title="系统设置"
        description="LLM 模型 · Skill 系统对接 · 通知通道 · 等保合规配置"
        action={<Button type="primary" icon={<SaveOutlined />}>保存全部</Button>}
      />

      <Surface padding={0}>
        <Tabs
          defaultActiveKey="llm"
          tabBarStyle={{ padding: '0 20px', margin: 0 }}
          items={[
            {
              key: 'llm', label: <Space><RobotOutlined /> LLM 模型</Space>,
              children: (
                <div style={{ padding: '0 20px 20px' }}>
                  <Section title="主推理服务">
                    <Form layout="vertical" initialValues={{
                      provider: 'vllm', endpoint: 'http://10.10.5.40:8000/v1', model: 'Qwen2.5-32B', tempDefault: 0.2, maxTokens: 2000,
                    }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                        <Form.Item label="推理后端" name="provider">
                          <Select options={[
                            { value: 'vllm', label: 'vLLM (NVIDIA)' },
                            { value: 'mindie', label: 'MindIE (昇腾)' },
                            { value: 'openai', label: 'OpenAI 兼容 API' },
                          ]} />
                        </Form.Item>
                        <Form.Item label="模型" name="model">
                          <Select options={[
                            { value: 'Qwen2.5-32B', label: 'Qwen2.5-32B-Instruct' },
                            { value: 'Qwen2.5-72B', label: 'Qwen2.5-72B-Instruct' },
                            { value: 'DeepSeek-V3', label: 'DeepSeek-V3' },
                          ]} />
                        </Form.Item>
                      </div>
                      <Form.Item label="Endpoint URL" name="endpoint"><Input style={{ fontFamily: "'JetBrains Mono'" }} /></Form.Item>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16 }}>
                        <Form.Item label="默认 Temperature" name="tempDefault"><InputNumber min={0} max={2} step={0.1} style={{ width: '100%' }} /></Form.Item>
                        <Form.Item label="默认 Max Tokens" name="maxTokens"><InputNumber min={500} max={8000} style={{ width: '100%' }} /></Form.Item>
                        <Form.Item label="状态"><StatusPill tone="success" dot>在线 · 4 GPU</StatusPill></Form.Item>
                      </div>
                    </Form>
                  </Section>

                  <Section title="嵌入模型">
                    <KeyValue label="Embedding Model" mono>bge-m3</KeyValue>
                    <KeyValue label="向量维度" mono>1024</KeyValue>
                    <KeyValue label="部署形式">本地 ONNX</KeyValue>
                  </Section>
                </div>
              ),
            },
            {
              key: 'skill', label: <Space><ApiOutlined /> Skill 系统对接</Space>,
              children: (
                <div style={{ padding: '0 20px 20px' }}>
                  <Section title="外部 Skill 系统">
                    <Form layout="vertical" initialValues={{
                      url: 'https://skill.chocwell.cn/api/v1', authMethod: 'hmac', timeout: 300, enabled: true,
                    }}>
                      <Form.Item label="Skill 系统 URL" name="url"><Input style={{ fontFamily: "'JetBrains Mono'" }} /></Form.Item>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16 }}>
                        <Form.Item label="鉴权方式" name="authMethod">
                          <Select options={[{ value: 'hmac', label: 'HMAC-SHA256' }, { value: 'bearer', label: 'Bearer Token' }]} />
                        </Form.Item>
                        <Form.Item label="默认超时 (秒)" name="timeout"><InputNumber min={30} max={3600} style={{ width: '100%' }} /></Form.Item>
                        <Form.Item label="启用" name="enabled" valuePropName="checked"><Switch /></Form.Item>
                      </div>
                      <Form.Item label="HMAC Secret">
                        <Input.Password value="*****************" readOnly addonAfter={<Button type="link" size="small" style={{ padding: 0 }}>轮换</Button>} />
                      </Form.Item>
                    </Form>
                  </Section>
                </div>
              ),
            },
            {
              key: 'notif', label: <Space><BellOutlined /> 通知通道</Space>,
              children: (
                <div style={{ padding: '0 20px 20px' }}>
                  <Section title="通道配置">
                    {[
                      { type: '站内消息', enabled: true, info: '即时' },
                      { type: '短信 SMS',  enabled: true, info: '阿里云短信 · 月配额 50000 条' },
                      { type: '邮件',      enabled: false, info: '院内 SMTP · 未配置' },
                      { type: '微信公众号', enabled: true, info: '协和医院服务号' },
                    ].map((c) => (
                      <div key={c.type} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px dashed #f1f5f9' }}>
                        <div>
                          <strong style={{ fontSize: 13 }}>{c.type}</strong>
                          <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>{c.info}</div>
                        </div>
                        <Switch defaultChecked={c.enabled} />
                      </div>
                    ))}
                  </Section>
                </div>
              ),
            },
            {
              key: 'security', label: <Space><SafetyOutlined /> 安全</Space>,
              children: (
                <div style={{ padding: '0 20px 20px' }}>
                  <Section title="密码策略" subtitle="等保三级要求">
                    <KeyValue label="最短密码长度" mono>8 位</KeyValue>
                    <KeyValue label="必须包含">大小写 + 数字 + 特殊字符</KeyValue>
                    <KeyValue label="失败锁定" mono>5 次失败 / 30 分钟</KeyValue>
                    <KeyValue label="强制改密" mono>首次登录 + 90 天</KeyValue>
                  </Section>
                  <Section title="审计与合规">
                    <KeyValue label="审计日志保留" mono>5 年</KeyValue>
                    <KeyValue label="数据加密">字段级 AES (身份证 / 电话 / 地址)</KeyValue>
                    <KeyValue label="传输加密">TLS 1.3 (Nginx 终结)</KeyValue>
                    <KeyValue label="不可篡改">audit_log 仅追加，禁 UPDATE/DELETE</KeyValue>
                  </Section>
                </div>
              ),
            },
          ]}
        />
      </Surface>
    </div>
  );
}
