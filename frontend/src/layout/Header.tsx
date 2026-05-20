import { useMemo } from 'react';
import { Layout, Space, Avatar, Dropdown, Badge, Select, Modal, message as antdMessage } from 'antd';
import { useQuery } from '@tanstack/react-query';
import {
  BellOutlined, MessageOutlined, UserOutlined, LogoutOutlined,
  SettingOutlined, BankOutlined, EnvironmentOutlined, SwapOutlined,
  RightOutlined,
} from '@ant-design/icons';
import type { MenuProps } from 'antd';
import { useNavigate } from 'react-router-dom';
import { currentHospital } from '@/mock/current-user';
import { roleProfiles } from '@/mock/roles';
import { messages as allMessages } from '@/mock/messages';
import { useRoleStore, useCurrentRole } from '@/stores/role';
import { useAuthStore } from '@/stores/auth';
import { authApi, messageApi } from '@/api/auth';
import type { MessageItem, MessageCategory } from '@/types';

const { Header: AntHeader } = Layout;

const mono = "ui-monospace, SFMono-Regular, Menlo, monospace";

const catColor: Record<MessageCategory, { bg: string; fg: string; label: string }> = {
  task:     { bg: '#dbeafe', fg: '#2563eb', label: '任务' },
  alert:    { bg: '#fee2e2', fg: '#dc2626', label: '告警' },
  chat:     { bg: '#dcfce7', fg: '#16a34a', label: '协作' },
  system:   { bg: '#f4f4f5', fg: '#71717a', label: '系统' },
  approval: { bg: '#f3e8ff', fg: '#a855f7', label: '审批' },
};

function fmtTimeShort(s: string) {
  const d = new Date(s);
  const diffMin = Math.floor((Date.now() - d.getTime()) / 60000);
  if (diffMin < 1) return '刚刚';
  if (diffMin < 60) return `${diffMin} 分前`;
  if (diffMin < 60 * 24) return `${Math.floor(diffMin / 60)} 时前`;
  return d.toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' });
}

export function AppHeader() {
  const navigate = useNavigate();
  const setRole = useRoleStore((s) => s.setRole);
  const currentRole = useCurrentRole();
  const authUser = useAuthStore((s) => s.user);
  const logoutStore = useAuthStore((s) => s.logout);

  // 当前用户：优先用 auth store；未登录时回退 mock 字段，避免 UI 崩
  const currentUser = useMemo(() => ({
    displayName: authUser?.displayName ?? '未登录',
    username: authUser?.username ?? '--',
    primaryDeptName: authUser?.primaryDeptName ?? '--',
    roles: (authUser?.roleNames ?? authUser?.roleIds ?? []) as string[],
  }), [authUser]);

  // 未读计数：真接口，30s 轮询；失败/未登录回退 mock
  const { data: unread } = useQuery({
    queryKey: ['inbox', 'unread-count'],
    queryFn: () => messageApi.unreadCount(),
    refetchInterval: 30_000,
    staleTime: 15_000,
  });
  const unreadAlerts = unread?.byCategory?.alert
    ?? allMessages.filter((m) => m.category === 'alert' && m.status === 'unread').length;
  const unreadTaskChat = (unread?.byCategory?.task ?? 0) + (unread?.byCategory?.chat ?? 0)
    || allMessages.filter((m) => (m.category === 'task' || m.category === 'chat') && m.status === 'unread').length;

  const alertPreviews = useMemo<MessageItem[]>(
    () => allMessages
      .filter((m) => m.category === 'alert')
      .sort((a, b) => new Date(b.sentAt).getTime() - new Date(a.sentAt).getTime())
      .slice(0, 5),
    [],
  );
  const msgPreviews = useMemo<MessageItem[]>(
    () => allMessages
      .filter((m) => m.category === 'task' || m.category === 'chat')
      .sort((a, b) => new Date(b.sentAt).getTime() - new Date(a.sentAt).getTime())
      .slice(0, 5),
    [],
  );

  const handleLogout = () => {
    Modal.confirm({
      title: '确认退出登录？',
      content: '退出后将返回登录页，需要重新认证。',
      okText: '退出',
      okType: 'danger',
      cancelText: '取消',
      onOk: async () => {
        try {
          await authApi.logout();
        } catch {
          /* 后端登出失败也继续本地清理 */
        }
        logoutStore();
        antdMessage.success('已退出登录');
        navigate('/login', { replace: true });
      },
    });
  };

  const dropdownItems: MenuProps['items'] = [
    {
      key: 'info',
      type: 'group',
      label: (
        <div style={{ padding: '8px 4px', minWidth: 220 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <Avatar size={36} style={{
              background: 'linear-gradient(135deg, #2563eb 0%, #3b82f6 100%)',
              fontSize: 14, fontWeight: 600,
            }}>{currentUser.displayName.charAt(0)}</Avatar>
            <div style={{ lineHeight: 1.3 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: '#09090b' }}>
                {currentUser.displayName}
              </div>
              <div style={{ fontFamily: mono, fontSize: 11, color: '#71717a' }}>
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
              <span style={{ color: '#a1a1aa' }}>权限</span>
              <span style={{ fontWeight: 500, color: '#09090b', marginLeft: 'auto' }}>
                {currentUser.roles.length === 0
                  ? '--'
                  : currentUser.roles.map((r) => r === 'pharmacist' ? '药师' : r === 'admin' ? '管理员' : r).join(' / ')}
              </span>
            </div>
          </div>

          {/* 角色场景切换器 */}
          <div style={{ marginTop: 10 }}>
            <div style={{ fontSize: 10, color: '#a1a1aa', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 4 }}>
              <SwapOutlined style={{ fontSize: 10 }} />
              工作场景
            </div>
            <Select
              value={currentRole.id}
              onChange={(v) => setRole(v)}
              style={{ width: '100%' }}
              options={roleProfiles.map((r) => ({ value: r.id, label: r.name }))}
              optionRender={(opt) => {
                const r = roleProfiles.find((x) => x.id === opt.value);
                if (!r) return null;
                return (
                  <div style={{ padding: '2px 0' }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: '#09090b' }}>{r.name}</div>
                    <div style={{ fontSize: 10, color: '#71717a', marginTop: 2, lineHeight: 1.4 }}>{r.description}</div>
                  </div>
                );
              }}
              dropdownStyle={{ minWidth: 320 }}
            />
            <div style={{ fontSize: 10, color: '#71717a', marginTop: 4, lineHeight: 1.5 }}>
              当前 scope: <strong style={{ color: '#09090b' }}>{currentRole.scope.label}</strong>
              {currentRole.scope.detail && <span style={{ color: '#a1a1aa' }}> · {currentRole.scope.detail}</span>}
            </div>
          </div>
        </div>
      ),
    },
    { type: 'divider' },
    { key: 'profile',  icon: <UserOutlined />,    label: '个人设置', onClick: () => navigate('/profile') },
    { key: 'settings', icon: <SettingOutlined />, label: '偏好',     onClick: () => navigate('/preferences') },
    { type: 'divider' },
    { key: 'logout',   icon: <LogoutOutlined />,  label: '退出登录', danger: true, onClick: handleLogout },
  ];

  return (
    <AntHeader
      style={{
        padding: '0 20px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        background: '#fafaf9',
        boxShadow: 'none',
        position: 'relative',
        zIndex: 10,
      }}
    >
      <div style={{ width: 232 }} />

      <Space size={16}>
        {/* 告警预览 */}
        <Dropdown
          placement="bottomRight" trigger={['click']}
          dropdownRender={() => (
            <NotificationPanel
              title="告警"
              icon={<BellOutlined style={{ color: '#dc2626' }} />}
              messages={alertPreviews}
              onItemClick={(m) => navigate(`/messages?cat=${m.category}`)}
              onViewAll={() => navigate('/messages?cat=alert')}
              emptyText="近期无告警"
            />
          )}
        >
          <Badge count={unreadAlerts} size="small" offset={[-2, 4]}>
            <BellOutlined style={{ fontSize: 16, color: '#3f3f46', cursor: 'pointer' }} />
          </Badge>
        </Dropdown>

        {/* 任务/协作预览 */}
        <Dropdown
          placement="bottomRight" trigger={['click']}
          dropdownRender={() => (
            <NotificationPanel
              title="消息"
              icon={<MessageOutlined style={{ color: '#2563eb' }} />}
              messages={msgPreviews}
              onItemClick={(m) => navigate(`/messages?cat=${m.category}`)}
              onViewAll={() => navigate('/messages')}
              emptyText="近期无消息"
            />
          )}
        >
          <Badge count={unreadTaskChat} size="small" offset={[-2, 4]}>
            <MessageOutlined style={{ fontSize: 16, color: '#3f3f46', cursor: 'pointer' }} />
          </Badge>
        </Dropdown>

        <div style={{ width: 1, height: 18, background: 'rgba(9,9,11,0.08)' }} />
        <Dropdown menu={{ items: dropdownItems }} placement="bottomRight" trigger={['click']}>
          <Space size={8} style={{ cursor: 'pointer' }}>
            <Avatar size={26} style={{
              background: 'linear-gradient(135deg, #2563eb 0%, #3b82f6 100%)',
              fontSize: 11, fontWeight: 600,
            }}>{currentUser.displayName.charAt(0)}</Avatar>
            <span style={{ fontSize: 13, fontWeight: 500, color: '#09090b' }}>{currentUser.displayName}</span>
          </Space>
        </Dropdown>
      </Space>
    </AntHeader>
  );
}

function NotificationPanel({ title, icon, messages, onItemClick, onViewAll, emptyText }: {
  title: string;
  icon: React.ReactNode;
  messages: MessageItem[];
  onItemClick: (m: MessageItem) => void;
  onViewAll: () => void;
  emptyText: string;
}) {
  return (
    <div style={{
      width: 360, background: '#ffffff', borderRadius: 8,
      boxShadow: '0 8px 24px -8px rgba(15,23,42,0.18), 0 0 0 1px rgba(9,9,11,0.06)',
      overflow: 'hidden',
    }}>
      <div style={{
        padding: '10px 14px',
        display: 'flex', alignItems: 'center', gap: 8,
        borderBottom: '1px solid rgba(9,9,11,0.06)',
        background: '#fafaf9',
      }}>
        <span style={{ fontSize: 14 }}>{icon}</span>
        <span style={{ fontSize: 13, fontWeight: 600, color: '#09090b' }}>{title}</span>
        <span style={{ marginLeft: 'auto', fontSize: 11, color: '#71717a', fontFamily: mono }}>
          最近 {messages.length} 条
        </span>
      </div>

      <div style={{ maxHeight: 380, overflowY: 'auto' }}>
        {messages.length === 0 && (
          <div style={{ padding: 30, textAlign: 'center', color: '#a1a1aa', fontSize: 12 }}>
            {emptyText}
          </div>
        )}
        {messages.map((m) => {
          const cc = catColor[m.category];
          const unread = m.status === 'unread';
          return (
            <button key={m.id}
              onClick={() => onItemClick(m)}
              style={{
                width: '100%', display: 'flex', flexDirection: 'column', gap: 4,
                padding: '10px 14px',
                border: 'none', cursor: 'pointer', textAlign: 'left',
                background: unread ? '#ffffff' : '#fafaf9',
                borderBottom: '1px solid rgba(9,9,11,0.04)',
                position: 'relative', fontFamily: 'inherit',
                transition: 'background 100ms',
              }}
              onMouseEnter={(e) => { e.currentTarget.style.background = '#f4f4f5'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = unread ? '#ffffff' : '#fafaf9'; }}
            >
              {unread && (
                <span style={{
                  position: 'absolute', left: 0, top: 8, bottom: 8, width: 3,
                  background: '#2563eb', borderRadius: '0 2px 2px 0',
                }} />
              )}
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{
                  fontSize: 10, fontWeight: 600,
                  padding: '1px 5px', borderRadius: 3,
                  background: cc.bg, color: cc.fg,
                  height: 16, lineHeight: '14px',
                }}>{cc.label}</span>
                {m.priority === 'urgent' && (
                  <span style={{
                    fontSize: 10, fontWeight: 600, color: '#dc2626',
                    padding: '1px 5px', borderRadius: 3, background: '#fee2e2',
                    height: 16, lineHeight: '14px',
                  }}>紧急</span>
                )}
                <span style={{ marginLeft: 'auto', fontSize: 10, color: '#a1a1aa', fontFamily: mono }}>
                  {fmtTimeShort(m.sentAt)}
                </span>
              </div>
              <div style={{
                fontSize: 12, fontWeight: unread ? 600 : 500, color: '#09090b',
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              }}>{m.title}</div>
              <div style={{
                fontSize: 11, color: '#71717a',
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              }}>{m.sender.name} · {m.summary}</div>
            </button>
          );
        })}
      </div>

      <button onClick={onViewAll}
        style={{
          width: '100%', padding: '10px 14px',
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4,
          border: 'none', borderTop: '1px solid rgba(9,9,11,0.06)',
          background: '#ffffff', cursor: 'pointer',
          fontSize: 12, fontWeight: 500, color: '#2563eb', fontFamily: 'inherit',
        }}
        onMouseEnter={(e) => { e.currentTarget.style.background = '#eff6ff'; }}
        onMouseLeave={(e) => { e.currentTarget.style.background = '#ffffff'; }}
      >
        查看全部 <RightOutlined style={{ fontSize: 10 }} />
      </button>
    </div>
  );
}
