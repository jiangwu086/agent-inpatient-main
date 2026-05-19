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
        background: '#fff', padding: '0 24px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        boxShadow: '0 1px 4px rgba(0,21,41,.08)', height: 56, lineHeight: '56px',
      }}
    >
      <Space size={20} align="center">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 28, height: 28, borderRadius: 6,
            background: 'linear-gradient(135deg, #14b8a6, #0f766e)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: 13, fontWeight: 600, color: '#ffffff', letterSpacing: '-0.02em',
          }}>cw</div>
          <span style={{ fontSize: 15, fontWeight: 600, letterSpacing: '-0.01em', color: '#0f172a' }}>院内 AI 系统</span>
        </div>
        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: 8, padding: '2px 10px',
          background: '#f1f5f9', borderRadius: 4, fontSize: 12, color: '#475569',
        }}>
          <span style={{ width: 4, height: 4, borderRadius: '50%', background: '#0f766e' }} />
          {currentHospital.name} · {currentUser.primaryDeptName}
        </div>
      </Space>

      <Input
        prefix={<SearchOutlined style={{ color: '#bbb' }} />}
        placeholder="搜索患者 / 智能体 / 病案号..."
        style={{ width: 360 }}
        allowClear
      />

      <Space size={20}>
        <Badge count={5}><BellOutlined style={{ fontSize: 18, cursor: 'pointer' }} /></Badge>
        <Badge count={2}><MessageOutlined style={{ fontSize: 18, cursor: 'pointer' }} /></Badge>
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
          <Space style={{ cursor: 'pointer' }}>
            <Avatar style={{ background: '#1677ff' }}>{currentUser.displayName.charAt(0)}</Avatar>
            <span>{currentUser.displayName}</span>
          </Space>
        </Dropdown>
      </Space>
    </AntHeader>
  );
}
