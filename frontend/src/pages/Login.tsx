import { useState } from 'react';
import { Form, Input, Button, Checkbox, message } from 'antd';
import { useNavigate } from 'react-router-dom';
import { authApi } from '@/api/auth';
import { useAuthStore } from '@/stores/auth';

const RX_WATERMARK = [
  'J01CR02  amoxicillin/clavulanic acid  1.2g q8h  iv',
  'J01DD04  ceftriaxone  2g qd  iv',
  'J01XA01  vancomycin  1g q12h  iv  TDM',
  'C09AA05  ramipril  5mg qd  po',
  'C07AB07  bisoprolol  2.5mg qd  po',
  'B01AC06  aspirin  100mg qd  po',
  'A10BA02  metformin  0.5g tid  po',
  'N02BE01  paracetamol  0.5g prn  po',
  'J01MA02  ciprofloxacin  0.4g q12h  iv',
  'C10AA05  atorvastatin  20mg qn  po',
];

export default function Login() {
  const navigate = useNavigate();
  const login = useAuthStore((s) => s.login);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (values: { username: string; password: string }) => {
    setLoading(true);
    try {
      const res = await authApi.login(values.username, values.password);
      login(res.accessToken, res.user);
      message.success('登录成功');
      const ret = new URLSearchParams(window.location.search).get('return');
      navigate(ret && ret.startsWith('/') ? ret : '/dashboard', { replace: true });
    } catch (err) {
      const m = err instanceof Error ? err.message : '登录失败';
      message.error(m || '登录失败');
    } finally {
      setLoading(false);
    }
  };

  const handleSso = () => {
    message.info('SSO 登录尚未配置，请联系信息科');
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: '#fafaf9',
      position: 'relative',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'flex-start',
      padding: '64px 24px 24px',
      overflow: 'hidden',
      fontFeatureSettings: '"tnum"',
    }}>
      {/* 背景处方水印 - 极淡，几乎看不到 */}
      <div
        aria-hidden
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
          fontSize: 11,
          lineHeight: 2.4,
          color: '#0f172a',
          opacity: 0.025,
          padding: '120px 0 0 6%',
          whiteSpace: 'pre',
          userSelect: 'none',
        }}
      >
        {Array.from({ length: 3 }, () => RX_WATERMARK.join('\n')).join('\n')}
      </div>

      {/* 顶部 logo + 标题 */}
      <div style={{
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        marginBottom: 40,
      }}>
        <div style={{
          width: 28, height: 28,
          background: '#0f172a',
          color: '#fafaf9',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: "'JetBrains Mono', ui-monospace, monospace",
          fontSize: 12,
          fontWeight: 700,
        }}>
          CW
        </div>
        <div style={{
          fontSize: 14,
          color: '#1f2937',
          fontWeight: 500,
        }}>
          协和医院 <span style={{ color: '#cbd5e1', margin: '0 6px' }}>·</span> 院内 AI 系统
        </div>
      </div>

      {/* 表单卡片 */}
      <div style={{
        position: 'relative',
        width: '100%',
        maxWidth: 380,
        background: '#ffffff',
        border: '1px solid #e5e7eb',
        borderRadius: 8,
        padding: '36px 32px 28px',
      }}>
        <div style={{ marginBottom: 24 }}>
          <h2 style={{
            margin: 0,
            fontSize: 18,
            fontWeight: 600,
            color: '#111827',
          }}>登录工作台</h2>
          <p style={{
            margin: '6px 0 0',
            fontSize: 12,
            color: '#6b7280',
            lineHeight: 1.6,
          }}>
            使用工号或手机号登录，未注册请联系信息科
          </p>
        </div>

        <Form
          layout="vertical"
          initialValues={{ username: 'admin', password: 'admin123', captcha: 'AB12' }}
          onFinish={handleSubmit}
        >
          <Form.Item label={<Label>工号 / 手机号</Label>} name="username" rules={[{ required: true }]}>
            <Input size="large" placeholder="请输入工号或手机号" autoComplete="username" />
          </Form.Item>
          <Form.Item label={<Label>密码</Label>} name="password" rules={[{ required: true }]}>
            <Input.Password size="large" placeholder="请输入密码" autoComplete="current-password" />
          </Form.Item>
          <Form.Item label={<Label>验证码</Label>} name="captcha" rules={[{ required: true }]}>
            <Input
              size="large"
              placeholder="请输入验证码"
              suffix={
                <span style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 72,
                  height: 26,
                  borderRadius: 3,
                  background: '#f3f4f6',
                  border: '1px solid #e5e7eb',
                  color: '#4b5563',
                  fontFamily: "'JetBrains Mono', ui-monospace, monospace",
                  fontSize: 13,
                  fontWeight: 500,
                  letterSpacing: '0.12em',
                  fontStyle: 'italic',
                }}>AB12</span>
              }
            />
          </Form.Item>

          <Form.Item style={{ marginBottom: 16 }}>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}>
              <Checkbox style={{ fontSize: 12, color: '#4b5563' }}>记住我</Checkbox>
              <a style={{ fontSize: 12, color: '#6b7280' }}>忘记密码？</a>
            </div>
          </Form.Item>

          <Button
            type="primary"
            htmlType="submit"
            size="large"
            block
            loading={loading}
            style={{ height: 42, fontWeight: 500 }}
          >
            登 录
          </Button>

          <div style={{
            marginTop: 16,
            textAlign: 'center',
          }}>
            <a
              onClick={handleSso}
              style={{
                fontSize: 12,
                color: '#6b7280',
                textDecoration: 'underline',
                textUnderlineOffset: 2,
                textDecorationColor: '#d1d5db',
                cursor: 'pointer',
              }}
            >使用 院内 SSO（AD/LDAP）登录</a>
          </div>
        </Form>
      </div>

      {/* 卡片下方说明 */}
      <div style={{
        position: 'relative',
        marginTop: 16,
        width: '100%',
        maxWidth: 380,
        fontSize: 11,
        color: '#9ca3af',
        textAlign: 'center',
        lineHeight: 1.8,
      }}>
        技术支持 · chocwell · v0.1.0 · 苏ICP备 2026 0001 号
      </div>

      {/* 左下角 mock 院内身份 - 暗示已绑定 */}
      <div style={{
        position: 'fixed',
        left: 20,
        bottom: 16,
        fontSize: 11,
        color: '#9ca3af',
        fontFamily: "'JetBrains Mono', ui-monospace, monospace",
        lineHeight: 1.7,
        pointerEvents: 'none',
      }}>
        <div>terminal-id  ICU-CARD-08</div>
        <div>bound-staff  心内 ICU · 张药师（主管药师）</div>
      </div>

      {/* 右下角版本 / 院区 */}
      <div style={{
        position: 'fixed',
        right: 20,
        bottom: 16,
        fontSize: 11,
        color: '#9ca3af',
        fontFamily: "'JetBrains Mono', ui-monospace, monospace",
        textAlign: 'right',
        lineHeight: 1.7,
        pointerEvents: 'none',
      }}>
        <div>build  2026.05.20</div>
        <div>region  协和医院 · 东院区</div>
      </div>
    </div>
  );
}

function Label({ children }: { children: any }) {
  return (
    <span style={{
      fontSize: 12,
      fontWeight: 500,
      color: '#374151',
    }}>{children}</span>
  );
}
