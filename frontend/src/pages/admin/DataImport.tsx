import { useState, useMemo } from 'react';
import { Table, Space, Button, Progress, Drawer, Modal, Form, Input, DatePicker, Select, message } from 'antd';
import {
  PlusOutlined, PauseOutlined, ReloadOutlined, SearchOutlined,
  ExclamationCircleOutlined, CheckCircleOutlined,
} from '@ant-design/icons';
import { Surface, StatusPill } from '@/components/ui';
import { TableEmpty, CardListSkeleton, TableSkeleton } from '@/components/EmptyState';
import { useApiQuery } from '@/hooks/useApi';
import { importTaskApi, connectorApi } from '@/api/connector';
import type { ImportTaskItem, ConnectorItem } from '@/types';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const statusConf = {
  running:   { tone: 'info'    as const, label: '运行中' },
  completed: { tone: 'success' as const, label: '已完成' },
  pending:   { tone: 'neutral' as const, label: '待启动' },
  paused:    { tone: 'warning' as const, label: '已暂停' },
  failed:    { tone: 'danger'  as const, label: '失败' },
};

const fmtDateTime = (s?: string) => s ? new Date(s).toLocaleString('zh-CN', {
  month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
}) : '—';

export default function DataImport() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ImportTaskItem['status']>('all');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTask, setDrawerTask] = useState<ImportTaskItem | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const { data: taskPage, isLoading, refetch } = useApiQuery(['connector', 'import-tasks'], () => importTaskApi.list({ page: 1, size: 200 }));
  const { data: connectorPage } = useApiQuery(['connector', 'connectors'], () => connectorApi.list({ page: 1, size: 200 }));
  const importTasks: ImportTaskItem[] = taskPage?.items ?? [];
  const connectorsFull: ConnectorItem[] = connectorPage?.items ?? [];
  const hasActiveFilter = statusFilter !== 'all' || !!search;
  const clearFilters = () => { setStatusFilter('all'); setSearch(''); };

  const filtered = useMemo(() => importTasks.filter((j) => {
    if (statusFilter !== 'all' && j.status !== statusFilter) return false;
    if (search && !(`${j.name}${j.source}`.toLowerCase().includes(search.toLowerCase()))) return false;
    return true;
  }), [search, statusFilter, importTasks]);

  const stats = useMemo(() => ({
    total: importTasks.length,
    running: importTasks.filter((j) => j.status === 'running').length,
    done: importTasks.reduce((s, j) => s + j.done, 0),
    failed: importTasks.reduce((s, j) => s + j.failed, 0),
  }), [importTasks]);

  const openDrawer = (j: ImportTaskItem) => {
    setDrawerTask(j);
    setDrawerOpen(true);
  };

  return (
    <div>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        marginBottom: 16, gap: 12, flexWrap: 'wrap',
      }}>
        <Space size={8} wrap>
          <Input size="small" placeholder="搜索任务名 / 数据源"
            prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
            style={{ width: 280 }} value={search} onChange={(e) => setSearch(e.target.value)}
            allowClear
          />
          <Space.Compact size="small">
            <Button type={statusFilter === 'all' ? 'primary' : 'default'} onClick={() => setStatusFilter('all')}>全部</Button>
            {(Object.keys(statusConf) as ImportTaskItem['status'][]).map((s) => (
              <Button key={s} type={statusFilter === s ? 'primary' : 'default'} onClick={() => setStatusFilter(s)}>{statusConf[s]?.label ?? '—'}</Button>
            ))}
          </Space.Compact>
          <span style={{ fontSize: 11, color: '#94a3b8', fontFamily: MONO }}>
            {filtered.length} / {stats.total}
          </span>
        </Space>
        <Space size={8}>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>新建回灌任务</Button>
        </Space>
      </div>

      <Surface padding={0}>
        <Table loading={isLoading}
          dataSource={filtered}
          rowKey="id"
          size="middle"
          pagination={false}
          scroll={{ x: 'max-content' }}
          locale={{ emptyText: <TableEmpty
            icon={hasActiveFilter ? 'filter' : 'connector'}
            title={hasActiveFilter ? '没有匹配的导入任务' : '历史数据回灌就绪'}
            action={hasActiveFilter ? { label: '清空筛选', onClick: clearFilters, type: 'default' } : { label: '新建导入任务', onClick: () => setCreateOpen(true), type: 'primary' }}
          /> }}
          onRow={(r) => ({ onClick: () => openDrawer(r), style: { cursor: 'pointer' } })}
          columns={[
            { title: 'ID', dataIndex: 'id', width: 80, render: (v) => <code style={{ fontFamily: MONO, fontSize: 11, color: '#94a3b8' }}>#{v}</code> },
            {
              title: '任务', dataIndex: 'name',
              render: (v, j) => (
                <div>
                  <strong style={{ color: '#0f172a' }}>{v}</strong>
                  <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
                    {j.resourceTypes.map((r) => (
                      <span key={r} style={{ fontFamily: MONO, marginRight: 6 }}>{r}</span>
                    ))}
                  </div>
                </div>
              ),
            },
            { title: '数据源', dataIndex: 'source', width: 150, render: (v) => <StatusPill tone="accent">{v}</StatusPill> },
            {
              title: '时间范围', width: 130,
              render: (_, j) => <span style={{ fontFamily: MONO, fontSize: 11, color: '#475569' }}>{j.rangeFrom} ~ {j.rangeTo}</span>,
            },
            {
              title: '进度', width: 240,
              render: (_, j) => {
                const pct = j.total > 0 ? (j.done / j.total) * 100 : 0;
                return (
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3, fontFamily: MONO, fontSize: 11 }}>
                      <span style={{ color: '#0f172a', fontWeight: 500 }}>{j.done.toLocaleString('zh-CN')} / {j.total.toLocaleString('zh-CN')}</span>
                      <span style={{ color: '#64748b' }}>{pct.toFixed(1)}%</span>
                    </div>
                    <Progress percent={pct} size="small" showInfo={false}
                      status={j.status === 'paused' ? 'exception' : j.status === 'completed' ? 'success' : j.status === 'failed' ? 'exception' : 'active'}
                      strokeColor={j.status === 'completed' ? '#16a34a' : j.status === 'failed' ? '#dc2626' : '#2563eb'} />
                  </div>
                );
              },
            },
            {
              title: '失败', dataIndex: 'failed', width: 80, align: 'right' as const,
              render: (v) => v > 0 ? <StatusPill tone="warning"><span style={{ fontFamily: MONO }}>{v.toLocaleString()}</span></StatusPill> : <span style={{ color: '#cbd5e1' }}>—</span>,
            },
            {
              title: '速率', dataIndex: 'rateRowsPerSec', width: 90, align: 'right' as const,
              render: (v, j) => j.status === 'running' && v ? <span style={{ fontFamily: MONO, fontSize: 11, color: '#16a34a' }}>{v} r/s</span> : <span style={{ color: '#cbd5e1' }}>—</span>,
            },
            {
              title: '状态', dataIndex: 'status', width: 90,
              render: (s: ImportTaskItem['status']) => <StatusPill tone={statusConf[s]?.tone} dot>{statusConf[s]?.label ?? '—'}</StatusPill>,
            },
            { title: 'ETA', dataIndex: 'eta', width: 100, render: (v) => <span style={{ fontFamily: MONO, fontSize: 11, color: '#64748b' }}>{v}</span> },
            {
              title: '', width: 110, align: 'right' as const,
              render: (_, j: ImportTaskItem) => (
                <Space size={2} onClick={(e) => e.stopPropagation()}>
                  {j.status === 'running' && (
                    <Button size="small" type="text" icon={<PauseOutlined />} title="暂停"
                      onClick={async () => {
                        try { await importTaskApi.pause(j.id); message.success('已暂停'); refetch(); }
                        catch (e: any) { message.error(e?.message || '操作失败'); }
                      }} />
                  )}
                  {(j.status === 'paused' || j.status === 'pending') && (
                    <Button size="small" type="text" icon={<ReloadOutlined />} title="启动"
                      onClick={async () => {
                        try { await importTaskApi.resume(j.id); message.success('已启动'); refetch(); }
                        catch (e: any) { message.error(e?.message || '操作失败'); }
                      }} />
                  )}
                  {j.status === 'failed' && (
                    <Button size="small" type="text" icon={<ReloadOutlined />} title="重试"
                      onClick={async () => {
                        try { await importTaskApi.retry(j.id); message.success('已触发重试'); refetch(); }
                        catch (e: any) { message.error(e?.message || '操作失败'); }
                      }} />
                  )}
                  <Button size="small" type="link" onClick={() => openDrawer(j)}>详情</Button>
                </Space>
              ),
            },
          ]}
        />
      </Surface>

      <TaskDrawer open={drawerOpen} task={drawerTask} onClose={() => setDrawerOpen(false)} />
      <CreateModal open={createOpen} onClose={() => setCreateOpen(false)} onCreated={refetch} connectorsFull={connectorsFull} />
    </div>
  );
}

function TaskDrawer({ open, task, onClose }: { open: boolean; task: ImportTaskItem | null; onClose: () => void }) {
  if (!task) return <Drawer open={open} onClose={onClose} width={720} title="任务详情" />;
  const pct = task.total > 0 ? (task.done / task.total) * 100 : 0;
  return (
    <Drawer
      open={open}
      onClose={onClose}
      width={720}
      title={
        <Space>
          <span style={{ fontWeight: 600 }}>{task.name}</span>
          <code style={{ fontFamily: MONO, fontSize: 11, color: '#94a3b8' }}>#{task.id}</code>
          <StatusPill tone={statusConf[task.status]?.tone} dot>{statusConf[task.status]?.label ?? '—'}</StatusPill>
        </Space>
      }
      extra={
        <Space size={6}>
          {task.status === 'running' && <Button size="small" icon={<PauseOutlined />}>暂停</Button>}
          {(task.status === 'paused' || task.status === 'pending') && <Button size="small" type="primary" icon={<ReloadOutlined />}>启动</Button>}
          {task.status === 'failed' && <Button size="small" type="primary" icon={<ReloadOutlined />} danger>重试</Button>}
        </Space>
      }
    >
      <Surface padding={14} style={{ marginBottom: 12 }}>
        <SectionHeader title="任务进度" />
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 8 }}>
          <div style={{
            fontFamily: MONO, fontSize: 28, fontWeight: 600, color: '#0f172a', letterSpacing: '-0.02em',
            fontVariantNumeric: 'tabular-nums',
          }}>{pct.toFixed(1)}%</div>
          <div style={{ fontFamily: MONO, fontSize: 12, color: '#94a3b8' }}>
            {task.done.toLocaleString('zh-CN')} / {task.total.toLocaleString('zh-CN')}
          </div>
        </div>
        <Progress percent={pct} size="default" showInfo={false}
          status={task.status === 'paused' ? 'exception' : task.status === 'completed' ? 'success' : task.status === 'failed' ? 'exception' : 'active'}
          strokeColor={task.status === 'completed' ? '#16a34a' : task.status === 'failed' ? '#dc2626' : '#2563eb'} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 16, marginTop: 14 }}>
          <KV k="数据源" v={task.source} />
          <KV k="时间范围" v={`${task.rangeFrom} ~ ${task.rangeTo}`} mono />
          <KV k="速率" v={task.rateRowsPerSec && task.status === 'running' ? `${task.rateRowsPerSec} r/s` : '—'} mono />
          <KV k="ETA" v={task.eta ?? '—'} mono />
          <KV k="开始时间" v={fmtDateTime(task.startedAt)} mono />
          <KV k="结束时间" v={fmtDateTime(task.finishedAt)} mono />
          <KV k="失败" v={task.failed.toLocaleString('zh-CN')} mono />
          <KV k="创建人" v={task.creatorName} />
        </div>
      </Surface>

      <Surface padding={14} style={{ marginBottom: 12 }}>
        <SectionHeader title="近 7 天速率 (rows/s)" />
        <RateSparkline data={task.rate7d ?? []} />
      </Surface>

      <Surface padding={0} style={{ marginBottom: 12 }}>
        <div style={{ padding: '10px 14px', borderBottom: '1px solid rgba(9,9,11,0.04)' }}>
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>
            事件日志（最近 50 条）
          </div>
        </div>
        <div style={{ maxHeight: 280, overflowY: 'auto' }}>
          {(task.events ?? []).map((e, i) => {
            const c = e.level === 'error' ? { color: '#dc2626', icon: <ExclamationCircleOutlined /> }
              : e.level === 'warn' ? { color: '#d97706', icon: <ExclamationCircleOutlined /> }
              : { color: '#16a34a', icon: <CheckCircleOutlined /> };
            return (
              <div key={i} style={{
                padding: '7px 14px',
                display: 'grid', gridTemplateColumns: '130px 80px 1fr', gap: 10,
                borderBottom: '1px solid rgba(9,9,11,0.03)', fontSize: 12,
              }}>
                <span style={{ fontFamily: MONO, fontSize: 11, color: '#64748b' }}>{fmtDateTime(e.ts)}</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: c.color, fontFamily: MONO, fontSize: 10, fontWeight: 600 }}>
                  {c.icon} {e.level.toUpperCase()}
                </span>
                <span style={{ color: '#0f172a' }}>{e.message}</span>
              </div>
            );
          })}
          {(task.events ?? []).length === 0 && (
            <div style={{ padding: 30, textAlign: 'center', color: '#a1a1aa', fontSize: 12 }}>暂无事件</div>
          )}
        </div>
      </Surface>

      <Surface padding={0}>
        <div style={{ padding: '10px 14px', borderBottom: '1px solid rgba(9,9,11,0.04)' }}>
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>
            错误样本（前 5 条）
          </div>
        </div>
        <div>
          {(task.errorSamples ?? []).map((e, i) => (
            <div key={i} style={{
              padding: '8px 14px', borderBottom: '1px solid rgba(9,9,11,0.03)',
              borderLeft: '3px solid #dc2626', background: '#fef2f2',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 3 }}>
                <span style={{ fontFamily: MONO, fontSize: 11, color: '#7f1d1d' }}>
                  row #{e.row}{e.field ? ` · ${e.field}` : ''}
                </span>
                <code style={{ fontFamily: MONO, fontSize: 11, color: '#7f1d1d' }}>{e.reason}</code>
              </div>
              {e.raw && (
                <code style={{ fontFamily: MONO, fontSize: 11, color: '#475569', display: 'block', wordBreak: 'break-all' }}>
                  {e.raw}
                </code>
              )}
            </div>
          ))}
          {(task.errorSamples ?? []).length === 0 && (
            <div style={{ padding: 20, textAlign: 'center', color: '#a1a1aa', fontSize: 12 }}>无错误样本</div>
          )}
        </div>
      </Surface>
    </Drawer>
  );
}

function CreateModal({ open, onClose, onCreated, connectorsFull }: {
  open: boolean; onClose: () => void; onCreated?: () => void; connectorsFull: ConnectorItem[];
}) {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  return (
    <Modal
      open={open}
      onCancel={onClose}
      title="新建回灌任务"
      okText="创建并启动"
      cancelText="取消"
      confirmLoading={saving}
      onOk={async () => {
        try {
          const values = await form.validateFields();
          setSaving(true);
          await importTaskApi.create(values);
          message.success('已创建回灌任务');
          onCreated?.();
          onClose();
        } catch (e: any) {
          if (e?.errorFields) return;
          message.error(e?.message || '创建失败');
        } finally { setSaving(false); }
      }}
      width={600}
    >
      <Form form={form} layout="vertical" size="middle"
        initialValues={{ resourceTypes: ['Patient', 'Encounter', 'MedicationRequest'] }}
      >
        <Form.Item name="name" label="任务名" rules={[{ required: true, message: '必填' }]}>
          <Input placeholder="心内科 2020-2024 历史病历回灌" />
        </Form.Item>
        <Form.Item name="source" label="数据源 (Connector)" rules={[{ required: true, message: '必填' }]}>
          <Select placeholder="选择 connector"
            options={connectorsFull.map((c) => ({ value: c.id, label: `${c.name} (${c.code})` }))} />
        </Form.Item>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <Form.Item name="rangeFrom" label="起始时间" rules={[{ required: true }]}>
            <DatePicker picker="month" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="rangeTo" label="结束时间" rules={[{ required: true }]}>
            <DatePicker picker="month" style={{ width: '100%' }} />
          </Form.Item>
        </div>
        <Form.Item name="resourceTypes" label="资源类型">
          <Select mode="multiple"
            options={['Patient', 'Encounter', 'MedicationRequest', 'Condition', 'Observation', 'DiagnosticReport', 'AllergyIntolerance', 'Procedure', 'MedicationAdministration', 'ImagingStudy'].map((r) => ({ value: r, label: r }))}
          />
        </Form.Item>
        <Form.Item name="description" label="说明">
          <Input.TextArea rows={2} placeholder="本次回灌的目的、特殊处理逻辑、注意事项..." />
        </Form.Item>
        <Form.Item label="并发设置">
          <Space>
            <span style={{ fontSize: 12, color: '#475569' }}>批大小</span>
            <Input defaultValue="512" style={{ width: 100, fontFamily: MONO }} />
            <span style={{ fontSize: 12, color: '#475569' }}>并发数</span>
            <Input defaultValue="4" style={{ width: 80, fontFamily: MONO }} />
            <span style={{ fontSize: 12, color: '#475569' }}>失败阈值</span>
            <Input defaultValue="5%" style={{ width: 100, fontFamily: MONO }} />
          </Space>
        </Form.Item>
      </Form>
    </Modal>
  );
}

function RateSparkline({ data }: { data: { date: string; rate: number }[] }) {
  if (data.length === 0) {
    return <div style={{ padding: 30, textAlign: 'center', color: '#a1a1aa', fontSize: 12 }}>暂无速率数据</div>;
  }
  const H = 100, W = 600;
  const pad = { l: 36, r: 8, t: 8, b: 22 };
  const innerW = W - pad.l - pad.r, innerH = H - pad.t - pad.b;
  const maxR = Math.max(1, ...data.map((d) => d.rate));
  const step = data.length > 1 ? innerW / (data.length - 1) : 0;
  const bars = data.map((d, i) => ({
    x: pad.l + i * step - 10,
    y: pad.t + innerH - (d.rate / maxR) * innerH,
    h: (d.rate / maxR) * innerH,
    label: d.date,
    v: d.rate,
  }));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} style={{ display: 'block' }}>
      {[0, 0.5, 1].map((r, i) => (
        <line key={i} x1={pad.l} x2={pad.l + innerW}
          y1={pad.t + innerH * (1 - r)} y2={pad.t + innerH * (1 - r)}
          stroke="#f1f5f9" strokeWidth={1} />
      ))}
      {[0, maxR].map((v, i) => (
        <text key={i} x={pad.l - 6} y={pad.t + innerH * (1 - v / maxR) + 3}
          textAnchor="end" fontSize={10} fill="#94a3b8" fontFamily={MONO}>
          {Math.round(v)}
        </text>
      ))}
      {bars.map((b, i) => (
        <g key={i}>
          <rect x={b.x} y={b.y} width={20} height={b.h} fill="#2563eb" opacity={0.85} rx={2} />
          <text x={b.x + 10} y={H - 6} textAnchor="middle" fontSize={10} fill="#94a3b8" fontFamily={MONO}>
            {b.label}
          </text>
        </g>
      ))}
    </svg>
  );
}

function SectionHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <h3 style={{ margin: 0, fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>{title}</h3>
      {subtitle && <div style={{ marginTop: 2, color: '#3f3f46', fontSize: 12 }}>{subtitle}</div>}
    </div>
  );
}

function KV({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <div>
      <div style={{ fontSize: 10, color: '#94a3b8', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 3 }}>{k}</div>
      <div style={{
        fontSize: 12, color: '#0f172a', fontWeight: 500,
        ...(mono ? { fontFamily: MONO } : {}),
      }}>{v}</div>
    </div>
  );
}
