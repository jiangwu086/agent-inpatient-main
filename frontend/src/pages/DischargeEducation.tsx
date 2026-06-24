import { Space, Button, Select, Avatar, Table } from 'antd';
import { SendOutlined, ExportOutlined, MobileOutlined, PrinterOutlined, MessageOutlined, ThunderboltOutlined, ArrowRightOutlined } from '@ant-design/icons';
import { useState } from 'react';
import { Surface, StatusPill, ViewToggle } from '@/components/ui';
import { EmptyState, CardListSkeleton, TableSkeleton } from '@/components/EmptyState';
import { useViewMode } from '@/hooks/useViewMode';
import { useApiQuery } from '@/hooks/useApi';
import { dischargeApi } from '@/api/workbench';

interface EducationItem {
  id: number; patient: string; bed: string; age: number; dischargeDate: string;
  drugCount: number; status: 'pending' | 'generated' | 'delivered';
  languageLevel: 'basic' | 'intermediate' | 'advanced';
  primaryDx: string; channels?: string[];
}

const mockAllItems: EducationItem[] = [
  { id: 14001, patient: '钱某某', bed: '04-05', age: 65, dischargeDate: '2026-05-19', drugCount: 4, status: 'pending',   languageLevel: 'intermediate', primaryDx: '冠心病 PCI 术后' },
  { id: 14002, patient: '周某某', bed: '05-11', age: 60, dischargeDate: '2026-05-19', drugCount: 6, status: 'generated', languageLevel: 'basic',        primaryDx: '心力衰竭' },
  { id: 14003, patient: '吴某某', bed: '03-15', age: 70, dischargeDate: '2026-05-20', drugCount: 5, status: 'delivered', languageLevel: 'intermediate', primaryDx: '冠心病',    channels: ['sms', 'print'] },
  { id: 14004, patient: '郑某某', bed: '04-18', age: 62, dischargeDate: '2026-05-20', drugCount: 3, status: 'pending',   languageLevel: 'advanced',     primaryDx: 'NSTEMI' },
  { id: 14005, patient: '孙某某', bed: '02-09', age: 78, dischargeDate: '2026-05-21', drugCount: 7, status: 'pending',   languageLevel: 'basic',        primaryDx: '不稳定心绞痛' },
  { id: 14006, patient: '李某某', bed: '03-08', age: 72, dischargeDate: '2026-05-19', drugCount: 5, status: 'delivered', languageLevel: 'intermediate', primaryDx: '房颤+高血压', channels: ['sms', 'wechat'] },
];

const statusConf: Record<string, { tone: 'success'|'warning'|'info'|'neutral'|'danger'; label: string }> = {
  // 后端 dispatch_status 枚举（discharge_education.ck_dis_edu_status）
  draft:        { tone: 'neutral', label: '草稿' },
  generating:   { tone: 'warning', label: '生成中' },
  generated:    { tone: 'info',    label: '已生成 · 待审' },
  sent:         { tone: 'success', label: '已推送' },
  acknowledged: { tone: 'success', label: '已确认' },
  failed:       { tone: 'danger',  label: '失败' },
  // 兼容旧 mock 字段
  pending:      { tone: 'warning', label: '待生成' },
  delivered:    { tone: 'success', label: '已推送' },
};
const langLabel = { basic: '基础（小学）', intermediate: '中等（中学）', advanced: '高级（大学）' };
const channelIcons = { sms: <MobileOutlined />, print: <PrinterOutlined />, wechat: <MessageOutlined /> };
const channelLabel = { sms: '短信', print: '纸质', wechat: '微信' };

function EduCard({ i }: { i: EducationItem }) {
  const sc = statusConf[i.status] ?? { tone: 'neutral' as const, label: i.status ?? '—' };
  return (
    <Surface hoverable padding={14}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 10 }}>
        <Avatar size={36} style={{ background: 'linear-gradient(135deg, #2563eb, #3b82f6)', fontSize: 14, fontWeight: 600 }}>{(i.patient ?? '?').charAt(0)}</Avatar>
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
          <div style={{ fontSize: 11, color: '#09090b', fontWeight: 500, marginTop: 3 }}>{(langLabel[i.languageLevel as keyof typeof langLabel] ?? '—').split('（')[0]}</div>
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
  const [status, setStatus] = useState<string[]>([]);

  const { data: eduPage, isLoading } = useApiQuery(
    ['discharge-education'],
    () => dischargeApi.list(),
  );
  const allItems: EducationItem[] = (eduPage?.items as EducationItem[] | undefined)?.length
    ? (eduPage!.items as unknown as EducationItem[])
    : mockAllItems;

  const stCount = (s: string) => allItems.filter((i) => i.status === s).length;
  const items = status.length > 0 ? allItems.filter((i) => status.includes(i.status)) : allItems;

  return (
    <div>
      {/* Toolbar - 一行：筛选 + 视图 + 操作按钮 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 12, flexWrap: 'wrap' }}>
        <Space wrap size={6}>
          <Select
            mode="multiple" allowClear placeholder="状态" value={status} onChange={setStatus}
            style={{ minWidth: 200 }} maxTagCount="responsive"
            options={[
              { value: 'pending',   label: `待生成 (${stCount('pending')})` },
              { value: 'generated', label: `待审核 (${stCount('generated')})` },
              { value: 'delivered', label: `已推送 (${stCount('delivered')})` },
            ]}
          />
          <Select
            defaultValue="week" style={{ minWidth: 130 }}
            options={[{ value: 'today', label: '今日出院' }, { value: 'tomorrow', label: '明日出院' }, { value: 'week', label: '本周' }]}
          />
        </Space>
        <Space size={8}>
          <ViewToggle value={view} onChange={setView} />
          <Button icon={<ExportOutlined />}>导出</Button>
          <Button type="primary" icon={<SendOutlined />}>批量推送</Button>
        </Space>
      </div>

      {/* 表格左上角统计行 */}
      <div style={{ marginBottom: 10, fontSize: 12, color: '#71717a' }}>
        本周 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{allItems.length}</strong> 待出院
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <span style={{ color: '#d97706' }}>{stCount('pending')} 待生成</span>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <span style={{ color: '#2563eb' }}>{stCount('generated')} 待审</span>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <span style={{ color: '#16a34a' }}>{stCount('delivered')} 已推送</span>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        显示 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{items.length}</strong>
      </div>

      {view === 'cards' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 12 }}>
          {items.map((i) => <EduCard key={i.id} i={i} />)}
        </div>
      )}

      {view === 'list' && (
        <Surface padding={0}>
          <Table loading={isLoading} dataSource={items} rowKey="id" size="middle" pagination={{ pageSize: 20 }}
            scroll={{ x: 'max-content' }}
            columns={[
              { title: '患者', width: 180, render: (_, i: EducationItem) => (
                <Space><Avatar size={26} style={{ background: 'linear-gradient(135deg, #2563eb, #3b82f6)', fontSize: 11, fontWeight: 600 }}>{(i.patient ?? '?').charAt(0)}</Avatar><div><div style={{ fontWeight: 500 }}>{i.patient}</div><div style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>{i.bed} · {i.age}岁</div></div></Space>
              )},
              { title: '主诊', dataIndex: 'primaryDx' },
              { title: '出院日', dataIndex: 'dischargeDate', width: 110, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12 }}>{v}</span> },
              { title: '带药', dataIndex: 'drugCount', width: 70, render: (v) => <StatusPill tone="info"><span style={{ fontFamily: "'JetBrains Mono'" }}>{v}</span></StatusPill> },
              { title: '语言级', dataIndex: 'languageLevel', width: 110, render: (v: any) => <StatusPill tone="neutral">{(langLabel[v as keyof typeof langLabel] ?? '—').split('（')[0]}</StatusPill> },
              { title: '状态', dataIndex: 'status', width: 130, render: (s: any) => <StatusPill tone={statusConf[s as keyof typeof statusConf]?.tone} dot>{statusConf[s as keyof typeof statusConf]?.label ?? '—'}</StatusPill> },
              { title: '操作', width: 60, align: 'right' as const, render: () => (
                <a style={{ color: '#2563eb' }}>查看</a>
              )},
            ]}
          />
        </Surface>
      )}
    </div>
  );
}
