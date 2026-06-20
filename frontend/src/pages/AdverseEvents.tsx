import { Space, Button, Select, Input, Table } from 'antd';
import { PlusOutlined, ExportOutlined, SearchOutlined, ArrowRightOutlined } from '@ant-design/icons';
import { useState } from 'react';
import { Surface, StatusPill, ViewToggle } from '@/components/ui';
import { EmptyState, CardListSkeleton, TableSkeleton } from '@/components/EmptyState';
import { useViewMode } from '@/hooks/useViewMode';
import { useApiQuery } from '@/hooks/useApi';
import { adrApi } from '@/api/workbench';

interface AdrReport {
  id: number; patient: string; bed: string; drug: string; reaction: string;
  severity: 'mild' | 'moderate' | 'severe'; causality: string;
  reporter: string; status: 'pending_followup' | 'submitted_national' | 'closed';
  reportedAt: string;
}

const mockAllReports: AdrReport[] = [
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
  draft:               { tone: 'neutral' as const, label: '草稿' },
  submitted:           { tone: 'success' as const, label: '已上报' },
  pending_followup:    { tone: 'warning' as const, label: '待跟踪' },
  submitted_national:  { tone: 'success' as const, label: '已上报国家' },
  closed:              { tone: 'neutral' as const, label: '已关闭' },
  withdrawn:           { tone: 'neutral' as const, label: '已撤回' },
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
            <StatusPill tone={statusConf[r.status]?.tone}>{statusConf[r.status]?.label ?? '—'}</StatusPill>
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
  const [severity, setSeverity] = useState<string[]>([]);
  const [status, setStatus] = useState<string[]>([]);
  const [search, setSearch] = useState('');

  const { data: adrPage, isLoading } = useApiQuery(
    ['adr-reports'],
    () => adrApi.list(),
  );
  const allReports: AdrReport[] = (adrPage?.items as AdrReport[] | undefined)?.length
    ? (adrPage!.items as unknown as AdrReport[])
    : mockAllReports;

  const reports = allReports.filter((r) => {
    if (severity.length > 0 && !severity.includes(r.severity)) return false;
    if (status.length > 0 && !status.includes(r.status)) return false;
    if (search) {
      const s = search.toLowerCase();
      if (!r.patient.toLowerCase().includes(s) && !r.drug.toLowerCase().includes(s)) return false;
    }
    return true;
  });

  const sevCount = (s: string) => allReports.filter((r) => r.severity === s).length;
  const stCount  = (s: string) => allReports.filter((r) => r.status === s).length;

  return (
    <div>
      {/* Toolbar - 一行：筛选 + 搜索 + 视图 + 操作按钮 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 12, flexWrap: 'wrap' }}>
        <Space wrap size={6}>
          <Select
            mode="multiple" allowClear placeholder="严重度" value={severity} onChange={setSeverity}
            style={{ minWidth: 160 }} maxTagCount="responsive"
            options={[
              { value: 'severe',   label: `重度 (${sevCount('severe')})` },
              { value: 'moderate', label: `中度 (${sevCount('moderate')})` },
              { value: 'mild',     label: `轻度 (${sevCount('mild')})` },
            ]}
          />
          <Select
            mode="multiple" allowClear placeholder="状态" value={status} onChange={setStatus}
            style={{ minWidth: 180 }} maxTagCount="responsive"
            options={[
              { value: 'pending_followup',   label: `待跟踪 (${stCount('pending_followup')})` },
              { value: 'submitted_national', label: `已上报国家 (${stCount('submitted_national')})` },
              { value: 'closed',             label: `已关闭 (${stCount('closed')})` },
            ]}
          />
        </Space>
        <Space size={8}>
          <Input prefix={<SearchOutlined style={{ color: '#a1a1aa', fontSize: 12 }} />} placeholder="搜索患者 / 药品" value={search} onChange={(e) => setSearch(e.target.value)} style={{ width: 220 }} allowClear />
          <ViewToggle value={view} onChange={setView} />
          <Button icon={<ExportOutlined />}>导出</Button>
          <Button type="primary" icon={<PlusOutlined />}>主动上报</Button>
        </Space>
      </div>

      {/* 表格左上角统计行 */}
      <div style={{ marginBottom: 10, fontSize: 12, color: '#71717a' }}>
        本月 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{allReports.length}</strong> 例
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <span style={{ color: '#dc2626' }}>{sevCount('severe')} 重度</span>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <span style={{ color: '#d97706' }}>{sevCount('moderate')} 中度</span>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <span style={{ color: '#2563eb' }}>{sevCount('mild')} 轻度</span>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <span style={{ color: '#16a34a' }}>{stCount('submitted_national')} 已上报</span>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <span style={{ color: '#d97706' }}>{stCount('pending_followup')} 待回访</span>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        显示 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{reports.length}</strong> 例
      </div>

      {view === 'cards' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 12 }}>
          {reports.map((r) => <AdrCard key={r.id} r={r} />)}
        </div>
      )}

      {view === 'list' && (
        <Surface padding={0}>
          <Table loading={isLoading} dataSource={reports} rowKey="id" size="middle" pagination={{ pageSize: 20 }}
            scroll={{ x: 'max-content' }}
            columns={[
              { title: '编号', dataIndex: 'id', width: 100, render: (v) => <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#2563eb' }}>ADR-{v}</code> },
              { title: '患者', width: 140, render: (_, r: AdrReport) => <span><strong>{r.patient}</strong> <span style={{ fontFamily: "'JetBrains Mono'", color: '#a1a1aa', marginLeft: 6 }}>{r.bed}</span></span> },
              { title: '可疑药品', dataIndex: 'drug', width: 140, render: (v) => <strong>{v}</strong> },
              { title: '反应描述', dataIndex: 'reaction', ellipsis: true, render: (v) => <span style={{ fontSize: 12, color: '#3f3f46' }}>{v}</span> },
              { title: '严重度', dataIndex: 'severity', width: 90, render: (s: any) => <StatusPill tone={severityConf[s as keyof typeof severityConf]?.tone} dot>{severityConf[s as keyof typeof severityConf]?.label ?? '—'}</StatusPill> },
              { title: '关联性', dataIndex: 'causality', width: 80 },
              { title: '上报人', dataIndex: 'reporter', width: 80 },
              { title: '状态', dataIndex: 'status', width: 110, render: (s: any) => <StatusPill tone={statusConf[s as keyof typeof statusConf]?.tone}>{statusConf[s as keyof typeof statusConf]?.label ?? '—'}</StatusPill> },
              { title: '上报时间', dataIndex: 'reportedAt', width: 130, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>{fmt(v)}</span> },
              { title: '操作', width: 60, align: 'right' as const, render: () => <a style={{ color: '#2563eb' }}>查看</a> },
            ]}
          />
        </Surface>
      )}
    </div>
  );
}
