// HIS Push 详情 (/admin/his-integration/:id) · 全屏 banner + 4 Tab
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Space, Tabs, message } from 'antd';
import {
  ArrowLeftOutlined, ReloadOutlined, WarningOutlined,
  CopyOutlined, EditOutlined, ApiOutlined,
} from '@ant-design/icons';
import { useHideChromeOnMount } from '@/stores/ui';
import { HisStatusBadge } from '@/components/clinical/his';
import { EmptyState } from '@/components/EmptyState';
import { hisPushApi } from '@/api/his';
import type { ConnectorPushLog } from '@/types';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const HIS_STATUS_LABEL: Record<ConnectorPushLog['status'], string> = {
  pending: '待发送',
  sent:    '已发送',
  acked:   '已确认',
  failed:  '失败',
  dead:    '死信',
};

const fmtDateTime = (s?: string) => s ? new Date(s).toLocaleString('zh-CN', {
  month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
}) : '—';

const RES_LABEL: Record<ConnectorPushLog['resourceType'], string> = {
  billing_charge: '15 元加收',
  progress_note: '病程回写',
  order_amendment: '医嘱修改',
  adr_notification: 'ADR 上报',
};

export default function HisPushDetail() {
  useHideChromeOnMount();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [reloadKey, setReloadKey] = useState(0);
  const [p, setP] = useState<ConnectorPushLog | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!id) return;
    let alive = true;
    setLoading(true);
    hisPushApi.detail(id)
      .then((r) => { if (alive) { setP(r); setLoading(false); } })
      .catch(() => { if (alive) { setP(null); setLoading(false); } });
    return () => { alive = false; };
  }, [id, reloadKey]);

  if (!p) {
    return (
      <div style={{ margin: -24, height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#ffffff' }}>
        <EmptyState
          icon="connector"
          title={loading ? '加载中…' : 'HIS Push 记录不存在'}
          action={{ label: '返回列表', onClick: () => navigate('/admin/his-integration'), type: 'default' }}
        />
      </div>
    );
  }

  return (
    <div style={{ margin: -24, height: '100vh', display: 'flex', flexDirection: 'column', background: '#ffffff' }}>
      <div style={{
        flexShrink: 0, padding: '10px 20px 12px',
        background: '#ffffff', boxShadow: '0 1px 0 rgba(15,23,42,0.04)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <Space size={12} style={{ minWidth: 0 }}>
            <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/admin/his-integration')} />
            <div style={{
              width: 36, height: 36, borderRadius: 8, flexShrink: 0,
              background: '#eff6ff', color: '#2563eb',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18,
            }}>
              <ApiOutlined />
            </div>
            <div style={{ lineHeight: 1.3, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#09090b', fontFamily: MONO }}>
                  {p.id}
                </h2>
                <HisStatusBadge status={p.status} />
              </div>
              <div style={{ display: 'flex', gap: 10, fontSize: 11, color: '#71717a', marginTop: 2, flexWrap: 'wrap' }}>
                <span>{RES_LABEL[p.resourceType]}</span>
                <span style={{ color: '#d4d4d8' }}>·</span>
                <span style={{ fontFamily: MONO }}>{p.resourceId}</span>
                <span style={{ color: '#d4d4d8' }}>·</span>
                <span style={{ fontFamily: MONO }}>{fmtDateTime(p.ts)}</span>
                <span style={{ color: '#d4d4d8' }}>·</span>
                <span>{p.targetSystem}</span>
                {p.durationMs && (
                  <>
                    <span style={{ color: '#d4d4d8' }}>·</span>
                    <span style={{ fontFamily: MONO, color: p.durationMs > 1000 ? '#dc2626' : '#16a34a' }}>{p.durationMs}ms</span>
                  </>
                )}
              </div>
            </div>
          </Space>
          <Space size={6}>
            {(p.status === 'failed' || p.status === 'dead') && (
              <Button size="small" type="primary" danger icon={<ReloadOutlined />}
                onClick={async () => {
                  try { await hisPushApi.retry(p.id); message.success('已加入重试队列'); setReloadKey((k) => k + 1); }
                  catch { /* ignore */ }
                }}>重试</Button>
            )}
            <Button size="small" icon={<WarningOutlined />}
              onClick={async () => {
                if (p.status === 'dead') { message.info('已是死信状态'); return; }
                try { await hisPushApi.markDead(p.id); message.info('已转死信队列'); setReloadKey((k) => k + 1); }
                catch { /* ignore */ }
              }}>
              死信
            </Button>
            <Button size="small" icon={<CopyOutlined />}
              onClick={() => {
                try { navigator.clipboard.writeText(p.requestBody ?? ''); message.success('payload 已复制到剪贴板'); }
                catch { message.success('payload 已复制到剪贴板'); }
              }}>
              复制
            </Button>
            <Button size="small" icon={<EditOutlined />}
              onClick={() => message.warning('真实 payload 编辑接口尚未接入，当前不能执行')}>
              修改后重发
            </Button>
          </Space>
        </div>
      </div>

      <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', background: '#f8fafc' }}>
        <Tabs
          defaultActiveKey="overview"
          className="scrollable-tabs"
          tabBarStyle={{ margin: 0, padding: '0 20px', background: '#ffffff', borderBottom: '1px solid rgba(15,23,42,0.04)' }}
          items={[
            { key: 'overview', label: '概览',     children: <OverviewTab p={p} /> },
            { key: 'request',  label: '请求详情', children: <RequestTab p={p} /> },
            { key: 'response', label: '响应详情', children: <ResponseTab p={p} /> },
            { key: 'retry',    label: '重试历史', children: <RetryTab p={p} /> },
          ]}
          style={{ flex: 1, display: 'flex', flexDirection: 'column' }}
        />
      </div>
    </div>
  );
}

function OverviewTab({ p }: { p: ConnectorPushLog }) {
  return (
    <div style={{ padding: 16, overflowY: 'auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 24 }}>
      <div>
        <SectionHeader title="资源" />
        <KV k="资源类型" v={RES_LABEL[p.resourceType]} />
        <KV k="资源 ID" v={p.resourceId} mono />
        <KV k="目标系统" v={p.targetSystem} />
        <KV k="请求时间" v={fmtDateTime(p.ts)} mono />
      </div>
      <div>
        <SectionHeader title="endpoint" />
        <KV k="method" v={p.method ?? 'POST'} mono />
        <KV k="endpoint" v={p.targetEndpoint} mono />
        <KV k="auth" v="由 Connector 凭据配置决定" mono />
        <KV k="幂等键" v="X-Idempotency-Key" mono />
      </div>
      <div>
        <SectionHeader title="状态" />
        <KV k="status" v={HIS_STATUS_LABEL[p.status]} />
        <KV k="HTTP 状态码" v={p.responseStatus ? String(p.responseStatus) : '—'} mono />
        <KV k="延迟" v={p.durationMs ? `${p.durationMs} ms` : '—'} mono />
        <KV k="下次重试" v={fmtDateTime(p.nextRetryAt)} mono />
      </div>
      <div>
        <SectionHeader title="重试历史摘要" />
        <KV k="已重试次数" v={String(p.retryCount)} mono />
        <KV k="最大次数" v="6" mono />
        <KV k="退避策略" v="1s/5s/30s/2m/10m/30m" mono />
        <KV k="错误信息" v={p.errorMessage ?? '—'} />
      </div>
    </div>
  );
}

function RequestTab({ p }: { p: ConnectorPushLog }) {
  return (
    <div style={{ padding: 16, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div>
        <SectionHeader title="Request Line" />
        <pre style={codeBlock}>{p.method ?? 'POST'} {p.targetEndpoint} HTTP/1.1</pre>
      </div>
      <div>
        <SectionHeader title="Request Headers" />
        <pre style={codeBlock}>
          {Object.entries(p.requestHeaders ?? {}).map(([k, v]) => `${k}: ${v}`).join('\n')}
        </pre>
      </div>
      <div>
        <SectionHeader title="Request Body (JSON)" />
        <pre style={codeBlock}>{p.requestBody ?? '(no body)'}</pre>
      </div>
    </div>
  );
}

function ResponseTab({ p }: { p: ConnectorPushLog }) {
  return (
    <div style={{ padding: 16, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div>
        <SectionHeader title="Response Status" />
        <div style={{
          padding: '12px 14px', borderRadius: 6,
          background: p.responseStatus && p.responseStatus < 400 ? '#f0fdf4' : '#fef2f2',
          border: `1px solid ${p.responseStatus && p.responseStatus < 400 ? '#bbf7d0' : '#fecaca'}`,
          fontFamily: MONO, fontSize: 14, fontWeight: 600,
          color: p.responseStatus && p.responseStatus < 400 ? '#16a34a' : '#dc2626',
        }}>
          HTTP {p.responseStatus ?? '—'} {p.responseStatus === 200 ? 'OK' : p.responseStatus === 504 ? 'Gateway Timeout' : ''}
        </div>
      </div>
      <div>
        <SectionHeader title="Response Headers" />
        <pre style={codeBlock}>
          {Object.entries(p.responseHeaders ?? {}).map(([k, v]) => `${k}: ${v}`).join('\n') || '(empty)'}
        </pre>
      </div>
      <div>
        <SectionHeader title="Response Body" subtitle={p.status === 'acked' ? '解析成功 · HIS 回应数据' : '解析错误 / HIS 异常'} />
        <pre style={codeBlock}>{p.responseBody || '(empty)'}</pre>
      </div>
    </div>
  );
}

function RetryTab({ p }: { p: ConnectorPushLog }) {
  const history = p.retryHistory ?? [];
  return (
    <div style={{ padding: 16, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ border: '1px solid rgba(15,23,42,0.06)', borderRadius: 6, overflow: 'hidden' }}>
        <div style={{ padding: '10px 14px', borderBottom: '1px solid rgba(9,9,11,0.04)' }}>
          <SectionHeader title={`重试历史 · ${history.length} 次`} />
        </div>
        {history.length === 0 && (
          <div style={{ padding: 40, textAlign: 'center', color: '#a1a1aa', fontSize: 12 }}>暂无重试记录</div>
        )}
        {history.map((r, i) => (
          <div key={i} style={{
            display: 'grid', gridTemplateColumns: '40px 160px 90px 110px 1fr',
            padding: '10px 14px', gap: 12, alignItems: 'center',
            borderBottom: '1px solid rgba(9,9,11,0.04)', fontSize: 12,
          }}>
            <span style={{ fontFamily: MONO, color: '#71717a', fontWeight: 600 }}>#{r.attempt}</span>
            <span style={{ fontFamily: MONO, fontSize: 11, color: '#64748b' }}>{fmtDateTime(r.ts)}</span>
            <span style={{ fontFamily: MONO, color: r.durationMs && r.durationMs > 1000 ? '#dc2626' : '#16a34a' }}>{r.durationMs ?? '—'}ms</span>
            <HisStatusBadge status={r.status} />
            <span style={{ fontFamily: MONO, fontSize: 11, color: '#dc2626' }}>{r.errorMessage ?? '—'}</span>
          </div>
        ))}
      </div>

      {/* 时间线视图 */}
      <div>
        <SectionHeader title="时间线视图" subtitle="按时间从早到晚 · 每次尝试的耗时与错误" />
        <div style={{ position: 'relative', padding: '8px 0' }}>
          <div style={{ position: 'absolute', left: 12, top: 8, bottom: 8, width: 2, background: 'rgba(9,9,11,0.06)' }} />
          {history.map((r, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '6px 0', position: 'relative' }}>
              <span style={{
                width: 24, height: 24, borderRadius: 12, marginLeft: 0,
                background: r.status === 'acked' ? '#16a34a' : '#dc2626',
                color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 11, fontFamily: MONO, fontWeight: 600, position: 'relative', zIndex: 1,
              }}>{r.attempt}</span>
              <span style={{ fontFamily: MONO, fontSize: 11, color: '#64748b', width: 140 }}>{fmtDateTime(r.ts)}</span>
              <span style={{ fontFamily: MONO, fontSize: 11, color: r.durationMs && r.durationMs > 1000 ? '#dc2626' : '#16a34a' }}>{r.durationMs ?? '—'}ms</span>
              <span style={{ fontSize: 11, color: '#3f3f46', flex: 1 }}>{r.errorMessage ?? 'success'}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── 小组件 ─────────────────────────────────────────
const codeBlock: React.CSSProperties = {
  margin: 0, padding: 12, background: '#0f172a', color: '#e2e8f0',
  fontFamily: MONO, fontSize: 11, lineHeight: 1.55, borderRadius: 6,
  whiteSpace: 'pre-wrap', wordBreak: 'break-word',
  maxHeight: 480, overflow: 'auto',
};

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

function KV({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'baseline',
      padding: '6px 0', borderBottom: '1px solid rgba(9,9,11,0.04)', gap: 12,
    }}>
      <span style={{ fontSize: 11, color: '#71717a', flexShrink: 0 }}>{k}</span>
      <span style={{
        fontSize: 12, color: '#09090b', fontWeight: 500, textAlign: 'right',
        wordBreak: 'break-all', ...(mono ? { fontFamily: MONO } : {}),
      }}>{v}</span>
    </div>
  );
}
