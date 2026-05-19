import { Space, Button, Select, Input, Table } from 'antd';
import { PlusOutlined, ExportOutlined, SearchOutlined, ArrowRightOutlined } from '@ant-design/icons';
import { useState } from 'react';
import { Surface, PageTitle, StatusPill, ViewToggle } from '@/components/ui';
import { useViewMode } from '@/hooks/useViewMode';

interface AdrReport {
  id: number; patient: string; bed: string; drug: string; reaction: string;
  severity: 'mild' | 'moderate' | 'severe'; causality: string;
  reporter: string; status: 'pending_followup' | 'submitted_national' | 'closed';
  reportedAt: string;
}

const allReports: AdrReport[] = [
  { id: 6001, patient: '王某某', bed: '02-15', drug: '万古霉素',     reaction: '皮疹+肝酶轻度升高',           severity: 'moderate', causality: '很可能',   reporter: '张药师', status: 'pending_followup',    reportedAt: '2026-05-18T11:20:00Z' },
  { id: 6002, patient: '孙某某', bed: '02-09', drug: '头孢曲松',     reaction: '皮疹（青霉素交叉过敏）',       severity: 'moderate', causality: '可能',     reporter: '王药师', status: 'submitted_national',  reportedAt: '2026-05-17T16:30:00Z' },
  { id: 6003, patient: '李某某', bed: '03-08', drug: '华法林',       reaction: '齿龈出血',                   severity: 'mild',     causality: '很可能',   reporter: '张药师', status: 'submitted_national',  reportedAt: '2026-05-15T09:15:00Z' },
  { id: 6004, patient: '吴某某', bed: '03-15', drug: '阿托伐他汀',   reaction: 'CK 升高 (5×ULN)',            severity: 'severe',   causality: '肯定',     reporter: '王主任', status: 'pending_followup',    reportedAt: '2026-05-14T10:00:00Z' },
];

const severityConf = {
  mild:     { tone: 'info'    as const, label: '轻度', color: '#2563eb' },
  moderate: { tone: 'warning' as const, label: '中度', color: '#d97706' },
  severe:   { tone: 'danger'  as const, label: '重度', color: '#dc2626' },
};

const statusConf = {
  pending_followup:    { tone: 'warning' as const, label: '待跟踪' },
  submitted_national:  { tone: 'success' as const, label: '已上报国家' },
  closed:              { tone: 'neutral' as const, label: '已关闭' },
};

function fmt(s: string) {
  return new Date(s).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function AdrCard({ r }: { r: AdrReport }) {
  const sc = severityConf[r.severity];
  return (
    <Surface hoverable padding={14}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
            <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa' }}>ADR-{r.id}</code>
            <StatusPill tone={sc.tone} dot>{sc.label}</StatusPill>
            <StatusPill tone={statusConf[r.status].tone}>{statusConf[r.status].label}</StatusPill>
          </div>
          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }}>{r.drug}</h3>
          <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a', marginTop: 3 }}>
            {r.patient} · 床 {r.bed}
          </div>
        </div>
      </div>

      <div style={{
        padding: '10px 12px', background: '#fafaf9', borderRadius: 6,
        borderLeft: `2px solid ${sc.color}`, marginBottom: 12,
      }}>
        <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#a1a1aa', marginBottom: 3 }}>
          反应描述
        </div>
        <div style={{ fontSize: 12, color: '#3f3f46', lineHeight: 1.55 }}>{r.reaction}</div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
        <div style={{ fontSize: 11 }}>
          <div style={{ color: '#a1a1aa', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 600, marginBottom: 2 }}>关联性</div>
          <div style={{ color: '#09090b', fontWeight: 500 }}>{r.causality}</div>
        </div>
        <div style={{ fontSize: 11 }}>
          <div style={{ color: '#a1a1aa', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 600, marginBottom: 2 }}>上报人</div>
          <div style={{ color: '#09090b', fontWeight: 500 }}>{r.reporter}</div>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTop: '1px solid rgba(9,9,11,0.04)' }}>
        <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>{fmt(r.reportedAt)}</span>
        <Button size="small" icon={<ArrowRightOutlined />}>详情</Button>
      </div>
    </Surface>
  );
}

export default function AdverseEvents() {
  const [view, setView] = useViewMode('adverse', 'cards');
  const [filter, setFilter] = useState<'all' | 'severe' | 'pending' | 'submitted'>('all');
  const reports = filter === 'all' ? allReports
    : filter === 'severe' ? allReports.filter((r) => r.severity === 'severe')
    : filter === 'pending' ? allReports.filter((r) => r.status === 'pending_followup')
    : allReports.filter((r) => r.status === 'submitted_national');

  const stats = [
    { key: 'all',       label: '本月新增', count: allReports.length, color: '#09090b', sub: '所有 ADR' },
    { key: 'severe',    label: '重度+',   count: allReports.filter((r) => r.severity === 'severe').length, color: '#dc2626', sub: '需重点关注' },
    { key: 'submitted', label: '已上报',  count: allReports.filter((r) => r.status === 'submitted_national').length, color: '#16a34a', sub: '国家系统' },
    { key: 'pending',   label: '待 24h 回访', count: allReports.filter((r) => r.status === 'pending_followup').length, color: '#d97706', sub: '跟踪中' },
  ];

  return (
    <div>
      <PageTitle
        eyebrow="药师工作台"
        title="不良反应监测"
        description="主动识别可疑 ADR · 关联性评价 · 国家药监局监测系统对接上报"
        action={
          <Space>
            <Button icon={<ExportOutlined />}>导出</Button>
            <Button type="primary" icon={<PlusOutlined />}>主动上报</Button>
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
          <Select defaultValue="all" style={{ width: 130 }} size="small" options={[{ value: 'all', label: '所有严重度' }, { value: 'severe', label: '重度+' }, { value: 'moderate', label: '中度' }]} />
          <Select defaultValue="all" style={{ width: 140 }} size="small" options={[{ value: 'all', label: '所有状态' }, { value: 'pending', label: '待跟踪' }, { value: 'submitted', label: '已上报' }]} />
        </Space>
        <Space size={8}>
          <Input size="small" prefix={<SearchOutlined style={{ color: '#a1a1aa', fontSize: 12 }} />} placeholder="搜索患者 / 药品" style={{ width: 220 }} />
          <ViewToggle value={view} onChange={setView} />
        </Space>
      </div>

      {view === 'cards' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
          {reports.map((r) => <AdrCard key={r.id} r={r} />)}
        </div>
      )}

      {view === 'list' && (
        <Surface padding={0}>
          <Table dataSource={reports} rowKey="id" size="middle" pagination={{ pageSize: 20 }}
            columns={[
              { title: '编号', dataIndex: 'id', width: 100, render: (v) => <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#0f766e' }}>ADR-{v}</code> },
              { title: '患者', width: 140, render: (_, r: AdrReport) => <span><strong>{r.patient}</strong> <span style={{ fontFamily: "'JetBrains Mono'", color: '#a1a1aa', marginLeft: 6 }}>{r.bed}</span></span> },
              { title: '可疑药品', dataIndex: 'drug', width: 140, render: (v) => <strong>{v}</strong> },
              { title: '反应描述', dataIndex: 'reaction', ellipsis: true, render: (v) => <span style={{ fontSize: 12, color: '#3f3f46' }}>{v}</span> },
              { title: '严重度', dataIndex: 'severity', width: 90, render: (s: any) => <StatusPill tone={severityConf[s as keyof typeof severityConf].tone} dot>{severityConf[s as keyof typeof severityConf].label}</StatusPill> },
              { title: '关联性', dataIndex: 'causality', width: 80 },
              { title: '上报人', dataIndex: 'reporter', width: 80 },
              { title: '状态', dataIndex: 'status', width: 110, render: (s: any) => <StatusPill tone={statusConf[s as keyof typeof statusConf].tone}>{statusConf[s as keyof typeof statusConf].label}</StatusPill> },
              { title: '上报时间', dataIndex: 'reportedAt', width: 130, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>{fmt(v)}</span> },
              { title: '', width: 70, align: 'right' as const, render: () => <Button size="small" type="link" icon={<ArrowRightOutlined />}>详情</Button> },
            ]}
          />
        </Surface>
      )}
    </div>
  );
}
