import { Form, Input, Button, Checkbox, message } from 'antd';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function Login() {
  const navigate = useNavigate();
  const [isNarrow, setIsNarrow] = useState<boolean>(
    typeof window !== 'undefined' ? window.innerWidth < 900 : false,
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => setIsNarrow(window.innerWidth < 900);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return (
    <div style={{
      minHeight: '100vh',
      display: 'grid',
      gridTemplateColumns: isNarrow ? '1fr' : '1fr 1fr',
      background: '#fafaf9',
    }}>
      {/* 左侧 - 品牌区 (深色) */}
      <div style={{
        display: isNarrow ? 'none' : 'flex',
        background: '#0f172a',
        color: '#f8fafc',
        padding: '48px 56px',
        flexDirection: 'column',
        justifyContent: 'space-between',
        position: 'relative',
        overflow: 'hidden',
      }}>
        {/* 几何装饰 */}
        <div style={{
          position: 'absolute', top: -100, right: -100, width: 400, height: 400,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(37, 99, 235, 0.15) 0%, transparent 70%)',
          pointerEvents: 'none',
        }} />
        <div style={{
          position: 'absolute', bottom: -80, left: -80, width: 280, height: 280,
          background: 'linear-gradient(135deg, rgba(37, 99, 235, 0.08), transparent)',
          transform: 'rotate(35deg)',
          pointerEvents: 'none',
        }} />

        {/* 顶部 logo */}
        <div style={{ position: 'relative' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <div style={{
              width: 32, height: 32, borderRadius: 6,
              background: 'linear-gradient(135deg, #3b82f6, #2563eb)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: 16, fontWeight: 600,
            }}>cw</div>
            <span style={{ fontSize: 12, color: '#94a3b8', letterSpacing: '0.1em', textTransform: 'uppercase' }}>chocwell</span>
          </div>
        </div>

        {/* 中部 - slogan */}
        <div style={{ position: 'relative' }}>
          <div style={{
            fontSize: 11, fontWeight: 600, letterSpacing: '0.2em',
            textTransform: 'uppercase', color: '#93c5fd', marginBottom: 20,
          }}>药学智能体平台</div>
          <h1 style={{
            margin: 0, fontSize: 44, fontWeight: 600, letterSpacing: '-0.025em',
            lineHeight: 1.1, color: '#f8fafc',
          }}>
            院内 AI 系统<br/>
            <span style={{ color: '#93c5fd' }}>精准 · 安全 · 高效</span>
          </h1>
          <p style={{
            margin: '24px 0 0', fontSize: 15, lineHeight: 1.7, color: '#cbd5e1',
            maxWidth: 440,
          }}>
            37 个药学智能体覆盖入院、院中、出院、院外全流程。<br/>
            从医嘱审核、用药监护，到出院教育、慢病随访。
          </p>
        </div>

        {/* 底部 - 元信息 */}
        <div style={{ position: 'relative', display: 'flex', gap: 32 }}>
          <div>
            <div style={{ fontSize: 11, color: '#64748b', letterSpacing: '0.08em', textTransform: 'uppercase' }}>合规</div>
            <div style={{ marginTop: 4, fontSize: 13, color: '#cbd5e1', fontWeight: 500 }}>等保三级</div>
          </div>
          <div>
            <div style={{ fontSize: 11, color: '#64748b', letterSpacing: '0.08em', textTransform: 'uppercase' }}>部署</div>
            <div style={{ marginTop: 4, fontSize: 13, color: '#cbd5e1', fontWeight: 500 }}>纯私有化</div>
          </div>
          <div>
            <div style={{ fontSize: 11, color: '#64748b', letterSpacing: '0.08em', textTransform: 'uppercase' }}>支持</div>
            <div style={{ marginTop: 4, fontSize: 13, color: '#cbd5e1', fontWeight: 500 }}>信创适配</div>
          </div>
        </div>
      </div>

      {/* 右侧 - 表单 */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 56,
      }}>
        <div style={{ width: '100%', maxWidth: 380 }}>
          <div style={{ marginBottom: 36 }}>
            <div style={{
              fontSize: 11, fontWeight: 600, letterSpacing: '0.1em',
              textTransform: 'uppercase', color: '#2563eb', marginBottom: 8,
            }}>welcome back</div>
            <h2 style={{
              margin: 0, fontSize: 28, fontWeight: 600, letterSpacing: '-0.02em',
              color: '#0f172a',
            }}>登录工作台</h2>
            <p style={{ margin: '8px 0 0', fontSize: 13, color: '#64748b' }}>
              使用工号或手机号登录，未注册请联系信息科
            </p>
          </div>

          <Form
            layout="vertical"
            initialValues={{ username: 'admin', password: 'admin123', captcha: 'AB12' }}
            onFinish={() => {
              message.success('登录成功');
              navigate('/dashboard');
            }}
          >
            <Form.Item label={<Label>工号 / 手机号</Label>} name="username" rules={[{ required: true }]}>
              <Input size="large" placeholder="请输入工号或手机号" autoComplete="username" />
            </Form.Item>
            <Form.Item label={<Label>密码</Label>} name="password" rules={[{ required: true }]}>
              <Input.Password size="large" placeholder="请输入密码" autoComplete="current-password" />
            </Form.Item>
            <Form.Item label={<Label>验证码</Label>} name="captcha" rules={[{ required: true }]}>
              <Input
                size="large" placeholder="请输入验证码"
                suffix={
                  <span style={{
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                    width: 80, height: 28, borderRadius: 4,
                    background: '#0f172a', color: '#93c5fd',
                    fontFamily: "'JetBrains Mono', monospace", fontWeight: 600, letterSpacing: '0.2em',
                  }}>AB12</span>
                }
              />
            </Form.Item>

            <Form.Item>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Checkbox style={{ fontSize: 13 }}>记住我</Checkbox>
                <a style={{ fontSize: 13, color: '#2563eb' }}>忘记密码？</a>
              </div>
            </Form.Item>

            <Button type="primary" htmlType="submit" size="large" block style={{ height: 44, fontWeight: 500 }}>
              登 录
            </Button>

            <div style={{
              margin: '24px 0', display: 'flex', alignItems: 'center', gap: 12,
              fontSize: 11, color: '#94a3b8', letterSpacing: '0.05em',
            }}>
              <div style={{ flex: 1, height: 1, background: '#e2e8f0' }} />
              <span style={{ textTransform: 'uppercase' }}>其他方式</span>
              <div style={{ flex: 1, height: 1, background: '#e2e8f0' }} />
            </div>

            <Button size="large" block style={{ height: 44, fontWeight: 500 }}>
              使用 院内 SSO（AD/LDAP）登录
            </Button>
          </Form>

          <div style={{
            marginTop: 48, paddingTop: 20, borderTop: '1px solid #e2e8f0',
            display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#94a3b8',
          }}>
            <span>© 2026 chocwell · 苏ICP备XXXXX</span>
            <span>版本 v0.1.0 · 协和医院</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function Label({ children }: { children: any }) {
  return <span style={{ fontSize: 12, fontWeight: 500, color: '#475569', letterSpacing: '0.005em' }}>{children}</span>;
}
