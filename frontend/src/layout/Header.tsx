import { Layout, Space, Avatar, Dropdown, Badge } from 'antd';
import {
  BellOutlined, MessageOutlined, UserOutlined, LogoutOutlined,
  SettingOutlined, BankOutlined, EnvironmentOutlined,
} from '@ant-design/icons';
import type { MenuProps } from 'antd';
import { currentUser, currentHospital } from '@/mock';

const { Header: AntHeader } = Layout;

export function AppHeader() {
  const dropdownItems: MenuProps['items'] = [
    {
      key: 'info',
      type: 'group',
      label: (
        <div style={{ padding: '8px 4px', minWidth: 220 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <Avatar size={36} style={{
              background: 'linear-gradient(135deg, #0f766e 0%, #14b8a6 100%)',
              fontSize: 14, fontWeight: 600,
            }}>{currentUser.displayName.charAt(0)}</Avatar>
            <div style={{ lineHeight: 1.3 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: '#09090b' }}>
                {currentUser.displayName}
              </div>
              <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>
                {currentUser.username}
              </div>
            </div>
          </div>
          <div style={{
            padding: '8px 10px', background: '#fafaf9', borderRadius: 5,
            border: '1px solid rgba(9,9,11,0.06)',
            display: 'flex', flexDirection: 'column', gap: 6,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#3f3f46' }}>
              <BankOutlined style={{ color: '#71717a', fontSize: 11 }} />
              <span style={{ color: '#a1a1aa' }}>医院</span>
              <span style={{ fontWeight: 500, color: '#09090b', marginLeft: 'auto' }}>{currentHospital.name}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#3f3f46' }}>
              <EnvironmentOutlined style={{ color: '#71717a', fontSize: 11 }} />
              <span style={{ color: '#a1a1aa' }}>科室</span>
              <span style={{ fontWeight: 500, color: '#09090b', marginLeft: 'auto' }}>{currentUser.primaryDeptName}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#3f3f46' }}>
              <UserOutlined style={{ color: '#71717a', fontSize: 11 }} />
              <span style={{ color: '#a1a1aa' }}>角色</span>
              <span style={{ fontWeight: 500, color: '#09090b', marginLeft: 'auto' }}>
                {currentUser.roles.map((r) => r === 'pharmacist' ? '药师' : r === 'admin' ? '管理员' : r).join(' / ')}
              </span>
            </div>
          </div>
        </div>
      ),
    },
    { type: 'divider' },
    { key: 'profile', icon: <UserOutlined />, label: '个人设置' },
    { key: 'settings', icon: <SettingOutlined />, label: '偏好' },
    { type: 'divider' },
    { key: 'logout', icon: <LogoutOutlined />, label: '退出登录', danger: true },
  ];

  return (
    <AntHeader
      style={{
        padding: '0 20px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}
    >
      {/* Left - Logo */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{
          width: 26, height: 26, borderRadius: 5,
          background: 'linear-gradient(135deg, #14b8a6 0%, #0f766e 100%)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontFamily: "'JetBrains Mono', monospace",
          fontSize: 12, fontWeight: 700, color: '#ffffff', letterSpacing: '-0.04em',
          boxShadow: '0 0 0 0.5px rgba(0,0,0,0.06), inset 0 1px 0 rgba(255,255,255,0.18)',
        }}>cw</div>
        <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.2 }}>
          <span style={{ fontSize: 13, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }}>
            院内 AI 系统
          </span>
          <span style={{ fontSize: 10, color: '#a1a1aa', letterSpacing: '0.06em', textTransform: 'uppercase', fontWeight: 500 }}>
            chocwell · v0.1
          </span>
        </div>
      </div>

      {/* Right - Notifications + User */}
      <Space size={16}>
        <Badge count={5} size="small" offset={[-2, 4]}>
          <BellOutlined style={{ fontSize: 16, color: '#3f3f46', cursor: 'pointer' }} />
        </Badge>
        <Badge count={2} size="small" offset={[-2, 4]}>
          <MessageOutlined style={{ fontSize: 16, color: '#3f3f46', cursor: 'pointer' }} />
        </Badge>
        <div style={{ width: 1, height: 18, background: 'rgba(9,9,11,0.08)' }} />
        <Dropdown menu={{ items: dropdownItems }} placement="bottomRight" trigger={['click']}>
          <Space size={8} style={{ cursor: 'pointer' }}>
            <Avatar size={26} style={{
              background: 'linear-gradient(135deg, #0f766e 0%, #14b8a6 100%)',
              fontSize: 11, fontWeight: 600,
            }}>{currentUser.displayName.charAt(0)}</Avatar>
            <span style={{ fontSize: 13, fontWeight: 500, color: '#09090b' }}>{currentUser.displayName}</span>
          </Space>
        </Dropdown>
      </Space>
    </AntHeader>
  );
}
