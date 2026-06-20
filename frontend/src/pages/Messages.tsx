import { useMemo, useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Button, Input, Select, Space, Avatar, message as antdMessage, Tooltip,
} from 'antd';
import {
  BellOutlined, MessageOutlined, TeamOutlined, SettingOutlined,
  SafetyCertificateOutlined, InboxOutlined, SearchOutlined,
  CheckOutlined, FormOutlined, FolderOpenOutlined, RightOutlined,
  ArrowLeftOutlined,
} from '@ant-design/icons';
import { useHideChromeOnMount } from '@/stores/ui';
import { useApiQuery } from '@/hooks/useApi';
import { messagesApi } from '@/api/message';
import { StatusPill } from '@/components/ui';
import { EmptyState, CardListSkeleton, TableSkeleton } from '@/components/EmptyState';
import type { MessageItem, MessageCategory, MessagePriority, MessageStatus } from '@/types';

const mono = "ui-monospace, SFMono-Regular, Menlo, monospace";

const catConf: Record<MessageCategory, { label: string; icon: React.ReactNode; color: string; bg: string }> = {
  task:     { label: '任务', icon: <InboxOutlined />,             color: '#2563eb', bg: '#dbeafe' },
  alert:    { label: '告警', icon: <BellOutlined />,              color: '#dc2626', bg: '#fee2e2' },
  chat:     { label: '协作', icon: <TeamOutlined />,              color: '#16a34a', bg: '#dcfce7' },
  system:   { label: '系统', icon: <SettingOutlined />,           color: '#71717a', bg: '#f4f4f5' },
  approval: { label: '审批', icon: <SafetyCertificateOutlined />, color: '#a855f7', bg: '#f3e8ff' },
};

const prConf: Record<MessagePriority, { label: string; tone: 'danger' | 'warning' | 'neutral' }> = {
  urgent: { label: '紧急', tone: 'danger' },
  high:   { label: '高',   tone: 'warning' },
  normal: { label: '普通', tone: 'neutral' },
};

function fmtTime(s: string) {
  const d = new Date(s);
  const now = new Date();
  const diffMin = Math.floor((now.getTime() - d.getTime()) / 60000);
  if (diffMin < 1) return '刚刚';
  if (diffMin < 60) return `${diffMin} 分钟前`;
  if (diffMin < 60 * 24) return `${Math.floor(diffMin / 60)} 小时前`;
  if (diffMin < 60 * 24 * 7) return `${Math.floor(diffMin / 60 / 24)} 天前`;
  return d.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function fmtAbs(s: string) {
  return new Date(s).toLocaleString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

type CatKey = MessageCategory | 'all';

export default function Messages() {
  useHideChromeOnMount();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const initialCat = (params.get('cat') as CatKey | null) ?? 'all';

  const { data: msgPage, isLoading } = useApiQuery(['messages', 'list'], () => messagesApi.list({ page: 1, size: 500 }));
  const [list, setList] = useState<MessageItem[]>([]);
  useEffect(() => { if (msgPage?.items) setList(msgPage.items); }, [msgPage]);
  const [activeCat, setActiveCat] = useState<CatKey>(initialCat);
  const [statusFilter, setStatusFilter] = useState<MessageStatus | 'all'>('unread');
  const [timeRange, setTimeRange] = useState<'24h' | '7d' | '30d' | 'all'>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // sync ?cat=
  useEffect(() => {
    if (activeCat === 'all') params.delete('cat');
    else params.set('cat', activeCat);
    setParams(params, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCat]);

  const unreadByCat = useMemo(() => {
    const map: Record<CatKey, number> = { all: 0, task: 0, alert: 0, chat: 0, system: 0, approval: 0 };
    for (const m of list) {
      if (m.status === 'unread') {
        map[m.category]++;
        map.all++;
      }
    }
    return map;
  }, [list]);

  const filtered = useMemo(() => {
    const now = Date.now();
    return list.filter((m) => {
      if (activeCat !== 'all' && m.category !== activeCat) return false;
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      if (timeRange !== 'all') {
        const span = timeRange === '24h' ? 24 * 3600e3 : timeRange === '7d' ? 7 * 86400e3 : 30 * 86400e3;
        if (now - new Date(m.sentAt).getTime() > span) return false;
      }
      if (query.trim()) {
        const q = query.toLowerCase();
        if (!m.title.toLowerCase().includes(q) &&
            !m.summary.toLowerCase().includes(q) &&
            !m.sender.name.toLowerCase().includes(q)) return false;
      }
      return true;
    }).sort((a, b) => new Date(b.sentAt).getTime() - new Date(a.sentAt).getTime());
  }, [list, activeCat, statusFilter, timeRange, query]);

  const selected = useMemo(
    () => filtered.find((m) => m.id === selectedId) ?? filtered[0],
    [filtered, selectedId],
  );

  const markRead = (id: string) => {
    setList((cur) => cur.map((m) => m.id === id ? { ...m, status: 'read' as MessageStatus } : m));
  };

  const markAllRead = () => {
    setList((cur) => cur.map((m) => m.status === 'unread' ? { ...m, status: 'read' as MessageStatus } : m));
    antdMessage.success('已全部标为已读');
  };

  const archive = (id: string) => {
    setList((cur) => cur.map((m) => m.id === id ? { ...m, status: 'archived' as MessageStatus } : m));
    antdMessage.success('已归档');
  };

  return (
    <div style={{
      margin: -24, height: '100vh',
      display: 'flex', flexDirection: 'column',
      background: '#ffffff',
    }}>
      {/* Banner */}
      <div style={{
        flexShrink: 0, height: 52, padding: '0 20px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16,
        background: '#ffffff', boxShadow: '0 1px 0 rgba(15,23,42,0.04)',
      }}>
        <Space size={12}>
          <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/dashboard')} />
          <div style={{
            width: 36, height: 36, borderRadius: 8, flexShrink: 0,
            background: '#dbeafe', color: '#2563eb',
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17,
          }}>
            <MessageOutlined />
          </div>
          <div style={{ lineHeight: 1.3 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }}>
                消息中心
              </h2>
              <StatusPill tone="info" dot>{unreadByCat.all} 未读</StatusPill>
            </div>
            <div style={{ display: 'flex', gap: 10, fontSize: 11, color: '#71717a', marginTop: 2 }}>
              <span>药师工作台</span>
              <span style={{ color: '#d4d4d8' }}>·</span>
              <span>任务 / 告警 / 协作 / 系统 / 审批</span>
            </div>
          </div>
        </Space>
        <Space size={6}>
          <Input
            allowClear prefix={<SearchOutlined style={{ color: '#a1a1aa' }} />}
            placeholder="搜索消息" size="small" value={query} onChange={(e) => setQuery(e.target.value)}
            style={{ width: 220 }}
          />
          <Select size="small" value={timeRange} onChange={setTimeRange} style={{ width: 110 }}
            options={[
              { value: '24h', label: '近 24 小时' },
              { value: '7d',  label: '近 7 天' },
              { value: '30d', label: '近 30 天' },
              { value: 'all', label: '全部时间' },
            ]}
          />
          <Select size="small" value={statusFilter} onChange={setStatusFilter} style={{ width: 100 }}
            options={[
              { value: 'unread',   label: '未读' },
              { value: 'read',     label: '已读' },
              { value: 'archived', label: '已归档' },
              { value: 'all',      label: '全部' },
            ]}
          />
          <Button size="small" icon={<CheckOutlined />} onClick={markAllRead}>批量标已读</Button>
        </Space>
      </div>

      {/* 三栏 */}
      <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: '280px 380px 1fr', borderTop: '1px solid rgba(9,9,11,0.04)' }}>
        {/* 左：类别 nav */}
        <div style={{
          borderRight: '1px solid rgba(9,9,11,0.06)',
          background: '#fafaf9', padding: '14px 12px', overflowY: 'auto',
        }}>
          <div style={{
            fontSize: 10, fontWeight: 600, letterSpacing: '0.1em',
            textTransform: 'uppercase', color: '#a1a1aa', padding: '4px 10px 8px',
          }}>类别</div>
          <CatRow active={activeCat === 'all'} onClick={() => setActiveCat('all')}
            icon={<InboxOutlined />} label="全部" unread={unreadByCat.all} total={list.length}
            color="#3f3f46" bg="#e4e4e7" />
          <div style={{ height: 8 }} />
          {(Object.keys(catConf) as MessageCategory[]).map((c) => {
            const cf = catConf[c];
            const total = list.filter((m) => m.category === c).length;
            return (
              <CatRow key={c}
                active={activeCat === c}
                onClick={() => setActiveCat(c)}
                icon={cf.icon} label={cf.label} unread={unreadByCat[c]} total={total}
                color={cf.color} bg={cf.bg}
              />
            );
          })}

          <div style={{ marginTop: 18, padding: '10px 12px', borderRadius: 6, background: '#ffffff', border: '1px solid rgba(9,9,11,0.06)' }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: '#3f3f46', marginBottom: 6 }}>提示</div>
            <div style={{ fontSize: 11, color: '#71717a', lineHeight: 1.55 }}>
              告警/审批消息会推送到偏好里设置的通道（短信 / 钉钉）。
            </div>
          </div>
        </div>

        {/* 中：列表 */}
        <div style={{
          borderRight: '1px solid rgba(9,9,11,0.06)',
          overflowY: 'auto', background: '#ffffff',
        }}>
          <div style={{
            position: 'sticky', top: 0, zIndex: 2, background: '#ffffff',
            padding: '10px 14px', borderBottom: '1px solid rgba(9,9,11,0.04)',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          }}>
            <div style={{ fontSize: 11, color: '#71717a' }}>
              共 <strong style={{ color: '#09090b', fontFamily: mono }}>{filtered.length}</strong> 条
              {statusFilter !== 'all' && <> · {statusFilter === 'unread' ? '仅未读' : statusFilter === 'archived' ? '仅归档' : '仅已读'}</>}
            </div>
            <div style={{ fontSize: 11, color: '#a1a1aa' }}>按时间倒序</div>
          </div>

          {filtered.length === 0 && (
            <div style={{ padding: 60, textAlign: 'center', color: '#a1a1aa', fontSize: 13 }}>
              <InboxOutlined style={{ fontSize: 28, color: '#d4d4d8', marginBottom: 10 }} />
              <div>暂无消息</div>
            </div>
          )}

          {filtered.map((m) => {
            const cf = catConf[m.category];
            const active = selected?.id === m.id;
            const unread = m.status === 'unread';
            return (
              <div
                key={m.id}
                onClick={() => { setSelectedId(m.id); if (unread) markRead(m.id); }}
                style={{
                  position: 'relative', cursor: 'pointer',
                  padding: '12px 14px 12px 18px',
                  borderBottom: '1px solid rgba(9,9,11,0.04)',
                  background: active ? '#eff6ff' : unread ? '#ffffff' : '#fafaf9',
                  transition: 'background 100ms',
                }}
                onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = '#f8fafc'; }}
                onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = unread ? '#ffffff' : '#fafaf9'; }}
              >
                {unread && (
                  <div style={{
                    position: 'absolute', left: 0, top: 8, bottom: 8, width: 4,
                    background: '#2563eb', borderRadius: '0 2px 2px 0',
                  }} />
                )}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <span style={{
                    display: 'inline-flex', alignItems: 'center', gap: 4,
                    padding: '1px 6px', borderRadius: 3,
                    background: cf.bg, color: cf.color,
                    fontSize: 10, fontWeight: 600, height: 18, lineHeight: '16px',
                  }}>
                    {cf.icon} {cf.label}
                  </span>
                  {m.priority !== 'normal' && (
                    <StatusPill tone={prConf[m.priority]?.tone}>{prConf[m.priority]?.label ?? '—'}</StatusPill>
                  )}
                  <span style={{ marginLeft: 'auto', fontSize: 10, color: '#a1a1aa', fontFamily: mono }}>
                    {fmtTime(m.sentAt)}
                  </span>
                </div>
                <div style={{
                  fontSize: 13, fontWeight: unread ? 600 : 500, color: '#09090b',
                  lineHeight: 1.4, marginBottom: 4,
                  overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 1, WebkitBoxOrient: 'vertical',
                }}>{m.title}</div>
                <div style={{
                  fontSize: 11, color: '#71717a', lineHeight: 1.5,
                  overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
                }}>{m.summary}</div>
                <div style={{ marginTop: 4, fontSize: 10, color: '#a1a1aa' }}>
                  {m.sender.name}
                </div>
              </div>
            );
          })}
        </div>

        {/* 右：详情 */}
        <div style={{ overflowY: 'auto', padding: 24, background: '#ffffff' }}>
          {!selected && (
            <div style={{ padding: 60, textAlign: 'center', color: '#a1a1aa', fontSize: 13 }}>
              <MessageOutlined style={{ fontSize: 28, color: '#d4d4d8', marginBottom: 10 }} />
              <div>选择一条消息查看详情</div>
            </div>
          )}
          {selected && <DetailPane msg={selected} onArchive={() => archive(selected.id)} onMarkRead={() => markRead(selected.id)} />}
        </div>
      </div>
    </div>
  );
}

function CatRow({ active, onClick, icon, label, unread, total, color, bg }: {
  active: boolean; onClick: () => void;
  icon: React.ReactNode; label: string; unread: number; total: number;
  color: string; bg: string;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        width: '100%', display: 'flex', alignItems: 'center', gap: 10,
        padding: '8px 12px', borderRadius: 6, marginBottom: 2,
        border: 'none', cursor: 'pointer', textAlign: 'left',
        background: active ? '#ffffff' : 'transparent',
        boxShadow: active ? '0 0 0 1px rgba(9,9,11,0.08), 0 1px 2px rgba(9,9,11,0.04)' : 'none',
        transition: 'background 120ms',
      }}
      onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = 'rgba(9,9,11,0.03)'; }}
      onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = 'transparent'; }}
    >
      <span style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        width: 26, height: 26, borderRadius: 5,
        background: bg, color, fontSize: 13,
      }}>{icon}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13, fontWeight: active ? 600 : 500, color: '#09090b' }}>{label}</div>
        <div style={{ fontSize: 10, color: '#a1a1aa', fontFamily: mono }}>
          {total} 条
        </div>
      </div>
      {unread > 0 && (
        <span style={{
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          minWidth: 22, height: 18, padding: '0 6px',
          borderRadius: 9, background: '#2563eb', color: '#ffffff',
          fontSize: 10, fontWeight: 600, fontFamily: mono,
        }}>{unread}</span>
      )}
    </button>
  );
}

function DetailPane({ msg, onArchive, onMarkRead }: {
  msg: MessageItem; onArchive: () => void; onMarkRead: () => void;
}) {
  const cf = catConf[msg.category];
  const navigate = useNavigate();
  return (
    <div style={{ maxWidth: 820 }}>
      {/* 头 */}
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, marginBottom: 20 }}>
        <Avatar size={40} style={{
          background: msg.sender.avatarColor ?? '#71717a',
          fontSize: 15, fontWeight: 600, flexShrink: 0,
        }}>{msg.sender.name.charAt(0)}</Avatar>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
            <span style={{
              display: 'inline-flex', alignItems: 'center', gap: 4,
              padding: '1px 6px', borderRadius: 3,
              background: cf.bg, color: cf.color,
              fontSize: 11, fontWeight: 600, height: 18, lineHeight: '16px',
            }}>
              {cf.icon} {cf.label}
            </span>
            {msg.priority !== 'normal' && (
              <StatusPill tone={prConf[msg.priority]?.tone} dot>{prConf[msg.priority]?.label ?? '—'}</StatusPill>
            )}
            {msg.status === 'archived' && <StatusPill tone="neutral">已归档</StatusPill>}
          </div>
          <h2 style={{
            margin: 0, fontSize: 20, fontWeight: 600, color: '#09090b',
            letterSpacing: '-0.015em', lineHeight: 1.3,
          }}>{msg.title}</h2>
          <div style={{ marginTop: 6, fontSize: 12, color: '#71717a' }}>
            <span style={{ color: '#09090b', fontWeight: 500 }}>{msg.sender.name}</span>
            {msg.sender.role && <span style={{ color: '#a1a1aa' }}> · {msg.sender.role}</span>}
            <span style={{ color: '#d4d4d8', margin: '0 8px' }}>·</span>
            <Tooltip title={fmtAbs(msg.sentAt)}>
              <span style={{ fontFamily: mono }}>{fmtTime(msg.sentAt)}</span>
            </Tooltip>
          </div>
        </div>
      </div>

      {/* 正文 */}
      <div style={{
        padding: 18, borderRadius: 8,
        background: '#fafaf9', border: '1px solid rgba(9,9,11,0.06)',
        fontSize: 13, color: '#0f172a', lineHeight: 1.75, whiteSpace: 'pre-wrap',
        marginBottom: 18,
      }}>
        {msg.body}
      </div>

      {/* 关联资源 */}
      {msg.related && msg.related.length > 0 && (
        <div style={{ marginBottom: 18 }}>
          <div style={{
            fontSize: 10, fontWeight: 600, letterSpacing: '0.08em',
            textTransform: 'uppercase', color: '#71717a', marginBottom: 8,
          }}>关联资源</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {msg.related.map((r, i) => (
              <button key={i}
                onClick={() => navigate(r.link)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 10, width: '100%',
                  padding: '8px 12px', borderRadius: 6,
                  background: '#ffffff', border: '1px solid rgba(9,9,11,0.08)',
                  cursor: 'pointer', textAlign: 'left',
                  transition: 'all 120ms',
                }}
                onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#2563eb'; e.currentTarget.style.background = '#eff6ff'; }}
                onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'rgba(9,9,11,0.08)'; e.currentTarget.style.background = '#ffffff'; }}
              >
                <span style={{
                  fontSize: 10, fontWeight: 600, fontFamily: mono,
                  padding: '1px 6px', borderRadius: 3,
                  background: '#dbeafe', color: '#2563eb',
                }}>{r.type.toUpperCase()}</span>
                <span style={{ fontSize: 12, color: '#09090b', flex: 1 }}>{r.label}</span>
                <span style={{ fontSize: 11, color: '#a1a1aa', fontFamily: mono }}>{String(r.id)}</span>
                <RightOutlined style={{ fontSize: 11, color: '#a1a1aa' }} />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 操作 */}
      <div style={{
        display: 'flex', gap: 8, paddingTop: 18,
        borderTop: '1px solid rgba(9,9,11,0.06)',
      }}>
        {msg.actionLabel && msg.related?.[0] && (
          <Button type="primary" onClick={() => navigate(msg.related![0].link)}>
            {msg.actionLabel}
          </Button>
        )}
        {msg.status === 'unread' && (
          <Button icon={<CheckOutlined />} onClick={onMarkRead}>标为已读</Button>
        )}
        <Button icon={<FormOutlined />} onClick={() => antdMessage.warning('真实消息回复接口尚未接入，当前不能执行')}>回复</Button>
        <Button icon={<FolderOpenOutlined />} onClick={onArchive}>归档</Button>
        <Button onClick={() => antdMessage.warning('真实消息转发接口尚未接入，当前不能执行')}>转发</Button>
      </div>
    </div>
  );
}
