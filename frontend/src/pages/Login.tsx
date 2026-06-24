import { useState, useEffect, useCallback } from 'react';
import { Form, Input, Button, Checkbox, message, Alert } from 'antd';
import { SafetyOutlined } from '@ant-design/icons';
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
  // MFA 第二步 state
  const [mfaToken, setMfaToken] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  // 图形验证码
  const [captchaId, setCaptchaId] = useState('');
  const [captchaSvg, setCaptchaSvg] = useState('');

  const refreshCaptcha = useCallback(async () => {
    try {
      const c = await authApi.getCaptcha();
      setCaptchaId(c.captchaId);
      setCaptchaSvg(c.svg);
    } catch {
      // 后端挂时，前端给个占位避免页面崩
      setCaptchaSvg('');
    }
  }, []);

  useEffect(() => { refreshCaptcha(); }, [refreshCaptcha]);

  const finishLogin = (token: string, user: any) => {
    login(token, user);
    message.success('登录成功');
    const ret = new URLSearchParams(window.location.search).get('return');
    navigate(ret && ret.startsWith('/') ? ret : '/dashboard', { replace: true });
  };

  const handleSubmit = async (values: { username: string; password: string; captcha: string }) => {
    setLoading(true);
    try {
      const res = await authApi.login(values.username, values.password, captchaId, values.captcha);
      if (res.mfaRequired && res.mfaSessionToken) {
        setMfaToken(res.mfaSessionToken);
        message.info('请输入 Authenticator App 上的 6 位验证码');
        return;
      }
      if (!res.accessToken || !res.user) {
        message.error('登录响应异常');
        return;
      }
      finishLogin(res.accessToken, res.user);
    } catch (err) {
      const m = err instanceof Error ? err.message : '登录失败';
      message.error(m || '登录失败');
      // 验证码一次性，无论对错都要换一张
      refreshCaptcha();
    } finally {
      setLoading(false);
    }
  };

  const handleMfaSubmit = async () => {
    if (!/^\d{6}$/.test(mfaCode.trim())) {
      message.warning('请输入 6 位数字验证码');
      return;
    }
    if (!mfaToken) return;
    setLoading(true);
    try {
      const res = await authApi.loginMfa(mfaToken, mfaCode.trim());
      if (!res.accessToken || !res.user) {
        message.error('MFA 响应异常');
        return;
      }
      finishLogin(res.accessToken, res.user);
    } catch (err) {
      const m = err instanceof Error ? err.message : '验证失败';
      message.error(m || '验证失败');
    } finally {
      setLoading(false);
    }
  };

  const handleMfaCancel = () => {
    setMfaToken(null);
    setMfaCode('');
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
          南充市中心医院 <span style={{ color: '#cbd5e1', margin: '0 6px' }}>·</span> 院内 AI 系统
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

        {mfaToken ? (
          // ─── MFA 第二步：6 位 TOTP 验证码 ─────────────
          <MfaChallenge
            mfaCode={mfaCode}
            setMfaCode={setMfaCode}
            loading={loading}
            onSubmit={handleMfaSubmit}
            onCancel={handleMfaCancel}
          />
        ) : (
        <Form
          layout="vertical"
          initialValues={{ username: 'admin', password: 'admin' }}
          onFinish={handleSubmit}
        >
          <Form.Item label={<Label>工号 / 手机号</Label>} name="username" rules={[{ required: true }]}>
            <Input size="large" placeholder="请输入工号或手机号" autoComplete="username" />
          </Form.Item>
          <Form.Item label={<Label>密码</Label>} name="password" rules={[{ required: true }]}>
            <Input.Password size="large" placeholder="请输入密码" autoComplete="current-password" />
          </Form.Item>
          <Form.Item label={<Label>验证码</Label>} name="captcha" rules={[{ required: true, message: '请输入验证码' }]}>
            <Input
              size="large"
              placeholder="请输入右侧验证码"
              maxLength={4}
              style={{ textTransform: 'uppercase' }}
              suffix={
                <span
                  title="点击换一张"
                  onClick={refreshCaptcha}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 96,
                    height: 32,
                    borderRadius: 4,
                    border: '1px solid #e5e7eb',
                    background: '#f3f4f6',
                    cursor: 'pointer',
                    userSelect: 'none',
                  }}
                  dangerouslySetInnerHTML={{
                    __html: captchaSvg || '<div style="font-size:11px;color:#9ca3af">加载中…</div>',
                  }}
                />
              }
            />
          </Form.Item>

          <Form.Item style={{ marginBottom: 16 }}>
            <Checkbox style={{ fontSize: 12, color: '#4b5563' }}>记住我</Checkbox>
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

        </Form>
        )}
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

    </div>
  );
}

function MfaChallenge({ mfaCode, setMfaCode, loading, onSubmit, onCancel }: {
  mfaCode: string;
  setMfaCode: (v: string) => void;
  loading: boolean;
  onSubmit: () => void;
  onCancel: () => void;
}) {
  return (
    <div>
      <Alert
        type="info"
        showIcon
        icon={<SafetyOutlined />}
        message="需要二步验证"
        description="打开手机上的身份验证 App（阿里云身份宝 / 腾讯身份验证器 / 飞书 / 钉钉），输入当前的 6 位数字"
        style={{ marginBottom: 16 }}
      />
      <Form layout="vertical" onFinish={onSubmit}>
        <Form.Item label={<Label>6 位验证码</Label>}>
          <Input
            size="large"
            autoFocus
            value={mfaCode}
            onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="123456"
            style={{
              fontFamily: "'JetBrains Mono', ui-monospace, monospace",
              fontSize: 22, letterSpacing: 8, textAlign: 'center',
            }}
          />
        </Form.Item>
        <Button type="primary" htmlType="submit" size="large" block
                loading={loading} disabled={mfaCode.length !== 6}
                style={{ height: 42, fontWeight: 500 }}>
          验证并登录
        </Button>
        <div style={{ marginTop: 12, textAlign: 'center', fontSize: 12 }}>
          <a onClick={onCancel} style={{ color: '#6b7280' }}>← 重新登录</a>
        </div>
      </Form>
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
