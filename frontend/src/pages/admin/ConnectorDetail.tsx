// Connector 详情页 (/admin/connectors/:id)
import { useMemo, useState, useEffect } from 'react';
import { Input, InputNumber, Select, Switch, Modal, Form, Tooltip } from 'antd';
import { PlusOutlined, DeleteOutlined, ThunderboltOutlined } from '@ant-design/icons';
import type { ConnectorEndpoint, MappingRuleItem as _MappingRuleItem } from '@/types';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Space, Tabs, Table, message } from 'antd';
import {
  ArrowLeftOutlined, EditOutlined, ReloadOutlined, PauseOutlined,
  DatabaseOutlined, ApiOutlined, GlobalOutlined, FileOutlined,
} from '@ant-design/icons';
import { useHideChromeOnMount } from '@/stores/ui';
import { Surface, StatusPill } from '@/components/ui';
import { EmptyState } from '@/components/EmptyState';
import { useApiQuery } from '@/hooks/useApi';
import { connectorApi, mappingApi } from '@/api/connector';
import type { ConnectorItem, MappingRuleItem } from '@/types';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const statusConf = {
  active: { tone: 'success' as const, label: '运行中' },
  paused: { tone: 'warning' as const, label: '已暂停' },
  error:  { tone: 'danger'  as const, label: '错误' },
};

const sourceTypeMeta = {
  db_pull:           { icon: <DatabaseOutlined />, label: 'DB Pull (PostgreSQL/Oracle 等)' },
  rest_api_pull:     { icon: <ApiOutlined />,      label: 'REST API Pull (一组 endpoint)' },
  hl7_mllp:          { icon: <ApiOutlined />,      label: 'HL7 v2 MLLP 监听' },
  fhir_subscription: { icon: <ApiOutlined />,      label: 'FHIR R4 Subscription' },
  webhook:           { icon: <GlobalOutlined />,   label: 'REST Webhook 接收' },
  file_watch:        { icon: <FileOutlined />,     label: 'File Watch (定时扫描)' },
} as const;

const fmtDateTime = (s?: string) => s ? new Date(s).toLocaleString('zh-CN', {
  month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
}) : '—';

export default function ConnectorDetail() {
  useHideChromeOnMount();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: cData, isLoading } = useApiQuery(
    ['connector', 'detail', id],
    () => connectorApi.get(id!),
    { enabled: !!id },
  );
  const { data: mappingPage } = useApiQuery(['connector', 'mappings'], () => mappingApi.list({ page: 1, size: 200 }));
  const mappingRules: MappingRuleItem[] = mappingPage?.items ?? [];

  if (!cData) {
    return (
      <div style={{ margin: -24, height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#ffffff' }}>
        <EmptyState
          icon="connector"
          title={isLoading ? '加载中…' : 'Connector 不存在'}
          action={{ label: '返回列表', onClick: () => navigate('/admin/connectors'), type: 'default' }}
        />
      </div>
    );
  }
  const c: ConnectorItem = cData;

  return (
    <div style={{
      margin: -24, height: '100vh',
      display: 'flex', flexDirection: 'column',
      background: '#ffffff',
    }}>
      {/* Banner */}
      <div style={{
        flexShrink: 0, padding: '10px 20px 12px',
        background: '#ffffff',
        boxShadow: '0 1px 0 rgba(15,23,42,0.04)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <Space size={12} style={{ minWidth: 0 }}>
            <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/admin/connectors')} />
            <div style={{
              width: 36, height: 36, borderRadius: 8, flexShrink: 0,
              background: '#eff6ff', color: '#2563eb',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18,
            }}>{sourceTypeMeta[c.sourceType].icon}</div>
            <div style={{ lineHeight: 1.3, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }}>
                  {c.name}
                </h2>
                <code style={{ fontFamily: MONO, fontSize: 12, color: '#64748b' }}>{c.code}</code>
                <StatusPill tone={statusConf[c.status]?.tone} dot>{statusConf[c.status]?.label ?? '—'}</StatusPill>
                <StatusPill tone="accent">{sourceTypeMeta[c.sourceType].label}</StatusPill>
                {c.vendor && <StatusPill tone="info">{c.vendor}{c.vendorVersion ? ` ${c.vendorVersion}` : ''}</StatusPill>}
              </div>
              <div style={{ display: 'flex', gap: 10, fontSize: 11, color: '#71717a', marginTop: 2 }}>
                <span>负责人 {c.ownerName ?? '—'}</span>
                <span style={{ color: '#d4d4d8' }}>·</span>
                <span style={{ fontFamily: MONO }}>创建 {fmtDateTime(c.createdAt)}</span>
                <span style={{ color: '#d4d4d8' }}>·</span>
                <span style={{ fontFamily: MONO }}>最后同步 {fmtDateTime(c.lastSyncAt)}</span>
              </div>
            </div>
          </Space>
          <Space size={6}>
            <Button size="small" icon={<ReloadOutlined />}
              onClick={async () => {
                try { await connectorApi.resume(c.id); message.success('已触发同步'); }
                catch (e: any) { message.error(e?.message ?? '操作失败'); }
              }}>立即同步</Button>
            <Button size="small" icon={c.status === 'active' ? <PauseOutlined /> : <ReloadOutlined />}
              onClick={() => message.info(c.status === 'active' ? '已暂停' : '已启动')}
            >{c.status === 'active' ? '暂停' : c.status === 'error' ? '重连' : '启动'}</Button>
            <Button size="small" type="primary" icon={<EditOutlined />}
              onClick={() => navigate(`/admin/connectors/${c.id}/edit`)}>编辑</Button>
          </Space>
        </div>
        {c.description && (
          <div style={{
            marginTop: 8, marginLeft: 60,
            fontSize: 12, color: '#475569', lineHeight: 1.6, maxWidth: 880,
          }}>{c.description}</div>
        )}
      </div>

      <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', background: '#f8fafc' }}>
        <Tabs
          defaultActiveKey="overview"
          tabBarStyle={{ margin: 0, padding: '0 20px', background: '#ffffff', borderBottom: '1px solid rgba(15,23,42,0.04)' }}
          items={[
            { key: 'overview', label: '连接概览',  children: <OverviewTab c={c} /> },
            ...((c.sourceType === 'rest_api_pull' || c.sourceType === 'db_pull') ? [{
              key: 'endpoints',
              label: c.sourceType === 'db_pull' ? '拉取 SQL' : '接口列表',
              children: <EndpointsTab connectorId={c.id} mappingRules={mappingRules} sourceType={c.sourceType} />
            }] : []),
            { key: 'monitor',  label: '同步监控',  children: <MonitorTab c={c} /> },
            { key: 'errors',   label: '错误日志',  children: <ErrorsTab c={c} /> },
            { key: 'mapping',  label: '资源 Mapping', children: <MappingTab c={c} mappingRules={mappingRules} /> },
          ]}
          style={{ flex: 1, display: 'flex', flexDirection: 'column' }}
        />
      </div>
    </div>
  );
}

// ─── 概览 ─────────────────────────────────────────────
function OverviewTab({ c }: { c: ConnectorItem }) {
  return (
    <div style={{ padding: 16, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
        <Kpi label="今日事件" value={c.todayEvents.toLocaleString('zh-CN')} sub="条" />
        <Kpi label="成功率" value={`${(c.successRate * 100).toFixed(1)}%`}
          color={c.successRate > 0.95 ? '#16a34a' : c.successRate > 0 ? '#d97706' : '#dc2626'} sub="最近 24h" />
        <Kpi label="承接资源" value={String((c.resourceTypes ?? []).length)} sub="类 FHIR 资源" />
        <Kpi label="错误数" value={String((c.errorLogs ?? []).length)} sub="近 7 天"
          color={(c.errorLogs ?? []).length > 5 ? '#dc2626' : (c.errorLogs ?? []).length > 0 ? '#d97706' : '#16a34a'} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <Surface padding={14}>
          <SectionHeader title="基础信息" />
          <KV k="连接器编码" v={c.code} mono />
          <KV k="类型" v={sourceTypeMeta[c.sourceType].label} />
          <KV k="厂商" v={c.vendor ?? '—'} />
          <KV k="厂商版本" v={c.vendorVersion ?? '—'} mono />
          <KV k="同步模式" v={c.syncMode === 'realtime' ? '实时' : c.syncMode === 'incremental' ? `增量（${c.syncIntervalSec ?? 0}s）` : `批次（${c.syncIntervalSec ?? 0}s）`} />
          <KV k="重试策略" v={c.retryPolicy ? `${c.retryPolicy.maxRetries} 次 / 退避 ${c.retryPolicy.backoffMs}ms` : '默认 3 次 · 指数退避'} mono />
          <KV k="Endpoint" v={c.endpoint} mono />
          <KV k="负责人" v={c.ownerName ?? '—'} />
          <KV k="创建时间" v={fmtDateTime(c.createdAt)} mono />
        </Surface>

        <Surface padding={14}>
          <SectionHeader title="具体配置" subtitle="由 sourceType 决定的特定字段" />
          {c.sourceType === 'db_pull' && c.dbConfig && (
            <>
              <KV k="host" v={c.dbConfig.host} mono />
              <KV k="port" v={String(c.dbConfig.port)} mono />
              <KV k="database" v={c.dbConfig.database} mono />
              <KV k="schema" v={c.dbConfig.schema} mono />
              <KV k="username" v={c.dbConfig.username} mono />
              <KV k="SSL 模式" v={c.dbConfig.sslMode} mono />
              {c.dbPullSql && (
                <div style={{ marginTop: 10 }}>
                  <div style={{ fontSize: 11, color: '#71717a', marginBottom: 4 }}>拉取 SQL</div>
                  <pre style={{
                    margin: 0, padding: 10, background: '#0f172a', color: '#e2e8f0',
                    fontFamily: MONO, fontSize: 11, lineHeight: 1.5, borderRadius: 6,
                    whiteSpace: 'pre-wrap', wordBreak: 'break-word',
                  }}>{c.dbPullSql}</pre>
                </div>
              )}
            </>
          )}
          {c.sourceType === 'hl7_mllp' && c.hl7Config && (
            <>
              <KV k="监听 host" v={c.hl7Config.listenHost} mono />
              <KV k="监听 port" v={String(c.hl7Config.listenPort)} mono />
              <KV k="字符集" v={c.hl7Config.encoding} mono />
              <KV k="ACK 模式" v={c.hl7Config.ackMode} mono />
              <KV k="协议版本" v="HL7 v2.5" mono />
              <KV k="消息类型" v="ORU^R01 / ADT^A01 / ADT^A03" mono />
            </>
          )}
          {c.sourceType === 'fhir_subscription' && c.fhirConfig && (
            <>
              <KV k="Base URL" v={c.fhirConfig.baseUrl} mono />
              <KV k="认证方式" v={c.fhirConfig.authType} mono />
              <KV k="Subscription ID" v={c.fhirConfig.subscriptionId ?? '—'} mono />
              <KV k="订阅资源" v={c.fhirConfig.resources.join(', ')} mono />
              <KV k="FHIR 版本" v="R4" mono />
            </>
          )}
          {c.sourceType === 'webhook' && c.webhookConfig && (
            <>
              <KV k="path" v={c.webhookConfig.path} mono />
              <KV k="签名头" v={c.webhookConfig.signatureHeader} mono />
              <KV k="secret" v={c.webhookConfig.secret} mono />
              <KV k="签名算法" v="HMAC-SHA256" mono />
              <KV k="幂等键" v="X-Idempotency-Key (header)" mono />
            </>
          )}
          {c.sourceType === 'file_watch' && c.fileConfig && (
            <>
              <KV k="监视目录" v={c.fileConfig.watchDir} mono />
              <KV k="文件模式" v={c.fileConfig.pattern} mono />
              <KV k="扫描间隔" v={`${c.fileConfig.pollIntervalSec}s`} mono />
              <KV k="归档目录" v={c.fileConfig.archiveDir ?? '—'} mono />
              <KV k="解析格式" v="XML / CSV / JSON (auto)" mono />
            </>
          )}
        </Surface>
      </div>

      <Surface padding={14}>
        <SectionHeader title="承接资源" subtitle={`${(c.resourceTypes ?? []).length} 种 FHIR 资源`} />
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {(c.resourceTypes ?? []).map((r) => (
            <div key={r} style={{
              padding: '6px 12px', background: '#fafaf9', borderRadius: 5,
              border: '1px solid rgba(9,9,11,0.06)', fontSize: 12,
              display: 'inline-flex', alignItems: 'center', gap: 8,
            }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#2563eb' }} />
              <span style={{ fontFamily: MONO, fontWeight: 500, color: '#0f172a' }}>{r}</span>
            </div>
          ))}
        </div>
      </Surface>
    </div>
  );
}

// ─── 同步监控 ──────────────────────────────────────────
function MonitorTab({ c }: { c: ConnectorItem }) {
  const trend = c.syncTrend7d ?? [];
  const maxOk = Math.max(1, ...trend.map((d) => d.ok));

  return (
    <div style={{ padding: 16, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Surface padding={14}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
          <SectionHeader title="近 7 天同步量" subtitle="蓝色 = 成功 / 红色 = 失败（折线含点位）" />
          <span style={{ fontSize: 11, color: '#94a3b8', fontFamily: MONO }}>
            总成功 {trend.reduce((s, d) => s + d.ok, 0).toLocaleString()} · 总失败 {trend.reduce((s, d) => s + d.fail, 0)}
          </span>
        </div>
        <TrendChart data={trend} maxOk={maxOk} />
      </Surface>

      <Surface padding={0}>
        <div style={{ padding: '10px 14px', borderBottom: '1px solid rgba(9,9,11,0.04)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>
            实时事件流
          </div>
          <span style={{ fontSize: 11, color: '#16a34a', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#16a34a', display: 'inline-block' }} />
            实时
          </span>
        </div>
        <div style={{ maxHeight: 360, overflowY: 'auto' }}>
          {(c.recentEvents ?? []).map((raw: any, i) => {
            // 后端字段：level=info/warning/critical, ts, eventType, resourceType, message
            // 旧前端字段：type=ok/warn/error, resource, message
            const level = (raw.level ?? raw.type ?? 'info').toString();
            const type = level === 'info' || level === 'ok' ? 'ok'
              : level === 'warning' || level === 'warn' ? 'warn' : 'error';
            const resource = raw.resource ?? raw.resourceType ?? raw.eventType;
            const ts = raw.ts ?? raw.time;
            return (
              <div key={i} style={{
                padding: '8px 14px', display: 'grid',
                gridTemplateColumns: '130px 70px 130px 1fr',
                gap: 12, alignItems: 'center',
                borderBottom: '1px solid rgba(9,9,11,0.03)', fontSize: 12,
              }}>
                <span style={{ fontFamily: MONO, fontSize: 11, color: '#64748b' }}>{fmtDateTime(ts)}</span>
                <StatusPill tone={type === 'ok' ? 'success' : type === 'warn' ? 'warning' : 'danger'} dot>
                  {type === 'ok' ? 'OK' : type === 'warn' ? 'WARN' : 'ERROR'}
                </StatusPill>
                <code style={{ fontFamily: MONO, fontSize: 11, color: resource ? '#2563eb' : '#cbd5e1' }}>
                  {resource ?? '—'}
                </code>
                <span style={{ color: '#0f172a' }}>{raw.message}</span>
              </div>
            );
          })}
          {(c.recentEvents ?? []).length === 0 && (
            <div style={{ padding: 30, textAlign: 'center', color: '#a1a1aa', fontSize: 12 }}>暂无事件</div>
          )}
        </div>
      </Surface>
    </div>
  );
}

function TrendChart({ data, maxOk }: { data: { date: string; ok: number; fail: number }[]; maxOk: number }) {
  const H = 140;
  const W = 720;
  const pad = { l: 36, r: 8, t: 8, b: 22 };
  const innerW = W - pad.l - pad.r;
  const innerH = H - pad.t - pad.b;
  const step = data.length > 1 ? innerW / (data.length - 1) : 0;

  const okPts = data.map((d, i) => [pad.l + i * step, pad.t + innerH - (d.ok / maxOk) * innerH] as const);
  const failPts = data.map((d, i) => [pad.l + i * step, pad.t + innerH - (d.fail / maxOk) * innerH] as const);
  const path = (pts: readonly (readonly [number, number])[]) =>
    pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} style={{ display: 'block' }}>
      {/* y grid */}
      {[0, 0.25, 0.5, 0.75, 1].map((r, i) => (
        <line key={i} x1={pad.l} x2={pad.l + innerW}
          y1={pad.t + innerH * (1 - r)} y2={pad.t + innerH * (1 - r)}
          stroke="#f1f5f9" strokeWidth={1} />
      ))}
      {[0, 0.5, 1].map((r, i) => (
        <text key={i} x={pad.l - 6} y={pad.t + innerH * (1 - r) + 3}
          textAnchor="end" fontSize={9} fill="#94a3b8" fontFamily={MONO}>
          {Math.round(maxOk * r).toLocaleString()}
        </text>
      ))}
      <path d={path(okPts)} stroke="#2563eb" fill="none" strokeWidth={2} />
      <path d={path(failPts)} stroke="#dc2626" fill="none" strokeWidth={1.5} strokeDasharray="3,3" />
      {okPts.map((p, i) => (
        <circle key={`ok-${i}`} cx={p[0]} cy={p[1]} r={2.5} fill="#2563eb" />
      ))}
      {failPts.map((p, i) => (
        <circle key={`fail-${i}`} cx={p[0]} cy={p[1]} r={2} fill="#dc2626" />
      ))}
      {data.map((d, i) => (
        <text key={`x-${i}`} x={pad.l + i * step} y={H - 6}
          textAnchor="middle" fontSize={10} fill="#94a3b8" fontFamily={MONO}>{d.date}</text>
      ))}
    </svg>
  );
}

// ─── 错误日志 ─────────────────────────────────────────
function ErrorsTab({ c }: { c: ConnectorItem }) {
  return (
    <div style={{ padding: 16, overflowY: 'auto' }}>
      <Surface padding={0}>
        <Table
          dataSource={c.errorLogs ?? []}
          rowKey="id"
          size="middle"
          pagination={{ pageSize: 20 }}
          scroll={{ x: 'max-content' }}
          columns={[
            { title: '时间', dataIndex: 'ts', width: 150, render: (v) => <span style={{ fontFamily: MONO, fontSize: 11, color: '#64748b' }}>{fmtDateTime(v)}</span> },
            { title: '级别', dataIndex: 'level', width: 80, render: (v) => v === 'error' ? <StatusPill tone="danger" dot>error</StatusPill> : <StatusPill tone="warning" dot>warn</StatusPill> },
            { title: '错误码', dataIndex: 'code', width: 180, render: (v) => <code style={{ fontFamily: MONO, fontSize: 11, color: '#dc2626' }}>{v}</code> },
            { title: '描述', dataIndex: 'message', render: (v) => <span style={{ fontSize: 12, color: '#0f172a' }}>{v}</span> },
            { title: '', width: 100, align: 'right' as const, render: () => <Button size="small" type="link">详情</Button> },
          ]}
        />
        {(c.errorLogs ?? []).length === 0 && (
          <div style={{ padding: 40, textAlign: 'center', color: '#a1a1aa', fontSize: 12 }}>
            近期无错误日志
          </div>
        )}
      </Surface>
    </div>
  );
}

// ─── 资源 Mapping ─────────────────────────────────────
function MappingTab({ c, mappingRules }: { c: ConnectorItem; mappingRules: MappingRuleItem[] }) {
  const navigate = useNavigate();
  const ms = mappingRules.filter((m) => (c.linkedMappingIds ?? []).includes(m.id));
  return (
    <div style={{ padding: 16, overflowY: 'auto' }}>
      <Surface padding={0}>
        <div style={{ padding: '10px 14px', borderBottom: '1px solid rgba(9,9,11,0.04)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>
            关联 Mapping ({ms.length})
          </div>
          <Button size="small" type="primary"
            onClick={() => navigate(`/admin/mappings/new?connectorId=${c.id}`)}>新建 Mapping</Button>
        </div>
        <Table
          dataSource={ms}
          rowKey="id"
          size="middle"
          pagination={false}
          scroll={{ x: 'max-content' }}
          onRow={(r) => ({ onClick: () => navigate(`/admin/mappings/${r.id}`), style: { cursor: 'pointer' } })}
          columns={[
            { title: '编码', dataIndex: 'code', width: 200, render: (v) => <code style={{ fontFamily: MONO, fontSize: 12, color: '#2563eb' }}>{v}</code> },
            { title: '目标资源', dataIndex: 'resourceLabel', width: 110, render: (v, m) => <Space size={6}><StatusPill tone="accent">{v}</StatusPill><code style={{ fontFamily: MONO, fontSize: 10, color: '#94a3b8' }}>{m.resourceType}</code></Space> },
            { title: '版本', dataIndex: 'version', width: 60, render: (v) => <span style={{ fontFamily: MONO, color: '#2563eb', fontWeight: 500 }}>v{v}</span> },
            { title: '状态', dataIndex: 'status', width: 90, render: (s) => <StatusPill tone={s === 'active' ? 'success' : s === 'draft' ? 'warning' : 'neutral'} dot>{s === 'active' ? '已发布' : s === 'draft' ? '草稿' : '归档'}</StatusPill> },
            { title: '字段数', dataIndex: 'fieldCount', width: 80, align: 'right' as const, render: (v) => <span style={{ fontFamily: MONO }}>{v}</span> },
            { title: '命中率', dataIndex: 'coverage', width: 130, render: (v) => (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <div style={{ flex: 1, height: 4, background: '#f1f5f9', borderRadius: 2, overflow: 'hidden' }}>
                  <div style={{ width: `${v * 100}%`, height: '100%', background: v > 0.9 ? '#2563eb' : v > 0.7 ? '#d97706' : '#dc2626' }} />
                </div>
                <span style={{ fontFamily: MONO, fontSize: 11, minWidth: 32, textAlign: 'right' }}>{(v * 100).toFixed(0)}%</span>
              </div>
            ) },
            { title: '今日运行', dataIndex: 'todayRunCount', width: 100, align: 'right' as const, render: (v) => <span style={{ fontFamily: MONO, fontSize: 11 }}>{(v ?? 0).toLocaleString()}</span> },
            { title: '负责人', dataIndex: 'ownerName', width: 90 },
            { title: '更新', dataIndex: 'lastModifiedAt', width: 130, render: (v) => <span style={{ fontFamily: MONO, fontSize: 11, color: '#94a3b8' }}>{fmtDateTime(v)}</span> },
          ]}
        />
        {ms.length === 0 && (
          <div style={{ padding: 40, textAlign: 'center', color: '#a1a1aa', fontSize: 12 }}>
            该 Connector 尚未配置任何 Mapping
          </div>
        )}
      </Surface>
    </div>
  );
}

// ─── 小组件 ───────────────────────────────────────────
function SectionHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <h3 style={{ margin: 0, fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>
        {title}
      </h3>
      {subtitle && <div style={{ marginTop: 2, color: '#3f3f46', fontSize: 12 }}>{subtitle}</div>}
    </div>
  );
}

function Kpi({ label, value, sub, color = '#0f172a' }: { label: string; value: string; sub?: string; color?: string }) {
  return (
    <Surface padding={14}>
      <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 8 }}>{label}</div>
      <div style={{
        fontFamily: MONO, fontSize: 24, fontWeight: 600, color, lineHeight: 1,
        letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums',
      }}>{value}</div>
      {sub && <div style={{ marginTop: 6, fontSize: 11, color: '#94a3b8' }}>{sub}</div>}
    </Surface>
  );
}

function KV({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'baseline',
      padding: '6px 0', borderBottom: '1px solid rgba(9,9,11,0.04)', gap: 12,
    }}>
      <span style={{ fontSize: 11, color: '#71717a', flexShrink: 0 }}>{k}</span>
      <span style={{
        fontSize: 12, color: '#09090b', fontWeight: 500, textAlign: 'right',
        wordBreak: 'break-all',
        ...(mono ? { fontFamily: MONO, fontVariantNumeric: 'tabular-nums' } : {}),
      }}>{v}</span>
    </div>
  );
}

// ─── REST API Pull / DB Pull · 接口列表 ──────────────────────────
function EndpointsTab({ connectorId, mappingRules, sourceType }: { connectorId: number; mappingRules: _MappingRuleItem[]; sourceType: string }) {
  const isDb = sourceType === 'db_pull';
  const [endpoints, setEndpoints] = useState<ConnectorEndpoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState<Partial<ConnectorEndpoint> | null>(null);
  const [form] = Form.useForm();

  useEffect(() => {
    let alive = true;
    setLoading(true);
    connectorApi.listEndpoints(connectorId).then((r) => {
      if (alive) { setEndpoints(r ?? []); setLoading(false); }
    }).catch(() => { if (alive) { setEndpoints([]); setLoading(false); } });
    return () => { alive = false; };
  }, [connectorId, reload]);

  const openCreate = () => {
    setEditing({});
    form.resetFields();
    form.setFieldsValue(isDb
      ? { enabled: true, fetchSize: 500 }
      : { httpMethod: 'GET', enabled: true });
    setEditOpen(true);
  };
  const openEdit = (e: ConnectorEndpoint) => {
    setEditing(e);
    form.resetFields();
    form.setFieldsValue(e);
    setEditOpen(true);
  };
  const save = async () => {
    try {
      const values = await form.validateFields();
      if (editing?.id) await connectorApi.updateEndpoint(editing.id, values);
      else await connectorApi.createEndpoint(connectorId, values);
      message.success('已保存');
      setEditOpen(false);
      setReload((k) => k + 1);
    } catch (e: any) {
      if (!e?.errorFields) message.error(e?.message ?? '保存失败');
    }
  };
  const remove = async (id: number) => {
    try {
      await connectorApi.deleteEndpoint(id);
      message.success('已删除');
      setReload((k) => k + 1);
    } catch (e: any) { message.error(e?.message ?? '删除失败'); }
  };
  const tryFetch = async (id: number) => {
    try {
      const r = await connectorApi.testEndpoint(id);
      Modal.info({
        title: r.ok ? '试拉成功' : '试拉失败',
        width: 720,
        content: <pre style={{ fontFamily: MONO, fontSize: 11, background: '#0f172a', color: '#e2e8f0', padding: 12, borderRadius: 6, maxHeight: 400, overflow: 'auto' }}>{JSON.stringify(r, null, 2)}</pre>,
      });
    } catch (e: any) { message.error(e?.message ?? '试拉失败'); }
  };

  return (
    <div style={{ padding: 16, overflowY: 'auto', flex: 1 }}>
      <Surface padding={0}>
        <div style={{ padding: '10px 14px', borderBottom: '1px solid rgba(9,9,11,0.04)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>
              {isDb ? '拉取 SQL 列表' : '接口列表'}
            </div>
            <div style={{ fontSize: 11, color: '#a1a1aa', marginTop: 2 }}>
              {isDb
                ? `共 ${endpoints.length} 条 SQL。每条配 SELECT（{{lastSync}} 占位）/ cron / mapping，命中后流式入 CDR。`
                : `该 Connector 下挂 ${endpoints.length} 个 REST endpoint。每个 endpoint 配 path / method / cron / mapping 后定时拉取入 CDR。`}
            </div>
          </div>
          <Button type="primary" size="small" icon={<PlusOutlined />} onClick={openCreate}>{isDb ? '新增 SQL' : '新增接口'}</Button>
        </div>
        <Table
          loading={loading}
          dataSource={endpoints}
          rowKey="id"
          size="middle"
          pagination={false}
          scroll={{ x: 'max-content' }}
          columns={[
            { title: '名称', dataIndex: 'name', width: 180 },
            ...(isDb ? [
              {
                title: 'SQL', dataIndex: 'queryTemplate' as const,
                render: (v?: string) => v
                  ? <code style={{ fontFamily: MONO, fontSize: 11, color: '#475569' }}>
                      {v.length > 80 ? v.slice(0, 80) + '…' : v}
                    </code>
                  : <span style={{ color: '#cbd5e1' }}>—</span>,
              },
              { title: 'FetchSize', dataIndex: 'fetchSize' as const, width: 90, render: (v?: number) => v ?? 500 },
            ] : [
              {
                title: '方法', dataIndex: 'httpMethod' as const, width: 70,
                render: (v: string) => <code style={{ fontFamily: MONO, fontSize: 11, color: v === 'GET' ? '#16a34a' : '#2563eb' }}>{v}</code>,
              },
              {
                title: '路径', dataIndex: 'path' as const,
                render: (v: string) => <code style={{ fontFamily: MONO, fontSize: 11, color: '#475569' }}>{v}</code>,
              },
            ]),
            {
              title: 'CDR 资源', dataIndex: 'resourceType', width: 110,
              render: (v?: string) => v ? <StatusPill tone="info">{v}</StatusPill> : <span style={{ color: '#cbd5e1' }}>—</span>,
            },
            {
              title: 'Mapping', dataIndex: 'mappingId', width: 200,
              render: (v?: number) => {
                if (!v) return <span style={{ color: '#cbd5e1' }}>未关联</span>;
                const m = mappingRules.find((x) => x.id === v);
                return <code style={{ fontFamily: MONO, fontSize: 11, color: '#2563eb' }}>{m?.code ?? `#${v}`}</code>;
              },
            },
            {
              title: 'Cron', dataIndex: 'scheduleCron', width: 130,
              render: (v?: string) => v ? <code style={{ fontFamily: MONO, fontSize: 11 }}>{v}</code> : <span style={{ color: '#cbd5e1' }}>跟随父</span>,
            },
            {
              title: '启用', dataIndex: 'enabled', width: 70,
              render: (v: boolean) => <Switch size="small" checked={v} disabled />,
            },
            {
              title: '最近状态', dataIndex: 'lastStatus', width: 100,
              render: (v?: string) => v
                ? <StatusPill tone={v === 'success' ? 'success' : v === 'failed' ? 'danger' : 'neutral'} dot>{v}</StatusPill>
                : <span style={{ color: '#cbd5e1' }}>—</span>,
            },
            {
              title: '操作', width: 160, align: 'right' as const,
              render: (_, e: ConnectorEndpoint) => (
                <Space size={4}>
                  <Tooltip title="试拉一次"><Button size="small" type="text" icon={<ThunderboltOutlined />} onClick={() => tryFetch(e.id)} /></Tooltip>
                  <Button size="small" type="link" onClick={() => openEdit(e)}>编辑</Button>
                  <Button size="small" type="link" danger icon={<DeleteOutlined />} onClick={() => remove(e.id)} />
                </Space>
              ),
            },
          ]}
        />
      </Surface>

      <Modal
        open={editOpen}
        onCancel={() => setEditOpen(false)}
        onOk={save}
        title={editing?.id ? '编辑接口' : '新增接口'}
        width={640}
        destroyOnClose
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Form.Item name="name" label="名称" rules={[{ required: true, message: '必填' }]}>
            <Input placeholder={isDb ? '如：抗菌药物医嘱增量' : '如：患者主索引拉取'} />
          </Form.Item>
          {isDb ? (
            <>
              <Form.Item name="queryTemplate" label="SELECT SQL"
                rules={[{ required: true, message: '必填' }]}
                extra={<span style={{ fontSize: 11, color: '#64748b' }}>
                  占位 <code style={{ fontFamily: MONO }}>{'{{lastSync}}'}</code> 替换为上次拉取时间（ISO，会自动加引号）；单次拉取硬上限 50,000 行
                </span>}>
                <Input.TextArea rows={5}
                  placeholder={'SELECT pat_id, name, gender_code, birth_date, updated_at\n  FROM v_patient_inpatient\n WHERE updated_at > {{lastSync}}\n ORDER BY updated_at ASC'}
                  style={{ fontFamily: MONO, fontSize: 12 }} />
              </Form.Item>
              <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr 1fr', gap: 12 }}>
                <Form.Item name="fetchSize" label="JDBC fetchSize">
                  <InputNumber min={1} max={10000} style={{ width: '100%' }} placeholder="500" />
                </Form.Item>
                <Form.Item name="resourceType" label="CDR 资源类型">
                  <Select allowClear options={['patient', 'encounter', 'medicationRequest', 'observation', 'allergyIntolerance', 'procedure', 'condition', 'labResult', 'imaging'].map((v) => ({ value: v, label: v }))} placeholder="选择" />
                </Form.Item>
                <Form.Item name="mappingId" label="关联 Mapping">
                  <Select allowClear placeholder="可选" options={mappingRules.map((m) => ({ value: m.id, label: `${m.code} · ${m.connectorName}` }))} />
                </Form.Item>
              </div>
              <Form.Item name="scheduleCron" label="定时 Cron"
                extra="留空则跟随 Connector 全局 syncIntervalSec。示例 `0 */5 * * * *` 每 5 分钟">
                <Input placeholder="0 */5 * * * *" style={{ fontFamily: MONO }} />
              </Form.Item>
              <Form.Item name="enabled" label="启用" valuePropName="checked">
                <Switch />
              </Form.Item>
            </>
          ) : (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: 12 }}>
                <Form.Item name="httpMethod" label="方法" rules={[{ required: true }]}>
                  <Select options={['GET', 'POST', 'PUT', 'DELETE'].map((v) => ({ value: v, label: v }))} />
                </Form.Item>
                <Form.Item name="path" label="路径" rules={[{ required: true, message: '必填' }]}>
                  <Input placeholder="/api/v2/patients?since={{lastSync}}" style={{ fontFamily: MONO }} />
                </Form.Item>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <Form.Item name="resourceType" label="CDR 资源类型">
                  <Select allowClear options={['patient', 'encounter', 'medicationRequest', 'observation', 'allergyIntolerance', 'procedure', 'condition', 'labResult', 'imaging'].map((v) => ({ value: v, label: v }))} placeholder="选择" />
                </Form.Item>
                <Form.Item name="mappingId" label="关联 Mapping">
                  <Select allowClear placeholder="可选" options={mappingRules.map((m) => ({ value: m.id, label: `${m.code} · ${m.connectorName}` }))} />
                </Form.Item>
              </div>
              <Form.Item name="scheduleCron" label="定时 Cron" extra="留空则跟随 Connector 全局 syncIntervalSec。示例 `0 */5 * * * *` 每 5 分钟">
                <Input placeholder="0 */5 * * * *" style={{ fontFamily: MONO }} />
              </Form.Item>
              <Form.Item name="bodyTemplate" label="请求 Body（POST/PUT 用）">
                <Input.TextArea rows={3} placeholder='{ "since": "{{lastSync}}", "pageSize": 100 }' style={{ fontFamily: MONO, fontSize: 11 }} />
              </Form.Item>
              <Form.Item name="enabled" label="启用" valuePropName="checked">
                <Switch />
              </Form.Item>
            </>
          )}
        </Form>
      </Modal>
    </div>
  );
}
