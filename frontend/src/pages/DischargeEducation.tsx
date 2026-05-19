import { Space, Button, Select, Avatar, Table } from 'antd';
import { SendOutlined, ExportOutlined, MobileOutlined, PrinterOutlined, MessageOutlined, ThunderboltOutlined, ArrowRightOutlined } from '@ant-design/icons';
import { useState } from 'react';
import { Surface, PageTitle, StatusPill, ViewToggle } from '@/components/ui';
import { useViewMode } from '@/hooks/useViewMode';

interface EducationItem {
  id: number; patient: string; bed: string; age: number; dischargeDate: string;
  drugCount: number; status: 'pending' | 'generated' | 'delivered';
  languageLevel: 'basic' | 'intermediate' | 'advanced';
  primaryDx: string; channels?: string[];
}

const allItems: EducationItem[] = [
  { id: 14001, patient: '钱某某', bed: '04-05', age: 65, dischargeDate: '2026-05-19', drugCount: 4, status: 'pending',   languageLevel: 'intermediate', primaryDx: '冠心病 PCI 术后' },
  { id: 14002, patient: '周某某', bed: '05-11', age: 60, dischargeDate: '2026-05-19', drugCount: 6, status: 'generated', languageLevel: 'basic',        primaryDx: '心力衰竭' },
  { id: 14003, patient: '吴某某', bed: '03-15', age: 70, dischargeDate: '2026-05-20', drugCount: 5, status: 'delivered', languageLevel: 'intermediate', primaryDx: '冠心病',    channels: ['sms', 'print'] },
  { id: 14004, patient: '郑某某', bed: '04-18', age: 62, dischargeDate: '2026-05-20', drugCount: 3, status: 'pending',   languageLevel: 'advanced',     primaryDx: 'NSTEMI' },
  { id: 14005, patient: '孙某某', bed: '02-09', age: 78, dischargeDate: '2026-05-21', drugCount: 7, status: 'pending',   languageLevel: 'basic',        primaryDx: '不稳定心绞痛' },
  { id: 14006, patient: '李某某', bed: '03-08', age: 72, dischargeDate: '2026-05-19', drugCount: 5, status: 'delivered', languageLevel: 'intermediate', primaryDx: '房颤+高血压', channels: ['sms', 'wechat'] },
];

const statusConf = {
  pending:   { tone: 'warning' as const, label: '待生成' },
  generated: { tone: 'info'    as const, label: '已生成 · 待审' },
  delivered: { tone: 'success' as const, label: '已推送' },
};
const langLabel = { basic: '基础（小学）', intermediate: '中等（中学）', advanced: '高级（大学）' };
const channelIcons = { sms: <MobileOutlined />, print: <PrinterOutlined />, wechat: <MessageOutlined /> };
const channelLabel = { sms: '短信', print: '纸质', wechat: '微信' };

function EduCard({ i }: { i: EducationItem }) {
  const sc = statusConf[i.status];
  return (
    <Surface hoverable padding={14}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 10 }}>
        <Avatar size={36} style={{ background: 'linear-gradient(135deg, #0f766e, #14b8a6)', fontSize: 14, fontWeight: 600 }}>{i.patient.charAt(0)}</Avatar>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
            <h3 style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#09090b' }}>{i.patient}</h3>
            <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>{i.age} · 床 {i.bed}</span>
          </div>
          <div style={{ fontSize: 12, color: '#3f3f46' }}>{i.primaryDx}</div>
        </div>
        <StatusPill tone={sc.tone} dot>{sc.label}</StatusPill>
      </div>

      <div style={{
        padding: '10px 12px', background: '#fafaf9', borderRadius: 6,
        display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginBottom: 12,
      }}>
        <div>
          <div style={{ fontSize: 10, color: '#a1a1aa', letterSpacing: '0.08em', textTransform: 'uppercase', fontWeight: 600 }}>出院</div>
          <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 12, fontWeight: 500, color: '#09090b', marginTop: 3 }}>{i.dischargeDate}</div>
        </div>
        <div>
          <div style={{ fontSize: 10, color: '#a1a1aa', letterSpacing: '0.08em', textTransform: 'uppercase', fontWeight: 600 }}>带药</div>
          <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 12, fontWeight: 500, color: '#09090b', marginTop: 3 }}>{i.drugCount} 种</div>
        </div>
        <div>
          <div style={{ fontSize: 10, color: '#a1a1aa', letterSpacing: '0.08em', textTransform: 'uppercase', fontWeight: 600 }}>语言级</div>
          <div style={{ fontSize: 11, color: '#09090b', fontWeight: 500, marginTop: 3 }}>{langLabel[i.languageLevel].split('（')[0]}</div>
        </div>
      </div>

      {i.channels && (
        <Space size={4} style={{ marginBottom: 10 }}>
          {i.channels.map((c) => (
            <StatusPill key={c} tone="success">
              <Space size={3}>{channelIcons[c as keyof typeof channelIcons]}{channelLabel[c as keyof typeof channelLabel]}</Space>
            </StatusPill>
          ))}
        </Space>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTop: '1px solid rgba(9,9,11,0.04)' }}>
        <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa' }}>EDU-{i.id}</code>
        <Space size={4}>
          {i.status === 'pending' && <Button size="small" type="primary" icon={<ThunderboltOutlined />}>AI 生成</Button>}
          {i.status === 'generated' && <Button size="small" type="primary" icon={<SendOutlined />}>推送</Button>}
          <Button size="small" icon={<ArrowRightOutlined />}>查看</Button>
        </Space>
      </div>
    </Surface>
  );
}

export default function DischargeEducation() {
  const [view, setView] = useViewMode('discharge', 'cards');
  const [filter, setFilter] = useState<'all' | 'pending' | 'generated' | 'delivered'>('all');
  const items = filter === 'all' ? allItems : allItems.filter((i) => i.status === filter);

  const stats = [
    { key: 'all',       label: '本周待出院', count: allItems.length, color: '#09090b', sub: '今日 +2 / 明日 +2' },
    { key: 'pending',   label: '待生成', count: allItems.filter((i) => i.status === 'pending').length, color: '#d97706', sub: '需 AI 介入' },
    { key: 'generated', label: '待审核', count: allItems.filter((i) => i.status === 'generated').length, color: '#2563eb', sub: '已生成' },
    { key: 'delivered', label: '已推送', count: allItems.filter((i) => i.status === 'delivered').length, color: '#16a34a', sub: '本周达成' },
  ];

  return (
    <div>
      <PageTitle
        eyebrow="药师工作台"
        title="出院教育"
        description="AI 自动生成个性化用药教育材料 · 多通道推送（短信 / 微信 / 纸质打印）"
        action={
          <Space>
            <Button icon={<ExportOutlined />}>导出</Button>
            <Button type="primary" icon={<SendOutlined />}>批量推送</Button>
          </Space>
        }
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 20 }}>
        {stats.map((s) => {
          const active = filter === s.key;
          return (
            <Surface key={s.key} hoverable onClick={() => setFilter(s.key as any)} padding={14}
              style={active ? { borderColor: s.color, background: '#fafaf9' } : undefined}>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: active ? s.color : '#71717a' }}>{s.label}</span>
                <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 22, fontWeight: 600, letterSpacing: '-0.02em', color: s.color }}>{s.count}</span>
              </div>
              <div style={{ fontSize: 11, color: '#a1a1aa', marginTop: 6 }}>{s.sub}</div>
            </Surface>
          );
        })}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, paddingBottom: 12, borderBottom: '1px solid rgba(9,9,11,0.08)' }}>
        <Space>
          <Select defaultValue="today" style={{ width: 130 }} size="small" options={[{ value: 'today', label: '今日出院' }, { value: 'tomorrow', label: '明日出院' }, { value: 'week', label: '本周' }]} />
          <ViewToggle value={view} onChange={setView} />
        </Space>
      </div>

      {view === 'cards' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
          {items.map((i) => <EduCard key={i.id} i={i} />)}
        </div>
      )}

      {view === 'list' && (
        <Surface padding={0}>
          <Table dataSource={items} rowKey="id" size="middle" pagination={{ pageSize: 20 }}
            columns={[
              { title: '患者', width: 180, render: (_, i: EducationItem) => (
                <Space><Avatar size={26} style={{ background: 'linear-gradient(135deg, #0f766e, #14b8a6)', fontSize: 11, fontWeight: 600 }}>{i.patient.charAt(0)}</Avatar><div><div style={{ fontWeight: 500 }}>{i.patient}</div><div style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>{i.bed} · {i.age}岁</div></div></Space>
              )},
              { title: '主诊', dataIndex: 'primaryDx' },
              { title: '出院日', dataIndex: 'dischargeDate', width: 110, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12 }}>{v}</span> },
              { title: '带药', dataIndex: 'drugCount', width: 70, render: (v) => <StatusPill tone="info"><span style={{ fontFamily: "'JetBrains Mono'" }}>{v}</span></StatusPill> },
              { title: '语言级', dataIndex: 'languageLevel', width: 110, render: (v: any) => <StatusPill tone="neutral">{langLabel[v as keyof typeof langLabel].split('（')[0]}</StatusPill> },
              { title: '状态', dataIndex: 'status', width: 130, render: (s: any) => <StatusPill tone={statusConf[s as keyof typeof statusConf].tone} dot>{statusConf[s as keyof typeof statusConf].label}</StatusPill> },
              { title: '', width: 180, align: 'right' as const, render: (_, i: EducationItem) => (
                <Space size={4}>
                  {i.status === 'pending' && <Button size="small" type="primary" icon={<ThunderboltOutlined />}>生成</Button>}
                  {i.status === 'generated' && <Button size="small" type="primary" icon={<SendOutlined />}>推送</Button>}
                  <Button size="small" icon={<ArrowRightOutlined />}>查看</Button>
                </Space>
              )},
            ]}
          />
        </Surface>
      )}
    </div>
  );
}
