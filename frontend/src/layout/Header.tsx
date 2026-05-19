import { Layout, Space, Avatar, Dropdown, Badge, Input } from 'antd';
import {
  BellOutlined, MessageOutlined, UserOutlined, LogoutOutlined,
  SettingOutlined, SearchOutlined,
} from '@ant-design/icons';
import { currentUser, currentHospital } from '@/mock';

const { Header: AntHeader } = Layout;

export function AppHeader() {
  return (
    <AntHeader
      style={{
        padding: '0 16px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}
    >
      {/* Left - Logo + Hospital */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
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

        <div style={{ width: 1, height: 18, background: 'rgba(9,9,11,0.08)' }} />

        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: 7,
          padding: '4px 10px', borderRadius: 5,
          background: '#fafaf9', border: '1px solid rgba(9,9,11,0.06)',
          fontSize: 12, color: '#3f3f46', fontWeight: 500,
        }}>
          <span style={{ width: 5, height: 5, borderRadius: '50%', background: '#16a34a' }} />
          {currentHospital.name}
          <span style={{ color: '#a1a1aa' }}>·</span>
          {currentUser.primaryDeptName}
        </div>
      </div>

      {/* Center - Search */}
      <Input
        prefix={<SearchOutlined style={{ color: '#a1a1aa', fontSize: 12 }} />}
        placeholder="搜索患者 / 智能体 / 病案号..."
        style={{ width: 360, height: 30, background: '#fafaf9' }}
        suffix={
          <Space size={3}>
            <kbd>⌘</kbd>
            <kbd>K</kbd>
          </Space>
        }
        allowClear
      />

      {/* Right - Notifications + User */}
      <Space size={14}>
        <Badge count={5} size="small" offset={[-2, 4]}>
          <BellOutlined style={{ fontSize: 16, color: '#3f3f46', cursor: 'pointer' }} />
        </Badge>
        <Badge count={2} size="small" offset={[-2, 4]}>
          <MessageOutlined style={{ fontSize: 16, color: '#3f3f46', cursor: 'pointer' }} />
        </Badge>
        <div style={{ width: 1, height: 18, background: 'rgba(9,9,11,0.08)' }} />
        <Dropdown
          menu={{
            items: [
              { key: 'profile', icon: <UserOutlined />, label: '个人设置' },
              { key: 'settings', icon: <SettingOutlined />, label: '偏好' },
              { type: 'divider' },
              { key: 'logout', icon: <LogoutOutlined />, label: '退出登录' },
            ],
          }}
        >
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
