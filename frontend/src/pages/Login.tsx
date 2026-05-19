import { Form, Input, Button, Card, Typography, Checkbox, Divider, message } from 'antd';
import { UserOutlined, LockOutlined, SafetyOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';

const { Title, Text } = Typography;

export default function Login() {
  const navigate = useNavigate();

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #e6f4ff 0%, #d6e4ff 100%)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      <Card style={{ width: 420, boxShadow: '0 6px 24px rgba(0,21,41,.12)' }} bodyStyle={{ padding: 36 }}>
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div style={{ fontSize: 40, marginBottom: 8 }}>🏥</div>
          <Title level={3} style={{ margin: 0 }}>院内 AI 系统</Title>
          <Text type="secondary">药师工作平台</Text>
        </div>

        <Form
          onFinish={() => {
            message.success('登录成功');
            navigate('/dashboard');
          }}
          initialValues={{ username: 'admin', password: 'admin123', captcha: 'AB12' }}
        >
          <Form.Item name="username" rules={[{ required: true, message: '请输入用户名' }]}>
            <Input prefix={<UserOutlined />} placeholder="手机号 / 工号" size="large" />
          </Form.Item>
          <Form.Item name="password" rules={[{ required: true, message: '请输入密码' }]}>
            <Input.Password prefix={<LockOutlined />} placeholder="密码" size="large" />
          </Form.Item>
          <Form.Item name="captcha" rules={[{ required: true, message: '请输入验证码' }]}>
            <Input
              prefix={<SafetyOutlined />} placeholder="验证码" size="large"
              suffix={
                <div style={{
                  background: '#1677ff', color: 'white', padding: '2px 12px',
                  borderRadius: 4, letterSpacing: 4, fontWeight: 600,
                }}>AB12</div>
              }
            />
          </Form.Item>
          <Form.Item>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <Checkbox>记住我</Checkbox>
              <a>忘记密码?</a>
            </div>
          </Form.Item>
          <Button type="primary" htmlType="submit" size="large" block>登录</Button>
          <Divider plain style={{ fontSize: 12, color: '#999' }}>其他方式</Divider>
          <Button block>使用 院内 SSO 登录</Button>
        </Form>

        <div style={{ textAlign: 'center', marginTop: 24, fontSize: 12, color: '#999' }}>
          © 2026 chocwell · 等保三级 · 隐私政策
        </div>
      </Card>
    </div>
  );
}
