// /admin/operations - 运营兜底：raw_event 浏览器 + outbox + 事件日志
import { useEffect, useState } from 'react';
import { Tabs, Table, Tag, Space, Button, Input, Select, DatePicker, Modal, message, Tooltip, Statistic } from 'antd';
import { ReloadOutlined, ThunderboltOutlined, StopOutlined, EyeOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { Surface } from '@/components/ui';
import { rawEventApi, pushLogApi, eventLogApi } from '@/api/connector';
import type { RawEventRow, PushLogRow, EventLogRow } from '@/api/connector';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

export default function ConnectorOperations() {
  return (
    <div style={{ padding: 20, height: '100%', overflowY: 'auto' }}>
      <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#2563eb', marginBottom: 4 }}>
        CONNECTOR · 运营
      </div>
      <h2 style={{ margin: '0 0 18px', fontSize: 18, fontWeight: 700, color: '#0f172a' }}>对接运营兜底</h2>
      <Tabs
        defaultActiveKey="raw"
        items={[
          { key: 'raw',    label: '原始事件 (raw_event)', children: <RawEventPanel /> },
          { key: 'push',   label: '出站推送 (outbox)',   children: <PushLogPanel /> },
          { key: 'events', label: '运行事件日志',         children: <EventLogPanel /> },
        ]}
      />
    </div>
  );
}

// ────────────────────────── raw_event ──────────────────────────
function RawEventPanel() {
  const [rows, setRows] = useState<RawEventRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);
  const [status, setStatus] = useState<string | undefined>();
  const [sourceId, setSourceId] = useState<number | undefined>();
  const [summary, setSummary] = useState<{ total: number; processed: number; failed: number; pending: number } | null>(null);
  const [viewing, setViewing] = useState<RawEventRow | null>(null);

  const reload = () => {
    setLoading(true);
    rawEventApi.list({ status, sourceId, page, size })
      .then((r) => { setRows(r.items); setTotal(r.total); })
      .finally(() => setLoading(false));
    rawEventApi.summary(sourceId).then((s) => setSummary(s as any));
  };
  useEffect(() => { reload(); /* eslint-disable-next-line */ }, [status, sourceId, page, size]);

  const replay = async (e: RawEventRow) => {
    try {
      const r = await rawEventApi.replay(e.id, e.received_at);
      if (r.ok) message.success(`重放成功，写入 ${r.rowsWritten} 行`);
      else message.error(`重放失败：${r.error ?? '未知原因'}`);
      reload();
    } catch (ex: any) { message.error(ex?.message ?? '重放失败'); }
  };

  return (
    <div>
      {summary && (
        <Space size={24} style={{ marginBottom: 16 }}>
          <Statistic title="近 7 天总" value={summary.total} valueStyle={{ fontSize: 22 }} />
          <Statistic title="已处理" value={summary.processed} valueStyle={{ fontSize: 22, color: '#16a34a' }} />
          <Statistic title="失败"   value={summary.failed}    valueStyle={{ fontSize: 22, color: '#dc2626' }} />
          <Statistic title="待处理" value={summary.pending}   valueStyle={{ fontSize: 22, color: '#f59e0b' }} />
        </Space>
      )}
      <Space style={{ marginBottom: 12 }}>
        <Select value={status} allowClear placeholder="状态" style={{ width: 130 }} onChange={(v) => { setStatus(v); setPage(1); }}
          options={['pending', 'processed', 'failed'].map((v) => ({ value: v, label: v }))} />
        <Input placeholder="connector ID" style={{ width: 120 }} onPressEnter={(e) => { setSourceId(Number((e.target as HTMLInputElement).value) || undefined); setPage(1); }} />
        <Button icon={<ReloadOutlined />} onClick={reload}>刷新</Button>
      </Space>
      <Surface padding={0}>
        <Table
          loading={loading}
          dataSource={rows}
          rowKey={(r) => `${r.id}-${r.received_at}`}
          size="middle"
          pagination={{ current: page, pageSize: size, total, onChange: (p, s) => { setPage(p); setSize(s); }, showSizeChanger: true }}
          columns={[
            { title: 'ID', dataIndex: 'id', width: 120, render: (v) => <code style={{ fontFamily: MONO, fontSize: 11 }}>{v}</code> },
            { title: 'source', dataIndex: 'source_id', width: 80, render: (v) => <code style={{ fontFamily: MONO, fontSize: 11 }}>#{v}</code> },
            { title: '事件类型', dataIndex: 'event_type', width: 130 },
            { title: '状态', dataIndex: 'process_status', width: 100, render: (s) =>
              <Tag color={s === 'processed' ? 'green' : s === 'failed' ? 'red' : 'orange'}>{s}</Tag> },
            { title: '重试', dataIndex: 'retry_count', width: 60, align: 'center' as const },
            { title: '接收时间', dataIndex: 'received_at', width: 180, render: (v) => <span style={{ fontFamily: MONO, fontSize: 11 }}>{dayjs(v).format('MM-DD HH:mm:ss')}</span> },
            { title: '错误', dataIndex: 'process_error', ellipsis: true, render: (v) => v ? <span style={{ color: '#dc2626', fontSize: 11 }}>{v}</span> : <span style={{ color: '#cbd5e1' }}>—</span> },
            { title: '大小', dataIndex: 'payload_size', width: 80, render: (v) => v != null ? `${(v / 1024).toFixed(1)}K` : '—' },
            { title: '操作', width: 160, align: 'right' as const, render: (_, r: RawEventRow) => (
              <Space size={4}>
                <Tooltip title="查看完整 payload"><Button size="small" type="text" icon={<EyeOutlined />} onClick={() => setViewing(r)} /></Tooltip>
                <Button size="small" type="link" icon={<ThunderboltOutlined />} onClick={() => replay(r)}>重放</Button>
              </Space>
            ) },
          ]}
        />
      </Surface>
      <Modal open={!!viewing} onCancel={() => setViewing(null)} footer={null} width={900}
        title={viewing ? `raw_event #${viewing.id}` : ''}>
        <PayloadViewer eventId={viewing?.id} receivedAt={viewing?.received_at} />
      </Modal>
    </div>
  );
}

function PayloadViewer({ eventId, receivedAt }: { eventId?: number; receivedAt?: string }) {
  const [full, setFull] = useState<RawEventRow | null>(null);
  useEffect(() => {
    if (eventId && receivedAt) rawEventApi.detail(eventId, receivedAt).then(setFull);
    else setFull(null);
  }, [eventId, receivedAt]);
  if (!full) return <div style={{ padding: 30, textAlign: 'center', color: '#94a3b8' }}>加载中…</div>;
  return (
    <pre style={{ fontFamily: MONO, fontSize: 11, background: '#0f172a', color: '#e2e8f0',
      padding: 14, borderRadius: 6, maxHeight: 500, overflow: 'auto' }}>
      {typeof full.raw_payload === 'string' ? full.raw_payload : JSON.stringify(full.raw_payload, null, 2)}
    </pre>
  );
}

// ────────────────────────── outbox / push-log ──────────────────────────
function PushLogPanel() {
  const [rows, setRows] = useState<PushLogRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);
  const [status, setStatus] = useState<string | undefined>();
  const [summary, setSummary] = useState<any>(null);
  const [viewing, setViewing] = useState<PushLogRow | null>(null);

  const reload = () => {
    setLoading(true);
    pushLogApi.list({ status, page, size })
      .then((r) => { setRows(r.items); setTotal(r.total); })
      .finally(() => setLoading(false));
    pushLogApi.summary().then(setSummary);
  };
  useEffect(() => { reload(); /* eslint-disable-next-line */ }, [status, page, size]);

  const requeue = async (id: number) => {
    if (await pushLogApi.requeue(id)) { message.success('已重新入队'); reload(); }
    else message.warning('仅 dead 状态可重新入队');
  };
  const cancel = async (id: number) => {
    if (await pushLogApi.cancel(id)) { message.success('已取消'); reload(); }
    else message.warning('仅 queued/retrying 可取消');
  };

  return (
    <div>
      {summary && (
        <Space size={24} style={{ marginBottom: 16 }}>
          <Statistic title="近 7 天总" value={summary.total} valueStyle={{ fontSize: 22 }} />
          <Statistic title="sent"      value={summary.sent ?? 0}    valueStyle={{ fontSize: 22, color: '#16a34a' }} />
          <Statistic title="dead"      value={summary.dead ?? 0}    valueStyle={{ fontSize: 22, color: '#dc2626' }} />
          <Statistic title="retrying"  value={summary.retrying ?? 0} valueStyle={{ fontSize: 22, color: '#f59e0b' }} />
          <Statistic title="queued"    value={summary.queued ?? 0}  valueStyle={{ fontSize: 22, color: '#64748b' }} />
          <Statistic title="平均耗时" value={summary.avg_ms ? Math.round(summary.avg_ms) : 0} suffix="ms" valueStyle={{ fontSize: 22 }} />
        </Space>
      )}
      <Space style={{ marginBottom: 12 }}>
        <Select value={status} allowClear placeholder="状态" style={{ width: 130 }} onChange={(v) => { setStatus(v); setPage(1); }}
          options={['queued', 'sending', 'sent', 'retrying', 'failed', 'dead'].map((v) => ({ value: v, label: v }))} />
        <Button icon={<ReloadOutlined />} onClick={reload}>刷新</Button>
      </Space>
      <Surface padding={0}>
        <Table
          loading={loading}
          dataSource={rows}
          rowKey="id"
          size="middle"
          pagination={{ current: page, pageSize: size, total, onChange: (p, s) => { setPage(p); setSize(s); } }}
          columns={[
            { title: 'ID', dataIndex: 'id', width: 110, render: (v) => <code style={{ fontFamily: MONO, fontSize: 11 }}>{v}</code> },
            { title: 'connector', dataIndex: 'connector_id', width: 90 },
            { title: '资源', dataIndex: 'resource_type', width: 130 },
            { title: '路径', dataIndex: 'endpoint_path', ellipsis: true, render: (v) => <code style={{ fontFamily: MONO, fontSize: 11 }}>{v}</code> },
            { title: '状态', dataIndex: 'status', width: 100, render: (s) =>
              <Tag color={s === 'sent' || s === 'acked' ? 'green' : s === 'dead' || s === 'failed' ? 'red' : s === 'retrying' ? 'orange' : 'default'}>{s}</Tag> },
            { title: '重试', dataIndex: 'retry_count', width: 60, align: 'center' as const },
            { title: '下次重试', dataIndex: 'next_retry_at', width: 150, render: (v) => v ? <span style={{ fontFamily: MONO, fontSize: 11 }}>{dayjs(v).format('MM-DD HH:mm:ss')}</span> : '—' },
            { title: 'HTTP', dataIndex: 'response_status', width: 60, render: (v) => v ?? '—' },
            { title: '耗时', dataIndex: 'duration_ms', width: 70, render: (v) => v ? `${v}ms` : '—' },
            { title: '操作', width: 200, align: 'right' as const, render: (_, r: PushLogRow) => (
              <Space size={4}>
                <Tooltip title="详情"><Button size="small" type="text" icon={<EyeOutlined />} onClick={() => setViewing(r)} /></Tooltip>
                <Button size="small" type="link" icon={<ThunderboltOutlined />} disabled={r.status !== 'dead'} onClick={() => requeue(r.id)}>重发</Button>
                <Button size="small" type="link" danger icon={<StopOutlined />} disabled={!['queued', 'retrying'].includes(r.status)} onClick={() => cancel(r.id)}>放弃</Button>
              </Space>
            ) },
          ]}
        />
      </Surface>
      <Modal open={!!viewing} onCancel={() => setViewing(null)} footer={null} width={900}
        title={viewing ? `push_log #${viewing.id}` : ''}>
        {viewing && (
          <div>
            <div style={{ fontSize: 11, color: '#64748b', marginBottom: 6 }}>request_payload</div>
            <pre style={{ fontFamily: MONO, fontSize: 11, background: '#f1f5f9', padding: 12, borderRadius: 6, maxHeight: 260, overflow: 'auto' }}>
              {viewing.request_payload ?? '—'}
            </pre>
            <div style={{ fontSize: 11, color: '#64748b', margin: '12px 0 6px' }}>response_body</div>
            <pre style={{ fontFamily: MONO, fontSize: 11, background: '#0f172a', color: '#e2e8f0', padding: 12, borderRadius: 6, maxHeight: 260, overflow: 'auto' }}>
              {viewing.response_body ?? '—'}
            </pre>
            {viewing.last_error && <div style={{ marginTop: 12, color: '#dc2626', fontSize: 12 }}>错误：{viewing.last_error}</div>}
          </div>
        )}
      </Modal>
    </div>
  );
}

// ────────────────────────── event log ──────────────────────────
function EventLogPanel() {
  const [rows, setRows] = useState<EventLogRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(30);
  const [level, setLevel] = useState<string | undefined>();
  const [eventType, setEventType] = useState<string | undefined>();
  const [q, setQ] = useState<string | undefined>();
  const [range, setRange] = useState<[dayjs.Dayjs, dayjs.Dayjs] | null>(null);

  const reload = () => {
    setLoading(true);
    eventLogApi.list({ level, eventType, q, page, size,
      from: range?.[0]?.toISOString(), to: range?.[1]?.toISOString() })
      .then((r) => { setRows(r.items); setTotal(r.total); })
      .finally(() => setLoading(false));
  };
  useEffect(() => { reload(); /* eslint-disable-next-line */ }, [level, eventType, q, page, size, range]);

  return (
    <div>
      <Space style={{ marginBottom: 12 }}>
        <Select value={level} allowClear placeholder="级别" style={{ width: 120 }} onChange={(v) => { setLevel(v); setPage(1); }}
          options={['info', 'warning', 'critical'].map((v) => ({ value: v, label: v }))} />
        <Select value={eventType} allowClear placeholder="事件类型" style={{ width: 160 }} onChange={(v) => { setEventType(v); setPage(1); }}
          options={['endpoint_pull', 'db_pull', 'webhook_inbound', 'hl7_mllp', 'file_watch'].map((v) => ({ value: v, label: v }))} />
        <Input.Search allowClear placeholder="搜索消息/资源 ID" style={{ width: 240 }} onSearch={(v) => { setQ(v); setPage(1); }} />
        <DatePicker.RangePicker showTime onChange={(v) => setRange(v as any)} />
        <Button icon={<ReloadOutlined />} onClick={reload}>刷新</Button>
      </Space>
      <Surface padding={0}>
        <Table
          loading={loading}
          dataSource={rows}
          rowKey="id"
          size="middle"
          pagination={{ current: page, pageSize: size, total, onChange: (p, s) => { setPage(p); setSize(s); }, pageSizeOptions: [20, 30, 50, 100] }}
          columns={[
            { title: '时间', dataIndex: 'ts', width: 170, render: (v) => <span style={{ fontFamily: MONO, fontSize: 11 }}>{dayjs(v).format('MM-DD HH:mm:ss')}</span> },
            { title: '级别', dataIndex: 'level', width: 80, render: (l) =>
              <Tag color={l === 'info' ? 'blue' : l === 'warning' ? 'orange' : 'red'}>{l}</Tag> },
            { title: 'Connector', dataIndex: 'connectorCode', width: 160, render: (_, r: EventLogRow) => r.connectorCode ?? `#${r.connectorId}` },
            { title: '事件', dataIndex: 'eventType', width: 130 },
            { title: '资源', dataIndex: 'resourceType', width: 100, render: (v) => v ?? '—' },
            { title: '消息', dataIndex: 'message', ellipsis: true, render: (v) => <span style={{ fontSize: 11 }}>{v}</span> },
          ]}
        />
      </Surface>
    </div>
  );
}
