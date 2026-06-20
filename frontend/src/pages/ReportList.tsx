import { Space, Button, Select, Input, DatePicker, Table, Modal, message, Tooltip } from 'antd';
import {
  ExportOutlined, FileTextOutlined, PlusOutlined, SearchOutlined,
  DownloadOutlined, EditOutlined, DeleteOutlined, EyeOutlined,
  CheckOutlined, ShareAltOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { StatusPill, Surface, ViewToggle } from '@/components/ui';
import { EmptyState, CardListSkeleton, TableSkeleton } from '@/components/EmptyState';
import { useApiQuery } from '@/hooks/useApi';
import { reportApi } from '@/api/report';
import { useViewMode } from '@/hooks/useViewMode';
import type { ReportItem } from '@/types';

const { RangePicker } = DatePicker;

// 后端 rpt_report.ck_rpt_type 约束的全部 12 个枚举 — 必须一致，否则进入 undefined.tone 崩页
const typeConf: Record<string, { label: string; tone: any; color: string; desc: string }> = {
  pharmacy_round:      { label: '药学查房',  tone: 'info',    color: '#2563eb', desc: '医嘱与查房记录汇总' },
  consultation:        { label: '药学会诊',  tone: 'accent',  color: '#2563eb', desc: '单患者多学科药学会诊' },
  discharge_education: { label: '出院教育',  tone: 'neutral', color: '#71717a', desc: '出院用药宣教材料' },
  adr_signal:          { label: 'ADR 信号',  tone: 'danger',  color: '#dc2626', desc: '不良反应风险信号挖掘' },
  mtm:                 { label: 'MTM',        tone: 'success', color: '#16a34a', desc: '药物治疗管理计划' },
  antibiotic_review:   { label: '抗菌药点评', tone: 'warning', color: '#d97706', desc: '抗菌药使用专项点评' },
  drug_safety:         { label: '用药差错',  tone: 'danger',  color: '#dc2626', desc: '用药差错 / 安全事件复盘' },
  individualized:      { label: '个体化方案', tone: 'info',    color: '#2563eb', desc: '个体化给药方案制定' },
  chronic_followup:    { label: '慢病随访',  tone: 'info',    color: '#2563eb', desc: '慢病患者周期随访汇总' },
  tdm_interpretation:  { label: 'TDM 解读',   tone: 'accent',  color: '#2563eb', desc: '血药浓度监测结果解读' },
  reconciliation:      { label: '用药重整',  tone: 'info',    color: '#2563eb', desc: '住院 / 出院用药重整' },
  custom:              { label: '自定义',    tone: 'neutral', color: '#71717a', desc: '自定义报告' },
  群组执行:             { label: '群组执行',  tone: 'info',    color: '#2563eb', desc: '群组智能体批次执行汇总' },
};

const statusConf: Record<string, { label: string; tone: any }> = {
  draft:          { label: '草稿',   tone: 'neutral' },
  submitted:      { label: '已提交', tone: 'info' },
  reviewing:      { label: '审核中', tone: 'warning' },
  approved:       { label: '已批准', tone: 'success' },
  rejected:       { label: '已驳回', tone: 'danger' },
  published:      { label: '已发布', tone: 'success' },
  archived:       { label: '归档',   tone: 'neutral' },
  pending_review: { label: '待审',   tone: 'warning' }, // 老枚举兼容
  running:        { label: '执行中', tone: 'info' },
};

function fmt(s?: string | null) {
  if (!s) return '—';
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function reportHref(r: ReportItem) {
  if (String(r.type) === '群组执行' && r.cohortId) {
    return `/cohorts/${r.cohortId}/runs/${Math.abs(Number(r.id))}`;
  }
  return `/reports/${r.id}`;
}

// ----- Action Buttons -----

function ActionButtons({
  r, navigate, size = 'small', onAction,
}: {
  r: ReportItem;
  navigate: ReturnType<typeof useNavigate>;
  size?: 'small' | 'middle';
  onAction: (msg: string) => void;
}) {
  const open = (e: React.MouseEvent) => { e.stopPropagation(); navigate(reportHref(r)); };
  const stop = (fn: () => void) => (e: React.MouseEvent) => { e.stopPropagation(); fn(); };

  if (r.status === 'draft') {
    return (
      <Space size={4}>
        <Button size={size} type="primary" ghost icon={<EditOutlined />} onClick={stop(() => onAction('继续编辑'))}>继续编辑</Button>
        <Tooltip title="删除"><Button size={size} danger ghost icon={<DeleteOutlined />} onClick={stop(() => onAction('删除草稿'))} /></Tooltip>
      </Space>
    );
  }
  if (r.status === 'pending_review') {
    return (
      <Space size={4}>
        <Button size={size} type="primary" ghost icon={<CheckOutlined />} onClick={open}>审核</Button>
        <Button size={size} icon={<EyeOutlined />} onClick={open}>查看</Button>
      </Space>
    );
  }
  if (r.status === 'published') {
    return (
      <Space size={4}>
        <Button size={size} type="primary" ghost icon={<EyeOutlined />} onClick={open}>查看</Button>
        <Tooltip title="下载 .doc"><Button size={size} icon={<DownloadOutlined />} onClick={stop(() => onAction('下载 .doc'))} /></Tooltip>
        <Tooltip title="分享"><Button size={size} icon={<ShareAltOutlined />} onClick={stop(() => onAction('分享'))} /></Tooltip>
      </Space>
    );
  }
  return (
    <Space size={4}>
      <Button size={size} icon={<EyeOutlined />} onClick={open}>查看</Button>
    </Space>
  );
}

// ----- Card -----

function ReportCard({ r, navigate, onAction }: {
  r: ReportItem;
  navigate: ReturnType<typeof useNavigate>;
  onAction: (msg: string) => void;
}) {
  const tc = typeConf[r.type] ?? { label: r.type, tone: 'neutral', color: '#71717a', desc: '未知类型' };
  const sc = statusConf[r.status] ?? { label: r.status ?? '—', tone: 'neutral' };
  return (
    <Surface hoverable onClick={() => navigate(reportHref(r))} padding={14}>
      {/* Top: 类型徽章 + 状态徽章 + 编号 */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        marginBottom: 8, gap: 8,
      }}>
        <Space size={4}>
          <StatusPill tone={tc.tone}>{tc.label}</StatusPill>
          <StatusPill tone={sc.tone} dot>{sc.label}</StatusPill>
        </Space>
        <code style={{
          fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#2563eb', fontWeight: 600,
        }}>{r.reportNo}</code>
      </div>

      {/* 主标题 */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 8 }}>
        <div style={{
          width: 32, height: 32, borderRadius: 6,
          background: '#fafaf9', color: tc.color,
          border: '1px solid rgba(9,9,11,0.06)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexShrink: 0,
        }}>
          <FileTextOutlined style={{ fontSize: 14 }} />
        </div>
        <h3 style={{
          margin: 0, fontSize: 14, fontWeight: 600, color: '#09090b',
          letterSpacing: '-0.01em', lineHeight: 1.4,
          display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
          flex: 1, minWidth: 0,
        }}>
          {r.title}
        </h3>
      </div>

      {/* 摘要 2 行 */}
      {r.summary && (
        <p style={{
          margin: '0 0 10px', fontSize: 12, color: '#52525b', lineHeight: 1.55,
          display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
        }}>{r.summary}</p>
      )}

      {/* 中间 mini 元信息卡 */}
      <div style={{
        padding: 10, background: '#fafaf9', borderRadius: 6, marginBottom: 10,
        display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px 12px',
      }}>
        <MiniMeta label="关联" value={r.patientName ?? r.cohortName ?? '—'} />
        <MiniMeta label="智能体" value={r.agentName} />
        <MiniMeta label="创建人" value={`${r.creatorName} · ${r.deptName}`} />
        <MiniMeta label="时间" value={fmt(r.publishedAt ?? r.createdAt)} mono />
      </div>

      {/* 底部：版本号 / 阅读量 / 操作按钮 */}
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        paddingTop: 10, borderTop: '1px solid rgba(9,9,11,0.04)', gap: 8,
      }}>
        <Space size={8} style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa' }}>
          <span>{typeof r.version === 'number' ? `v${r.version.toFixed(1)}` : (r.version ?? 'v1.0')}</span>
          {r.viewCount !== undefined && (
            <>
              <span style={{ color: '#e4e4e7' }}>·</span>
              <Tooltip title="阅读次数"><span><EyeOutlined style={{ marginRight: 3 }} />{r.viewCount}</span></Tooltip>
            </>
          )}
          {r.downloadCount !== undefined && r.downloadCount > 0 && (
            <>
              <span style={{ color: '#e4e4e7' }}>·</span>
              <Tooltip title="下载次数"><span><DownloadOutlined style={{ marginRight: 3 }} />{r.downloadCount}</span></Tooltip>
            </>
          )}
        </Space>
        <ActionButtons r={r} navigate={navigate} onAction={onAction} />
      </div>
    </Surface>
  );
}

function MiniMeta({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{
        fontSize: 10, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#a1a1aa',
      }}>{label}</div>
      <div style={{
        fontSize: 11, color: '#09090b', fontWeight: 500, marginTop: 1,
        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
        ...(mono ? { fontFamily: "'JetBrains Mono'", fontVariantNumeric: 'tabular-nums' } : {}),
      }}>{value}</div>
    </div>
  );
}

// ----- 新建报告 Modal -----

function NewReportModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const entries = Object.entries(typeConf) as [ReportItem['type'], typeof typeConf[ReportItem['type']]][];

  return (
    <Modal
      open={open} onCancel={onClose} footer={null}
      title="新建报告 · 选择模板"
      width={720}
    >
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10, marginTop: 8 }}>
        {entries.map(([key, cfg]) => (
          <div
            key={key}
            onClick={() => {
              message.info(`新建报告功能开发中（模板：${cfg.label}）`);
              onClose();
            }}
            style={{
              padding: 12, borderRadius: 8, cursor: 'pointer',
              background: '#fafaf9', border: '1px solid rgba(9,9,11,0.06)',
              transition: 'all 120ms',
              display: 'flex', gap: 12, alignItems: 'flex-start',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = cfg.color;
              e.currentTarget.style.background = '#ffffff';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = 'rgba(9,9,11,0.06)';
              e.currentTarget.style.background = '#fafaf9';
            }}
          >
            <div style={{
              width: 32, height: 32, borderRadius: 6, flexShrink: 0,
              background: cfg.color + '14', color: cfg.color,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <FileTextOutlined style={{ fontSize: 14 }} />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
                <span style={{ fontSize: 13, fontWeight: 600, color: '#09090b' }}>{cfg.label}</span>
                <StatusPill tone={cfg.tone}>{cfg.label}</StatusPill>
              </div>
              <div style={{ fontSize: 11, color: '#71717a', lineHeight: 1.5 }}>{cfg.desc}</div>
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
}

// ----- Main -----

export default function ReportList() {
  const navigate = useNavigate();
  const [view, setView] = useViewMode('reports', 'cards');
  const [status, setStatus] = useState<string[]>([]);
  const [types, setTypes] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);

  const onAction = (msg: string) => message.warning(`${msg}：真实后端接口尚未接入，当前不能执行`);
  const { data: reportPage, isLoading } = useApiQuery(['reports', 'list'], () => reportApi.list({ page: 1, size: 500 }));
  const reports: ReportItem[] = (reportPage as { items?: ReportItem[] } | undefined)?.items ?? [];

  const filtered = reports.filter((r) => {
    if (status.length > 0 && !status.includes(r.status)) return false;
    if (types.length > 0 && !types.includes(r.type)) return false;
    if (search) {
      const s = search.toLowerCase();
      if (!r.title.toLowerCase().includes(s)
        && !(r.patientName ?? '').toLowerCase().includes(s)
        && !(r.cohortName ?? '').toLowerCase().includes(s)
        && !r.reportNo.toLowerCase().includes(s)) return false;
    }
    return true;
  });

  const stCount = (s: string) => reports.filter((r) => r.status === s).length;
  const reviewCount = stCount('pending_review') + stCount('submitted') + stCount('reviewing') + stCount('running');
  const reportTypeOptions = Object.entries(typeConf).map(([v, c]) => ({ value: v, label: c.label }));

  return (
    <div>
      {/* Toolbar */}
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        marginBottom: 10, gap: 12, flexWrap: 'wrap',
      }}>
        <Space wrap size={6}>
          <Select
            mode="multiple" allowClear placeholder="状态" value={status} onChange={setStatus}
            style={{ minWidth: 170 }} maxTagCount="responsive"
            options={[
              { value: 'published',      label: `已发布 (${stCount('published')})` },
              { value: 'pending_review', label: `待审 (${stCount('pending_review')})` },
              { value: 'draft',          label: `草稿 (${stCount('draft')})` },
              { value: 'archived',       label: `归档 (${stCount('archived')})` },
            ]}
          />
          <Select
            mode="multiple" allowClear placeholder="类型" value={types} onChange={setTypes}
            style={{ minWidth: 170 }} maxTagCount="responsive"
            options={reportTypeOptions}
          />
          <RangePicker placeholder={['开始', '结束']} />
        </Space>
        <Space size={8}>
          <Input
            prefix={<SearchOutlined style={{ color: '#a1a1aa', fontSize: 12 }} />}
            placeholder="搜索 编号 / 标题 / 患者 / 群组"
            value={search} onChange={(e) => setSearch(e.target.value)}
            style={{ width: 260 }} allowClear
          />
          <ViewToggle value={view} onChange={setView} />
          <Button icon={<ExportOutlined />}>批量导出</Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>新建报告</Button>
        </Space>
      </div>

      {/* 统计行 */}
      <div style={{ marginBottom: 10, fontSize: 12, color: '#71717a' }}>
        共 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{reports.length}</strong> 份
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <span style={{ color: '#16a34a' }}>{stCount('published')} 已发布</span>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <span style={{ color: '#d97706' }}>{reviewCount} 待审/执行中</span>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <span style={{ color: '#71717a' }}>{stCount('draft')} 草稿</span>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        显示 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{filtered.length}</strong> 份
      </div>

      {view === 'cards' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 12 }}>
          {filtered.map((r) => <ReportCard key={r.id} r={r} navigate={navigate} onAction={onAction} />)}
        </div>
      )}

      {view === 'list' && (
        <Surface padding={0}>
          <Table loading={isLoading}
            dataSource={filtered} rowKey="id" size="middle" pagination={{ pageSize: 20 }}
            scroll={{ x: 'max-content' }}
            onRow={(r) => ({ onClick: () => navigate(reportHref(r)), style: { cursor: 'pointer' } })}
            columns={[
              {
                title: '编号', dataIndex: 'reportNo', width: 130, onCell: () => ({ style: { whiteSpace: 'nowrap' as const } }),
                render: (v) => <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#2563eb', fontWeight: 600 }}>{v}</code>,
              },
              {
                title: '标题', render: (_, r: ReportItem) => (
                  <div>
                    <div style={{ fontWeight: 500, display: 'flex', alignItems: 'center', gap: 6 }}>
                      {r.title}
                      <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa' }}>{typeof r.version === 'number' ? `v${r.version.toFixed(1)}` : (r.version ?? 'v1.0')}</span>
                    </div>
                    {r.summary && (
                      <div style={{
                        fontSize: 11, color: '#71717a', marginTop: 2,
                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 480,
                      }}>{r.summary}</div>
                    )}
                  </div>
                ),
              },
              {
                title: '类型', dataIndex: 'type', width: 100, onCell: () => ({ style: { whiteSpace: 'nowrap' as const } }),
                render: (t: ReportItem['type']) => <StatusPill tone={typeConf[t]?.tone}>{typeConf[t]?.label ?? '—'}</StatusPill>,
              },
              { title: '智能体', dataIndex: 'agentName', width: 140, onCell: () => ({ style: { whiteSpace: 'nowrap' as const } }) },
              {
                title: '目标', width: 150, onCell: () => ({ style: { whiteSpace: 'nowrap' as const } }),
                render: (_, r: ReportItem) =>
                  r.patientName ? <StatusPill tone="neutral">{r.patientName}</StatusPill>
                    : r.cohortName ? <StatusPill tone="info">{r.cohortName}</StatusPill>
                    : <span style={{ color: '#cbd5e1' }}>—</span>,
              },
              { title: '创建人', dataIndex: 'creatorName', width: 80, onCell: () => ({ style: { whiteSpace: 'nowrap' as const } }) },
              {
                title: '状态', dataIndex: 'status', width: 90, onCell: () => ({ style: { whiteSpace: 'nowrap' as const } }),
                render: (s: ReportItem['status']) => <StatusPill tone={statusConf[s]?.tone} dot>{statusConf[s]?.label ?? '—'}</StatusPill>,
              },
              {
                title: '阅读', width: 70, onCell: () => ({ style: { whiteSpace: 'nowrap' as const } }),
                render: (_, r: ReportItem) => (
                  <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>
                    <EyeOutlined style={{ marginRight: 4 }} />{r.viewCount ?? 0}
                  </span>
                ),
              },
              {
                title: '时间', width: 110, onCell: () => ({ style: { whiteSpace: 'nowrap' as const } }),
                render: (_, r: ReportItem) => (
                  <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>
                    {fmt(r.publishedAt ?? r.createdAt)}
                  </span>
                ),
              },
              {
                title: '操作', width: 220, align: 'right' as const, onCell: () => ({ style: { whiteSpace: 'nowrap' as const } }),
                render: (_, r) => <ActionButtons r={r} navigate={navigate} onAction={onAction} />,
              },
            ]}
          />
        </Surface>
      )}

      <NewReportModal open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  );
}
