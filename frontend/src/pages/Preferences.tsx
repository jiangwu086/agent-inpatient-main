import { useRef, useState, useEffect } from 'react';
import { useApiQuery } from '@/hooks/useApi';
import { profileApi } from '@/api/profile';
import { Button, Switch, Radio, Select, InputNumber, message as antdMessage } from 'antd';
import {
  SaveOutlined, ReloadOutlined, BgColorsOutlined, AppstoreOutlined,
  EyeOutlined, ThunderboltOutlined, BellOutlined, FormatPainterOutlined,
  LockOutlined,
} from '@ant-design/icons';
import { useSectionSpy } from '@/components/clinical/his';
import { Surface, StatusPill } from '@/components/ui';
import { roleProfiles } from '@/mock/roles';
import { useCurrentRole } from '@/stores/role';
import type { Preferences, MessageCategory, NotificationChannel } from '@/types';

const mono = "ui-monospace, SFMono-Regular, Menlo, monospace";

const defaultPreferences: Preferences = {
  appearance: { theme: 'light', accent: 'blue', fontSize: 'medium', dense: false, monoFont: 'jetbrains' },
  workScene: { roleId: 'pharmacist' },
  defaultView: {
    patients: 'cards', cohorts: 'cards', agents: 'cards', skills: 'cards', knowledge: 'cards', pageSize: 20,
  },
  shortcuts: [
    { id: 'sc-1',  combo: '⌘ K',         label: '全局搜索 / 命令面板',   category: '导航' },
    { id: 'sc-2',  combo: 'G P',          label: '跳转 患者列表',          category: '导航' },
    { id: 'sc-3',  combo: 'G C',          label: '跳转 群组',              category: '导航' },
    { id: 'sc-4',  combo: 'G A',          label: '跳转 智能体',            category: '导航' },
    { id: 'sc-5',  combo: 'G R',          label: '跳转 报告',              category: '导航' },
    { id: 'sc-6',  combo: 'G K',          label: '跳转 知识库',            category: '导航' },
    { id: 'sc-7',  combo: 'G D',          label: '跳转 工作台',            category: '导航' },
    { id: 'sc-8',  combo: 'M',            label: '打开消息中心',            category: '消息' },
    { id: 'sc-9',  combo: 'N',            label: '新建（当前列表）',       category: '操作' },
    { id: 'sc-10', combo: 'E',            label: '编辑（当前项）',         category: '操作' },
    { id: 'sc-11', combo: 'A',            label: '审批 / 采纳',            category: '操作' },
    { id: 'sc-12', combo: 'X',            label: '驳回 / 标为不采纳',      category: '操作' },
    { id: 'sc-13', combo: '/',            label: '聚焦搜索',                category: '导航' },
    { id: 'sc-14', combo: 'Esc',          label: '关闭 Modal / 抽屉',       category: '导航' },
    { id: 'sc-15', combo: 'Shift + ?',    label: '快捷键速查',              category: '帮助' },
  ],
  notifications: {
    task:     { inapp: true,  email: false, sms: false, dingtalk: true },
    alert:    { inapp: true,  email: true,  sms: true,  dingtalk: true },
    chat:     { inapp: true,  email: false, sms: false, dingtalk: true },
    system:   { inapp: true,  email: false, sms: false, dingtalk: false },
    approval: { inapp: true,  email: true,  sms: false, dingtalk: true },
  },
  data: { timeFormat: '24h', dateMode: 'relative', thousandSeparator: true, timezone: 'Asia/Shanghai', language: 'zh-CN' },
  privacy: { showPatientAvatar: false, auditMyActions: true, autoLockMin: 15 },
};

const sections = [
  { id: 'sec-appearance',  label: '外观',     icon: <BgColorsOutlined /> },
  { id: 'sec-scene',       label: '工作场景', icon: <AppstoreOutlined /> },
  { id: 'sec-default',     label: '默认视图', icon: <EyeOutlined /> },
  { id: 'sec-shortcuts',   label: '快捷键',   icon: <ThunderboltOutlined /> },
  { id: 'sec-notif',       label: '通知偏好', icon: <BellOutlined /> },
  { id: 'sec-data',        label: '数据展示', icon: <FormatPainterOutlined /> },
  { id: 'sec-privacy',     label: '隐私',     icon: <LockOutlined />, accent: true },
];

const catLabel: Record<MessageCategory, string> = {
  task: '任务', alert: '告警', chat: '协作', system: '系统', approval: '审批',
};

const chanLabel: Record<NotificationChannel, string> = {
  inapp: '系统内', email: '邮件', sms: '短信', dingtalk: '钉钉',
};

export default function PreferencesPage() {
  const [prefs, setPrefs] = useState<Preferences>(defaultPreferences);
  const [dirty, setDirty] = useState(false);
  const { data: realPrefs } = useApiQuery(['iam', 'preferences'], () => profileApi.getPreferences());
  useEffect(() => {
    if (realPrefs && Object.keys(realPrefs).length > 0) {
      setPrefs((p) => ({ ...p, ...realPrefs }));
    }
  }, [realPrefs]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [activeId] = useSectionSpy(scrollRef, 'sec-appearance', 0);
  const currentRole = useCurrentRole();

  const update = (patch: Partial<Preferences>) => {
    setPrefs((p) => ({ ...p, ...patch }));
    setDirty(true);
  };

  return (
    <div>
      <div style={{
        display: 'grid', gridTemplateColumns: '200px 1fr', gap: 16,
        height: 'calc(100vh - 120px)', minHeight: 480,
      }}>
        {/* 左侧 SectionNav */}
        <Surface padding={8} style={{ alignSelf: 'flex-start', position: 'sticky', top: 16 }}>
          {sections.map((s) => {
            const active = s.id === activeId;
            return (
              <button key={s.id}
                onClick={() => {
                  const root = scrollRef.current;
                  const el = root?.querySelector('#' + s.id) as HTMLElement | null;
                  if (!root || !el) return;
                  const elTop = el.getBoundingClientRect().top - root.getBoundingClientRect().top;
                  root.scrollTo({ top: root.scrollTop + elTop - 8, behavior: 'smooth' });
                }}
                style={{
                  width: '100%', display: 'flex', alignItems: 'center', gap: 10,
                  padding: '8px 10px', borderRadius: 5, marginBottom: 2,
                  border: 'none', cursor: 'pointer', textAlign: 'left',
                  background: active ? '#eff6ff' : 'transparent',
                  color: active ? '#2563eb' : (s.accent ? '#3f3f46' : '#52525b'),
                  fontSize: 12, fontWeight: active ? 600 : 500,
                  transition: 'all 120ms', fontFamily: 'inherit',
                }}
                onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = '#f4f4f5'; }}
                onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = 'transparent'; }}
              >
                <span style={{
                  width: 5, height: 5, borderRadius: 3, flexShrink: 0,
                  background: active ? '#2563eb' : (s.accent ? '#d97706' : '#cbd5e1'),
                }} />
                <span style={{ fontSize: 12 }}>{s.icon}</span>
                {s.label}
              </button>
            );
          })}
        </Surface>

        {/* 右侧滚动内容 */}
        <div ref={scrollRef} style={{
          overflowY: 'auto', paddingRight: 8, scrollbarGutter: 'stable',
          position: 'relative',
        }}>
          {/* 浮动保存条 */}
          <div style={{
            position: 'sticky', top: 0, zIndex: 10,
            display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 8,
            padding: '6px 4px 10px',
            background: 'linear-gradient(to bottom, rgba(250,250,249,0.95) 70%, rgba(250,250,249,0))',
            backdropFilter: 'saturate(180%) blur(8px)',
            WebkitBackdropFilter: 'saturate(180%) blur(8px)',
          }}>
            {dirty
              ? <StatusPill tone="warning" dot>有未保存修改</StatusPill>
              : <StatusPill tone="success" dot>已同步</StatusPill>}
            <Button size="small" icon={<ReloadOutlined />} onClick={() => {
              setPrefs(defaultPreferences); setDirty(false);
              antdMessage.success('已恢复默认偏好');
            }}>重置</Button>
            <Button size="small" type="primary" icon={<SaveOutlined />} disabled={!dirty}
              onClick={() => { setDirty(false); antdMessage.success('偏好已保存'); }}>
              保存全部
            </Button>
          </div>

          {/* 外观 */}
          <Section id="sec-appearance" title="外观">
            <Row label="主题" desc="切换深色或跟随系统">
              <Radio.Group value={prefs.appearance.theme} onChange={(e) => update({ appearance: { ...prefs.appearance, theme: e.target.value } })}>
                <Radio.Button value="light">亮色</Radio.Button>
                <Radio.Button value="dark">暗色</Radio.Button>
                <Radio.Button value="system">跟随系统</Radio.Button>
              </Radio.Group>
            </Row>
            <Row label="配色" desc="影响按钮、链接、激活态">
              <div style={{ display: 'flex', gap: 8 }}>
                {([
                  { v: 'blue',   c: '#2563eb' },
                  { v: 'green',  c: '#16a34a' },
                  { v: 'violet', c: '#7c3aed' },
                  { v: 'amber',  c: '#d97706' },
                ] as const).map((opt) => (
                  <button key={opt.v}
                    onClick={() => update({ appearance: { ...prefs.appearance, accent: opt.v } })}
                    style={{
                      width: 32, height: 32, borderRadius: 6,
                      background: opt.c, border: prefs.appearance.accent === opt.v ? '3px solid #09090b' : '3px solid transparent',
                      cursor: 'pointer', boxShadow: prefs.appearance.accent === opt.v ? `0 0 0 3px ${opt.c}33` : 'none',
                    }} />
                ))}
              </div>
            </Row>
            <Row label="字体大小" desc="影响主要文本与表格行高">
              <Radio.Group value={prefs.appearance.fontSize} onChange={(e) => update({ appearance: { ...prefs.appearance, fontSize: e.target.value } })}>
                <Radio.Button value="small">小</Radio.Button>
                <Radio.Button value="medium">中</Radio.Button>
                <Radio.Button value="large">大</Radio.Button>
              </Radio.Group>
            </Row>
            <Row label="致密模式" desc="缩小表格与卡片的内外边距，提升信息密度">
              <Switch checked={prefs.appearance.dense}
                onChange={(v) => update({ appearance: { ...prefs.appearance, dense: v } })} />
            </Row>
            <Row label="等宽字体" desc="工号 / 床号 / Token 等显示" last>
              <Select value={prefs.appearance.monoFont} style={{ width: 200 }}
                onChange={(v) => update({ appearance: { ...prefs.appearance, monoFont: v } })}
                options={[
                  { value: 'jetbrains', label: 'JetBrains Mono' },
                  { value: 'sf',        label: 'SF Mono' },
                  { value: 'menlo',     label: 'Menlo' },
                ]}
              />
            </Row>
          </Section>

          {/* 工作场景 */}
          <Section id="sec-scene" title="工作场景">
            <div style={{ padding: '12px 0' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                <span style={{ fontSize: 13, color: '#71717a' }}>当前角色：</span>
                <StatusPill tone="info" dot>{currentRole.name}</StatusPill>
                <span style={{ fontSize: 11, color: '#a1a1aa' }}>scope: {currentRole.scope.label}</span>
              </div>
              <div style={{ fontSize: 12, color: '#71717a', lineHeight: 1.65, padding: '10px 12px', background: '#fafaf9', borderRadius: 5, border: '1px solid rgba(9,9,11,0.04)' }}>
                工作场景影响工作台默认布局、任务桶 visible buckets 与 scope。<br />
                切换入口在右上角头像 dropdown 中。可选：
                <span style={{ display: 'inline-flex', gap: 6, marginLeft: 6, flexWrap: 'wrap', verticalAlign: 'middle' }}>
                  {roleProfiles.map((r) => (
                    <StatusPill key={r.id} tone="neutral">{r.name}</StatusPill>
                  ))}
                </span>
              </div>
            </div>
          </Section>

          {/* 默认视图 */}
          <Section id="sec-default" title="默认视图">
            {(['patients', 'cohorts', 'agents', 'skills', 'knowledge'] as const).map((key, i, arr) => (
              <Row key={key}
                label={{ patients: '患者列表', cohorts: '群组列表', agents: '智能体列表', skills: 'Skill 列表', knowledge: '知识库列表' }[key]}
                desc="进入该列表时的默认视图模式"
                last={false}
              >
                <Radio.Group value={prefs.defaultView[key]}
                  onChange={(e) => update({ defaultView: { ...prefs.defaultView, [key]: e.target.value } })}>
                  <Radio.Button value="cards">卡片</Radio.Button>
                  <Radio.Button value="list">列表</Radio.Button>
                </Radio.Group>
                {i === arr.length - 1 ? null : null}
              </Row>
            ))}
            <Row label="默认每页条数" desc="所有列表的默认 pageSize" last>
              <Select value={prefs.defaultView.pageSize} style={{ width: 120 }}
                onChange={(v) => update({ defaultView: { ...prefs.defaultView, pageSize: v } })}
                options={[10, 20, 50, 100].map((v) => ({ value: v, label: `${v} 条` }))}
              />
            </Row>
          </Section>

          {/* 快捷键 */}
          <Section id="sec-shortcuts" title="快捷键" action={
            <Button size="small" onClick={() => {
              setPrefs((p) => ({ ...p, shortcuts: defaultPreferences.shortcuts }));
              setDirty(true);
              antdMessage.success('快捷键已重置');
            }}>重置全部</Button>
          }>
            <div style={{
              display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 6,
              padding: '8px 0',
            }}>
              {prefs.shortcuts.map((sc) => (
                <div key={sc.id} style={{
                  display: 'flex', alignItems: 'center', gap: 10,
                  padding: '8px 12px', borderRadius: 5,
                  background: '#fafaf9', border: '1px solid rgba(9,9,11,0.04)',
                }}>
                  <kbd style={{
                    minWidth: 60, padding: '2px 8px', borderRadius: 4,
                    background: '#ffffff', border: '1px solid rgba(9,9,11,0.12)',
                    boxShadow: '0 1px 0 rgba(9,9,11,0.06)',
                    fontFamily: mono, fontSize: 11, fontWeight: 600, color: '#09090b',
                    textAlign: 'center',
                  }}>{sc.combo}</kbd>
                  <span style={{ fontSize: 12, color: '#3f3f46', flex: 1 }}>{sc.label}</span>
                  <span style={{ fontSize: 10, color: '#a1a1aa' }}>{sc.category}</span>
                </div>
              ))}
            </div>
          </Section>

          {/* 通知偏好 */}
          <Section id="sec-notif" title="通知偏好">
            <div style={{
              border: '1px solid rgba(9,9,11,0.06)', borderRadius: 6, overflow: 'hidden',
              marginTop: 8,
            }}>
              <div style={{
                display: 'grid', gridTemplateColumns: '120px repeat(4, 1fr)',
                background: '#fafaf9', borderBottom: '1px solid rgba(9,9,11,0.06)',
                fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a',
              }}>
                <div style={{ padding: '10px 14px' }}>类别</div>
                {(['inapp', 'email', 'sms', 'dingtalk'] as NotificationChannel[]).map((ch) => (
                  <div key={ch} style={{ padding: '10px 14px', textAlign: 'center' }}>{chanLabel[ch]}</div>
                ))}
              </div>
              {(['task', 'alert', 'chat', 'system', 'approval'] as MessageCategory[]).map((cat, i, arr) => (
                <div key={cat} style={{
                  display: 'grid', gridTemplateColumns: '120px repeat(4, 1fr)',
                  alignItems: 'center',
                  borderBottom: i === arr.length - 1 ? 'none' : '1px solid rgba(9,9,11,0.04)',
                }}>
                  <div style={{ padding: '10px 14px', fontSize: 13, fontWeight: 500, color: '#09090b' }}>
                    {catLabel[cat]}
                  </div>
                  {(['inapp', 'email', 'sms', 'dingtalk'] as NotificationChannel[]).map((ch) => (
                    <div key={ch} style={{ padding: '10px 14px', textAlign: 'center' }}>
                      <Switch size="small"
                        checked={(prefs.notifications?.[cat] ?? {})[ch] ?? false}
                        onChange={(v) => update({
                          notifications: {
                            ...prefs.notifications,
                            [cat]: { ...(prefs.notifications?.[cat] ?? {}), [ch]: v },
                          },
                        })}
                      />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </Section>

          {/* 数据展示 */}
          <Section id="sec-data" title="数据展示">
            <Row label="时间格式" desc="24h / 12h 制">
              <Radio.Group value={prefs.data.timeFormat} onChange={(e) => update({ data: { ...prefs.data, timeFormat: e.target.value } })}>
                <Radio.Button value="24h">24h</Radio.Button>
                <Radio.Button value="12h">12h</Radio.Button>
              </Radio.Group>
            </Row>
            <Row label="日期显示" desc="相对（3 分钟前） / 绝对（05-20 08:15）">
              <Radio.Group value={prefs.data.dateMode} onChange={(e) => update({ data: { ...prefs.data, dateMode: e.target.value } })}>
                <Radio.Button value="relative">相对</Radio.Button>
                <Radio.Button value="absolute">绝对</Radio.Button>
              </Radio.Group>
            </Row>
            <Row label="数值千分位" desc="1,234,567 vs 1234567">
              <Switch checked={prefs.data.thousandSeparator}
                onChange={(v) => update({ data: { ...prefs.data, thousandSeparator: v } })} />
            </Row>
            <Row label="时区" desc="影响所有时间显示">
              <Select value={prefs.data.timezone} style={{ width: 220 }}
                onChange={(v) => update({ data: { ...prefs.data, timezone: v } })}
                options={[
                  { value: 'Asia/Shanghai', label: 'Asia/Shanghai (UTC+8)' },
                  { value: 'Asia/Hong_Kong', label: 'Asia/Hong_Kong (UTC+8)' },
                  { value: 'UTC',           label: 'UTC' },
                ]}
              />
            </Row>
            <Row label="语言" desc="工作台显示语言" last>
              <Select value={prefs.data.language} style={{ width: 160 }}
                onChange={(v) => update({ data: { ...prefs.data, language: v } })}
                options={[
                  { value: 'zh-CN', label: '简体中文' },
                  { value: 'en-US', label: 'English (US)' },
                ]}
              />
            </Row>
          </Section>

          {/* 隐私 */}
          <Section id="sec-privacy" title="隐私">
            <Row label="患者卡显示头像" desc="关闭后只显示首字与床号">
              <Switch checked={prefs.privacy.showPatientAvatar}
                onChange={(v) => update({ privacy: { ...prefs.privacy, showPatientAvatar: v } })} />
            </Row>
            <Row label="记录我的操作日志" desc="医疗合规要求，建议保持开启">
              <Switch checked={prefs.privacy.auditMyActions}
                onChange={(v) => update({ privacy: { ...prefs.privacy, auditMyActions: v } })} />
            </Row>
            <Row label="无操作自动锁屏" desc="单位：分钟" last>
              <InputNumber min={1} max={120} value={prefs.privacy.autoLockMin}
                onChange={(v) => update({ privacy: { ...prefs.privacy, autoLockMin: v ?? 15 } })} addonAfter="分钟"
                style={{ width: 140 }} />
            </Row>
          </Section>

          <div style={{ height: '40vh' }} />
        </div>
      </div>
    </div>
  );
}

function Section({ id, title, action, children }: {
  id: string; title: string; action?: React.ReactNode; children: React.ReactNode;
}) {
  return (
    <div id={id} style={{
      scrollMarginTop: 8,
      background: '#ffffff', borderRadius: 10, marginBottom: 12,
      boxShadow: '0 0 0 1px rgba(15,23,42,0.04)',
      overflow: 'hidden',
    }}>
      <div style={{
        padding: '10px 16px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        borderBottom: '1px solid rgba(9,9,11,0.04)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ width: 3, height: 12, background: '#2563eb', borderRadius: 2 }} />
          <span style={{ fontSize: 12, fontWeight: 600, color: '#0f172a' }}>{title}</span>
        </div>
        {action}
      </div>
      <div style={{ padding: '4px 16px 8px' }}>
        {children}
      </div>
    </div>
  );
}

function Row({ label, desc, children, last }: { label: string; desc?: string; children: React.ReactNode; last?: boolean }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 16,
      padding: '12px 0',
      borderBottom: last ? 'none' : '1px solid rgba(9,9,11,0.04)',
    }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13, fontWeight: 500, color: '#09090b' }}>{label}</div>
        {desc && <div style={{ fontSize: 11, color: '#71717a', marginTop: 2 }}>{desc}</div>}
      </div>
      <div style={{ flexShrink: 0 }}>{children}</div>
    </div>
  );
}
