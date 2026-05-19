import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Button, Input, Modal, Switch, Form, message as antdMessage, Tooltip, Popconfirm,
} from 'antd';
import {
  EditOutlined, CopyOutlined, PlusOutlined, KeyOutlined, LinkOutlined,
  DisconnectOutlined, SafetyOutlined, ApiOutlined, IdcardOutlined,
  TeamOutlined, GlobalOutlined, MailOutlined, PhoneOutlined,
} from '@ant-design/icons';
import { currentUserProfile } from '@/mock/profile';
import { currentHospital } from '@/mock';
import { Surface, ToolBar, PageTitle, StatusPill } from '@/components/ui';
import { HisBox, HisGrid } from '@/components/clinical/his';
import type { UserProfile, ProfileToken } from '@/types';

const mono = "ui-monospace, SFMono-Regular, Menlo, monospace";

const AVATAR_COLORS = ['#2563eb', '#16a34a', '#d97706', '#dc2626', '#7c3aed', '#0891b2'];

function fmtTime(s: string) {
  return new Date(s).toLocaleString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function fmtDate(s: string) {
  return new Date(s).toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' });
}

function daysAgo(s: string) {
  const d = Math.floor((Date.now() - new Date(s).getTime()) / 86400e3);
  if (d <= 0) return '今天';
  if (d === 1) return '昨天';
  return `${d} 天前`;
}

export default function Profile() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<UserProfile>(currentUserProfile);

  const [pwOpen, setPwOpen] = useState(false);
  const [tokenOpen, setTokenOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [avatarOpen, setAvatarOpen] = useState(false);

  return (
    <div>
      <ToolBar
        left={<Button type="text" onClick={() => navigate(-1)}>← 返回</Button>}
        right={<Button type="primary" icon={<EditOutlined />} onClick={() => setEditOpen(true)}>编辑资料</Button>}
      />

      <PageTitle
        eyebrow="个人设置"
        title={profile.displayName}
        description={`${profile.title} · ${profile.primaryDeptName} · ${currentHospital.name}`}
      />

      {/* 顶部头像 + 关键信息 */}
      <Surface padding={20} style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          <button
            onClick={() => setAvatarOpen(true)}
            title="点击换头像"
            style={{
              width: 84, height: 84, borderRadius: '50%',
              background: profile.avatarColor, color: '#ffffff',
              border: 'none', cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 32, fontWeight: 600, letterSpacing: '-0.02em',
              boxShadow: '0 4px 12px -2px ' + profile.avatarColor + '40',
            }}
          >
            {profile.displayName.charAt(0)}
          </button>
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <h2 style={{ margin: 0, fontSize: 20, fontWeight: 600, color: '#09090b', letterSpacing: '-0.015em' }}>
                {profile.displayName}
              </h2>
              <StatusPill tone="success" dot>在职</StatusPill>
              <StatusPill tone="info">{profile.title}</StatusPill>
            </div>
            <div style={{ display: 'flex', gap: 14, fontSize: 12, color: '#71717a', flexWrap: 'wrap' }}>
              <span style={{ fontFamily: mono }}><IdcardOutlined /> {profile.staffNo}</span>
              <span><TeamOutlined /> {profile.primaryDeptName}</span>
              <span><MailOutlined /> {profile.email}</span>
              <span style={{ fontFamily: mono }}><PhoneOutlined /> {profile.phone}</span>
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 10, color: '#a1a1aa', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
              入职
            </div>
            <div style={{ fontSize: 20, fontWeight: 600, color: '#09090b', fontFamily: mono, marginTop: 4 }}>
              {fmtDate(profile.joinedAt).slice(0, 4)}
            </div>
            <div style={{ fontSize: 11, color: '#71717a' }}>
              {Math.floor((Date.now() - new Date(profile.joinedAt).getTime()) / (365 * 86400e3))} 年工龄
            </div>
          </div>
        </div>
      </Surface>

      {/* 基本资料 */}
      <HisBox title="基本资料">
        <HisGrid
          cols={2}
          items={[
            { k: '姓名',     v: profile.displayName, bold: true },
            { k: '工号',     v: profile.staffNo },
            { k: '性别',     v: profile.gender === 'female' ? '女' : '男' },
            { k: '出生年',   v: String(profile.birthYear) },
            { k: '邮箱',     v: profile.email },
            { k: '手机',     v: profile.phone },
            { k: '办公地点', v: profile.officeLocation, span: 2 },
          ]}
        />
      </HisBox>

      {/* 职位与科室 */}
      <HisBox title="职位与科室">
        <div style={{ padding: '6px 16px 14px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 20, marginBottom: 14 }}>
            <KV label="职称" value={profile.title} bold />
            <KV label="入职时间" value={fmtDate(profile.joinedAt)} mono />
            <KV label="主科室" value={profile.primaryDeptName} bold />
            <KV label="兼管" value={
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                {profile.extraDeptNames.map((d) => <StatusPill key={d} tone="neutral">{d}</StatusPill>)}
              </div>
            } />
          </div>
          <div style={{ paddingTop: 12, borderTop: '1px dashed rgba(9,9,11,0.08)' }}>
            <div style={{ fontSize: 10, color: '#a1a1aa', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 8 }}>
              资格证书
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {profile.certificates.map((c) => (
                <div key={c.no} style={{
                  display: 'flex', alignItems: 'center', gap: 12,
                  padding: '8px 12px', borderRadius: 5,
                  background: '#fafaf9', border: '1px solid rgba(9,9,11,0.04)',
                }}>
                  <SafetyOutlined style={{ color: '#16a34a', fontSize: 14 }} />
                  <span style={{ flex: 1, fontSize: 13, fontWeight: 500, color: '#09090b' }}>{c.name}</span>
                  <span style={{ fontFamily: mono, fontSize: 11, color: '#71717a' }}>{c.no}</span>
                  <span style={{ fontSize: 11, color: '#a1a1aa', fontFamily: mono }}>{fmtDate(c.issuedAt)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </HisBox>

      {/* 安全 */}
      <HisBox title="安全" danger>
        <div style={{ padding: '6px 16px 14px' }}>
          <Row
            label="登录密码"
            sub={`最近修改 ${daysAgo(profile.passwordChangedAt)} · ${fmtTime(profile.passwordChangedAt)}`}
            right={<Button size="small" icon={<KeyOutlined />} onClick={() => setPwOpen(true)}>修改密码</Button>}
          />
          <Row
            label="双因素认证（2FA）"
            sub={profile.mfaEnabled ? '已开启 · 短信验证' : '未开启 · 建议开启以加固账户'}
            right={
              <Switch checked={profile.mfaEnabled} onChange={(v) => {
                setProfile({ ...profile, mfaEnabled: v });
                antdMessage.success(v ? '2FA 已开启' : '2FA 已关闭');
              }} />
            }
          />
          <Row
            label="备用邮箱"
            sub={profile.backupEmail ?? '未设置'}
            right={<Button size="small" onClick={() => antdMessage.info('修改备用邮箱（mock）')}>修改</Button>}
          />
          <Row
            label="安全问题"
            sub={profile.securityQuestion ?? '未设置'}
            right={<Button size="small" onClick={() => antdMessage.info('修改安全问题（mock）')}>修改</Button>}
            last
          />
        </div>
      </HisBox>

      {/* 登录会话 */}
      <HisBox title="登录会话">
        <div style={{ padding: '6px 16px 14px' }}>
          {profile.sessions.map((s, i) => (
            <div key={s.id} style={{
              display: 'flex', alignItems: 'center', gap: 14,
              padding: '12px 0',
              borderBottom: i === profile.sessions.length - 1 ? 'none' : '1px solid rgba(9,9,11,0.04)',
            }}>
              <div style={{
                width: 32, height: 32, borderRadius: 6,
                background: s.isCurrent ? '#dcfce7' : '#f4f4f5',
                color: s.isCurrent ? '#16a34a' : '#71717a',
                display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14,
              }}>
                <GlobalOutlined />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 13, fontWeight: 500, color: '#09090b' }}>{s.userAgent}</span>
                  {s.isCurrent && <StatusPill tone="success" dot>当前会话</StatusPill>}
                </div>
                <div style={{ fontSize: 11, color: '#71717a', marginTop: 2, display: 'flex', gap: 10 }}>
                  <span style={{ fontFamily: mono }}>{s.ip}</span>
                  <span style={{ color: '#d4d4d8' }}>·</span>
                  <span>{s.location}</span>
                  <span style={{ color: '#d4d4d8' }}>·</span>
                  <span style={{ fontFamily: mono }}>{fmtTime(s.loggedInAt)}</span>
                </div>
              </div>
              {!s.isCurrent && (
                <Popconfirm title="强制下线该会话？" onConfirm={() => {
                  setProfile({ ...profile, sessions: profile.sessions.filter((x) => x.id !== s.id) });
                  antdMessage.success('已强制下线');
                }}>
                  <Button size="small" danger>强制下线</Button>
                </Popconfirm>
              )}
            </div>
          ))}
        </div>
      </HisBox>

      {/* API Token */}
      <HisBox title="API Token">
        <div style={{ padding: '6px 16px 14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span style={{ fontSize: 12, color: '#71717a' }}>
              用于第三方脚本调用，token 一旦创建仅显示一次。
            </span>
            <Button size="small" type="primary" icon={<PlusOutlined />} onClick={() => setTokenOpen(true)}>
              创建 Token
            </Button>
          </div>
          {profile.tokens.map((t) => <TokenRow key={t.id} t={t} onRevoke={() => {
            setProfile({ ...profile, tokens: profile.tokens.filter((x) => x.id !== t.id) });
            antdMessage.success('Token 已撤销');
          }} />)}
        </div>
      </HisBox>

      {/* 绑定第三方 */}
      <HisBox title="绑定第三方">
        <div style={{ padding: '6px 16px 14px', display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
          {profile.bindings.map((b) => {
            const meta = b.provider === 'dingtalk'
              ? { label: '钉钉', color: '#0089ff', bg: '#dbeafe' }
              : { label: '企业微信', color: '#16a34a', bg: '#dcfce7' };
            return (
              <Surface key={b.provider} padding={14} inset={!b.bound}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{
                    width: 36, height: 36, borderRadius: 6,
                    background: meta.bg, color: meta.color,
                    display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16,
                  }}>
                    <LinkOutlined />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#09090b' }}>{meta.label}</div>
                    <div style={{ fontSize: 11, color: '#71717a', marginTop: 2 }}>
                      {b.bound ? `${b.account} · 绑定于 ${fmtDate(b.boundAt!)}` : '未绑定，可用于接收消息推送'}
                    </div>
                  </div>
                  {b.bound ? (
                    <Button size="small" icon={<DisconnectOutlined />} danger onClick={() => {
                      setProfile({
                        ...profile,
                        bindings: profile.bindings.map((x) =>
                          x.provider === b.provider ? { ...x, bound: false, account: undefined, boundAt: undefined } : x,
                        ),
                      });
                      antdMessage.success(`${meta.label} 已解绑`);
                    }}>解绑</Button>
                  ) : (
                    <Button size="small" type="primary" onClick={() => antdMessage.info('扫码绑定（mock）')}>
                      去绑定
                    </Button>
                  )}
                </div>
              </Surface>
            );
          })}
        </div>
      </HisBox>

      {/* ─── Modals ─── */}
      <Modal title="修改密码" open={pwOpen} onCancel={() => setPwOpen(false)}
        onOk={() => {
          setProfile({ ...profile, passwordChangedAt: new Date().toISOString() });
          setPwOpen(false);
          antdMessage.success('密码已更新');
        }}
      >
        <Form layout="vertical">
          <Form.Item label="当前密码" required><Input.Password /></Form.Item>
          <Form.Item label="新密码" required><Input.Password /></Form.Item>
          <Form.Item label="确认新密码" required><Input.Password /></Form.Item>
        </Form>
      </Modal>

      <Modal title="创建 API Token" open={tokenOpen} onCancel={() => setTokenOpen(false)}
        onOk={() => { setTokenOpen(false); antdMessage.success('Token 已创建'); }}
      >
        <Form layout="vertical">
          <Form.Item label="名称（用于识别）" required><Input placeholder="如：周报导出脚本" /></Form.Item>
          <Form.Item label="权限范围"><Input placeholder="patient:read, report:read" /></Form.Item>
          <Form.Item label="有效期"><Input placeholder="2026-12-31" /></Form.Item>
        </Form>
      </Modal>

      <Modal title="编辑基本资料" open={editOpen} onCancel={() => setEditOpen(false)}
        onOk={() => { setEditOpen(false); antdMessage.success('资料已保存'); }}
      >
        <Form layout="vertical">
          <Form.Item label="姓名"><Input defaultValue={profile.displayName} /></Form.Item>
          <Form.Item label="邮箱"><Input defaultValue={profile.email} /></Form.Item>
          <Form.Item label="手机"><Input defaultValue={profile.phone} /></Form.Item>
          <Form.Item label="办公地点"><Input defaultValue={profile.officeLocation} /></Form.Item>
        </Form>
      </Modal>

      <Modal title="选择头像颜色" open={avatarOpen} onCancel={() => setAvatarOpen(false)} footer={null}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', padding: '12px 0' }}>
          {AVATAR_COLORS.map((c) => (
            <button key={c} onClick={() => {
              setProfile({ ...profile, avatarColor: c });
              setAvatarOpen(false);
              antdMessage.success('头像已更新');
            }} style={{
              width: 64, height: 64, borderRadius: '50%',
              background: c, color: '#ffffff',
              border: profile.avatarColor === c ? '3px solid #09090b' : '3px solid transparent',
              cursor: 'pointer',
              fontSize: 24, fontWeight: 600,
            }}>{profile.displayName.charAt(0)}</button>
          ))}
        </div>
        <div style={{ fontSize: 11, color: '#71717a', marginTop: 8 }}>
          选择一个预设色 · 首字母 fallback
        </div>
      </Modal>
    </div>
  );
}

function KV({ label, value, mono: monoVal, bold }: { label: string; value: React.ReactNode; mono?: boolean; bold?: boolean }) {
  return (
    <div>
      <div style={{ fontSize: 10, color: '#a1a1aa', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 4 }}>
        {label}
      </div>
      <div style={{
        fontSize: 13, color: '#09090b',
        fontWeight: bold ? 600 : 400,
        ...(monoVal && { fontFamily: mono }),
      }}>{value}</div>
    </div>
  );
}

function Row({ label, sub, right, last }: { label: string; sub?: string; right: React.ReactNode; last?: boolean }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 12,
      padding: '12px 0',
      borderBottom: last ? 'none' : '1px solid rgba(9,9,11,0.04)',
    }}>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 13, fontWeight: 500, color: '#09090b' }}>{label}</div>
        {sub && <div style={{ fontSize: 11, color: '#71717a', marginTop: 2 }}>{sub}</div>}
      </div>
      {right}
    </div>
  );
}

function TokenRow({ t, onRevoke }: { t: ProfileToken; onRevoke: () => void }) {
  return (
    <Surface padding={12} style={{ marginBottom: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <ApiOutlined style={{ color: '#7c3aed', fontSize: 16, flexShrink: 0 }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: '#09090b' }}>{t.name}</span>
            {t.scope.map((s) => <StatusPill key={s} tone="info">{s}</StatusPill>)}
          </div>
          <div style={{ fontSize: 11, color: '#71717a', fontFamily: mono, marginBottom: 4 }}>
            {t.token}
          </div>
          <div style={{ fontSize: 10, color: '#a1a1aa', display: 'flex', gap: 10 }}>
            <span>创建 {fmtTime(t.createdAt)}</span>
            {t.lastUsedAt && <span>· 最近使用 {daysAgo(t.lastUsedAt)}</span>}
            {t.expiresAt && <span>· 过期 {fmtDate(t.expiresAt)}</span>}
          </div>
        </div>
        <Tooltip title="复制 token">
          <Button size="small" icon={<CopyOutlined />} onClick={() => {
            navigator.clipboard?.writeText(t.token);
            antdMessage.success('已复制（仅前缀）');
          }} />
        </Tooltip>
        <Popconfirm title="确认撤销该 Token？" okType="danger" onConfirm={onRevoke}>
          <Button size="small" danger>撤销</Button>
        </Popconfirm>
      </div>
    </Surface>
  );
}
