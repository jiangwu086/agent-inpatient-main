import { useMemo, useState } from 'react';
import { Table, Space, Button, Select, Input, DatePicker, Drawer, Tag, message } from 'antd';
import { ExportOutlined, ReloadOutlined, SearchOutlined, FilterOutlined } from '@ant-design/icons';
import { auditLogsFull } from '@/mock';
import { Surface, StatusPill } from '@/components/ui';
import type { AuditLogEntryExtended, AuditActionCategory } from '@/types';

const { RangePicker } = DatePicker;

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const categoryLabel: Record<AuditActionCategory, string> = {
  review: '审方决策',
  agent_execution: '智能体执行',
  skill_invocation: 'Skill 调用',
  data_event: '数据事件',
  config_change: '配置变更',
  patient_view: '档案查看',
  cohort_run: '群组执行',
  dictionary: '字典',
  auth: '认证',
  export: '导出',
  admin: '管理',
};

const categoryTone: Record<AuditActionCategory, 'success' | 'info' | 'warning' | 'danger' | 'neutral' | 'accent'> = {
  review: 'accent',
  agent_execution: 'info',
  skill_invocation: 'warning',
  data_event: 'neutral',
  config_change: 'warning',
  patient_view: 'neutral',
  cohort_run: 'info',
  dictionary: 'neutral',
  auth: 'neutral',
  export: 'warning',
  admin: 'danger',
};

const fmtDateTime = (s: string) => {
  const d = new Date(s);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}:${ss}`;
};

type QuickRange = 'today' | '7d' | '30d' | 'all';

export default function AuditLog() {
  const [quickRange, setQuickRange] = useState<QuickRange>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [userFilter, setUserFilter] = useState<string>('');
  const [resourceFilter, setResourceFilter] = useState<string>('all');
  const [resultFilter, setResultFilter] = useState<'all' | 'success' | 'failure'>('all');
  const [keyword, setKeyword] = useState('');
  const [selected, setSelected] = useState<AuditLogEntryExtended | null>(null);

  const data = useMemo(() => {
    const now = new Date('2026-05-20T23:59:59+08:00').getTime();
    const cutoff = quickRange === 'today' ? now - 14 * 3600 * 1000
                 : quickRange === '7d' ? now - 7 * 86400 * 1000
                 : quickRange === '30d' ? now - 30 * 86400 * 1000
                 : 0;
    return auditLogsFull.filter((l) => {
      if (cutoff && new Date(l.occurredAt).getTime() < cutoff) return false;
      if (categoryFilter !== 'all' && l.category !== categoryFilter) return false;
      if (userFilter && !l.userName.includes(userFilter)) return false;
      if (resourceFilter !== 'all' && l.resourceType !== resourceFilter) return false;
      if (resultFilter !== 'all' && l.result !== resultFilter) return false;
      if (keyword) {
        const hay = `${l.action} ${l.resourceId ?? ''} ${l.patientName ?? ''} ${l.detail ?? ''} ${l.traceId ?? ''}`;
        if (!hay.toLowerCase().includes(keyword.toLowerCase())) return false;
      }
      return true;
    });
  }, [quickRange, categoryFilter, userFilter, resourceFilter, resultFilter, keyword]);

  const todayCount = useMemo(() => {
    const now = new Date('2026-05-20T23:59:59+08:00').getTime();
    const cutoff = now - 86400 * 1000;
    return auditLogsFull.filter((l) => new Date(l.occurredAt).getTime() >= cutoff).length;
  }, []);
  const failCount = useMemo(() => auditLogsFull.filter((l) => l.result === 'failure').length, []);
  const uniqUsers = useMemo(() => new Set(auditLogsFull.map((l) => l.userName)).size, []);
  const highRisk = useMemo(() => auditLogsFull.filter((l) => l.highRisk).length, []);

  const resourceTypes = useMemo(() => Array.from(new Set(auditLogsFull.map((l) => l.resourceType))), []);
  const users = useMemo(() => Array.from(new Set(auditLogsFull.map((l) => l.userName))), []);

  return (
    <div>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        marginBottom: 16, gap: 12, flexWrap: 'wrap',
      }}>
        <Space size={8} />
        <Space size={8}>
          <Button icon={<ExportOutlined />} onClick={() => message.success('导出 CSV（mock）')}>导出 CSV</Button>
          <Button icon={<ReloadOutlined />} onClick={() => message.success('已刷新')}>刷新</Button>
        </Space>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginBottom: 16 }}>
        <KpiCard label="今日操作" value={todayCount} sub="24h 滚动窗口" color="#2563eb" />
        <KpiCard label="失败" value={failCount} sub="result=failure" color="#dc2626" />
        <KpiCard label="活跃用户" value={uniqUsers} sub="唯一 userName" color="#0f172a" />
        <KpiCard label="高风险操作" value={highRisk} sub="审方/配置/导出 等" color="#d97706" />
      </div>

      <Surface padding={0}>
        {/* ─── Toolbar Row 1 ─── */}
        <div style={{ padding: '12px 16px', borderBottom: '1px solid rgba(15,23,42,0.06)', display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#a1a1aa', marginRight: 4 }}>
            <FilterOutlined style={{ marginRight: 4 }} />范围
          </span>
          <QuickRangeBtn label="今天" active={quickRange === 'today'} onClick={() => setQuickRange('today')} />
          <QuickRangeBtn label="最近 7 天" active={quickRange === '7d'} onClick={() => setQuickRange('7d')} />
          <QuickRangeBtn label="最近 30 天" active={quickRange === '30d'} onClick={() => setQuickRange('30d')} />
          <QuickRangeBtn label="全部" active={quickRange === 'all'} onClick={() => setQuickRange('all')} />
          <RangePicker
            size="small"
            showTime={{ format: 'HH:mm' }}
            placeholder={['自定义开始', '结束']}
            style={{ marginLeft: 8 }}
            onChange={() => setQuickRange('all')}
          />
          <span style={{ flex: 1 }} />
          <Input
            size="small"
            prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
            placeholder="搜索 action / resourceId / patient / trace"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            allowClear
            style={{ width: 280 }}
          />
        </div>

        {/* ─── Toolbar Row 2 ─── */}
        <div style={{ padding: '10px 16px', borderBottom: '1px solid rgba(15,23,42,0.06)', display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', background: '#fafafa' }}>
          <Select
            size="small" value={categoryFilter} onChange={setCategoryFilter}
            style={{ width: 150 }}
            options={[
              { value: 'all', label: '所有操作类型' },
              ...Object.keys(categoryLabel).map((k) => ({ value: k, label: categoryLabel[k as AuditActionCategory] })),
            ]}
          />
          <Select
            size="small" value={userFilter || 'all'}
            onChange={(v) => setUserFilter(v === 'all' ? '' : v)}
            style={{ width: 140 }}
            showSearch
            options={[
              { value: 'all', label: '所有用户' },
              ...users.map((u) => ({ value: u, label: u })),
            ]}
          />
          <Select
            size="small" value={resourceFilter} onChange={setResourceFilter}
            style={{ width: 180 }}
            showSearch
            options={[
              { value: 'all', label: '所有资源类型' },
              ...resourceTypes.map((r) => ({ value: r, label: r })),
            ]}
          />
          <Select
            size="small" value={resultFilter} onChange={(v) => setResultFilter(v as typeof resultFilter)}
            style={{ width: 110 }}
            options={[
              { value: 'all', label: '所有结果' },
              { value: 'success', label: '成功' },
              { value: 'failure', label: '失败' },
            ]}
          />
          <span style={{ fontSize: 11, color: '#71717a', marginLeft: 'auto', fontFamily: MONO }}>
            {data.length} / {auditLogsFull.length} 条
          </span>
        </div>

        <Table
          size="small"
          dataSource={data}
          rowKey="id"
          pagination={{ pageSize: 20, size: 'small', showSizeChanger: false }}
          onRow={(record) => ({
            onClick: () => setSelected(record),
            style: { cursor: 'pointer' },
          })}
          columns={[
            {
              title: '时间', dataIndex: 'occurredAt', width: 170, fixed: 'left',
              render: (v) => (
                <span style={{ fontFamily: MONO, fontSize: 12, color: '#475569' }}>{fmtDateTime(v)}</span>
              ),
            },
            {
              title: '用户', dataIndex: 'userName', width: 110,
              render: (v) => v === '[系统]' || v === '[定时]'
                ? <StatusPill tone="neutral">{v.replace(/[\[\]]/g, '')}</StatusPill>
                : <span style={{ fontSize: 12, fontWeight: 500 }}>{v}</span>,
            },
            {
              title: '操作', width: 280,
              render: (_, r: AuditLogEntryExtended) => (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                  <StatusPill tone={categoryTone[r.category]}>{categoryLabel[r.category]}</StatusPill>
                  <span style={{ fontSize: 12, color: '#0f172a', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {r.action}
                  </span>
                  {r.highRisk && <span title="高风险" style={{ color: '#d97706', fontSize: 11, fontWeight: 700 }}>!</span>}
                </div>
              ),
            },
            {
              title: '资源类型', dataIndex: 'resourceType', width: 150,
              render: (v) => (
                <code style={{ fontFamily: MONO, fontSize: 11, color: '#64748b' }}>{v}</code>
              ),
            },
            {
              title: '资源 ID', dataIndex: 'resourceId', width: 170,
              render: (v) => v
                ? <code style={{ fontFamily: MONO, fontSize: 11, color: '#2563eb' }}>{v}</code>
                : <span style={{ color: '#cbd5e1' }}>—</span>,
            },
            {
              title: '患者', dataIndex: 'patientName', width: 130,
              render: (v) => v
                ? <StatusPill tone="info">{v}</StatusPill>
                : <span style={{ color: '#cbd5e1' }}>—</span>,
            },
            {
              title: '结果', dataIndex: 'result', width: 76, align: 'center',
              render: (r) => <StatusPill tone={r === 'success' ? 'success' : 'danger'} dot>
                {r === 'success' ? '成功' : '失败'}
              </StatusPill>,
            },
            {
              title: '耗时', dataIndex: 'durationMs', width: 80, align: 'right',
              render: (v?: number) => v != null
                ? <span style={{ fontFamily: MONO, fontSize: 11, color: v > 5000 ? '#dc2626' : v > 1000 ? '#d97706' : '#71717a' }}>
                    {v >= 1000 ? `${(v / 1000).toFixed(1)}s` : `${v}ms`}
                  </span>
                : <span style={{ color: '#cbd5e1' }}>—</span>,
            },
            {
              title: '', width: 60, align: 'right',
              render: () => (
                <span style={{ color: '#2563eb', fontSize: 12 }}>详情 →</span>
              ),
            },
          ]}
          scroll={{ x: 1200 }}
        />
      </Surface>

      <AuditDetailDrawer
        entry={selected}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}

function QuickRangeBtn({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      style={{
        border: active ? '1px solid #2563eb' : '1px solid rgba(15,23,42,0.08)',
        background: active ? '#eff6ff' : '#ffffff',
        color: active ? '#1e40af' : '#3f3f46',
        padding: '3px 10px', borderRadius: 4, cursor: 'pointer',
        fontWeight: 500, fontSize: 12, fontFamily: 'inherit',
        transition: 'all 100ms',
      }}>{label}</button>
  );
}

function KpiCard({ label, value, sub, color }: { label: string; value: number | string; sub?: string; color?: string }) {
  return (
    <Surface padding={14}>
      <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 10 }}>{label}</div>
      <div style={{
        fontFamily: MONO,
        fontSize: 26, fontWeight: 600, lineHeight: 1, letterSpacing: '-0.02em',
        color: color ?? '#0f172a',
        fontVariantNumeric: 'tabular-nums',
      }}>{value}</div>
      {sub && <div style={{ marginTop: 8, fontSize: 11, color: '#a1a1aa' }}>{sub}</div>}
    </Surface>
  );
}

// ────────────────────────────────────────────────────────────
// Detail Drawer
// ────────────────────────────────────────────────────────────

function AuditDetailDrawer({ entry, onClose }: { entry: AuditLogEntryExtended | null; onClose: () => void }) {
  const context = useMemo(() => {
    if (!entry?.sessionId || entry.sessionId === '[内部]') return [];
    return auditLogsFull
      .filter((l) => l.sessionId === entry.sessionId && l.id !== entry.id)
      .slice(0, 8)
      .sort((a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime());
  }, [entry]);

  return (
    <Drawer
      open={!!entry}
      onClose={onClose}
      width={720}
      title={null}
      closable={false}
      bodyStyle={{ padding: 0, background: '#f8fafc' }}
      headerStyle={{ display: 'none' }}
    >
      {entry && (
        <>
          {/* ─── Banner ─── */}
          <div style={{
            padding: '14px 20px',
            background: '#ffffff',
            borderBottom: '1px solid rgba(15,23,42,0.06)',
            display: 'flex', alignItems: 'flex-start', gap: 12,
          }}>
            <div style={{
              width: 32, height: 32, borderRadius: 8, flexShrink: 0,
              background: entry.result === 'success' ? '#dcfce7' : '#fee2e2',
              color: entry.result === 'success' ? '#15803d' : '#991b1b',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 14, fontWeight: 700,
            }}>
              {entry.result === 'success' ? '✓' : '✕'}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
                <h3 style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#09090b' }}>{entry.action}</h3>
                <StatusPill tone={categoryTone[entry.category]}>{categoryLabel[entry.category]}</StatusPill>
                {entry.highRisk && <StatusPill tone="warning" dot>高风险</StatusPill>}
                <StatusPill tone={entry.result === 'success' ? 'success' : 'danger'} dot>
                  {entry.result === 'success' ? '成功' : '失败'}
                </StatusPill>
              </div>
              <div style={{ fontSize: 11, color: '#71717a', fontFamily: MONO, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <span>id #{entry.id}</span>
                <span style={{ color: '#d4d4d8' }}>·</span>
                <span>{fmtDateTime(entry.occurredAt)}</span>
                {entry.durationMs != null && (
                  <>
                    <span style={{ color: '#d4d4d8' }}>·</span>
                    <span>{entry.durationMs >= 1000 ? `${(entry.durationMs / 1000).toFixed(2)}s` : `${entry.durationMs}ms`}</span>
                  </>
                )}
              </div>
            </div>
            <Button size="small" onClick={onClose}>关闭</Button>
          </div>

          {/* ─── Body ─── */}
          <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>

            {/* Meta Grid */}
            <Surface padding={0}>
              <SectionHead title="META" />
              <div style={{ padding: '8px 16px 14px' }}>
                <KvRow k="操作人" v={entry.userName} />
                <KvRow k="资源类型" v={<code style={{ fontFamily: MONO, fontSize: 11, color: '#64748b' }}>{entry.resourceType}</code>} />
                <KvRow k="资源 ID" v={entry.resourceId
                  ? <code style={{ fontFamily: MONO, fontSize: 11, color: '#2563eb' }}>{entry.resourceId}</code>
                  : <span style={{ color: '#cbd5e1' }}>—</span>} />
                {entry.patientName && <KvRow k="患者" v={<StatusPill tone="info">{entry.patientName}</StatusPill>} />}
                <KvRow k="IP" v={entry.ip ? <code style={{ fontFamily: MONO, fontSize: 11, color: '#0f172a' }}>{entry.ip}</code> : '—'} />
                <KvRow k="User-Agent" v={<span style={{ fontFamily: MONO, fontSize: 11, color: '#475569' }}>{entry.userAgent ?? '—'}</span>} />
                <KvRow k="Session" v={entry.sessionId ? <code style={{ fontFamily: MONO, fontSize: 11, color: '#475569' }}>{entry.sessionId}</code> : '—'} />
                <KvRow k="Trace" v={entry.traceId ? <code style={{ fontFamily: MONO, fontSize: 11, color: '#475569' }}>{entry.traceId}</code> : '—'} last />
              </div>
            </Surface>

            {entry.detail && (
              <Surface padding={0}>
                <SectionHead title="备注" />
                <div style={{ padding: '8px 16px 14px', fontSize: 12, color: '#334155', lineHeight: 1.7 }}>
                  {entry.detail}
                </div>
              </Surface>
            )}

            {entry.errorCode && (
              <Surface padding={0} style={{ borderColor: 'rgba(220,38,38,0.24)' }}>
                <SectionHead title="错误" accent="#dc2626" />
                <div style={{ padding: '8px 16px 14px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <Tag color="error" style={{ margin: 0, fontFamily: MONO }}>{entry.errorCode}</Tag>
                  </div>
                  <pre style={{
                    margin: 0, padding: 12, background: '#0f172a', color: '#fca5a5',
                    fontFamily: MONO, fontSize: 11, lineHeight: 1.6,
                    borderRadius: 4, overflow: 'auto',
                  }}>{entry.errorMessage}</pre>
                </div>
              </Surface>
            )}

            {entry.diff && entry.diff.length > 0 && (
              <Surface padding={0}>
                <SectionHead title={`Diff · ${entry.diff.length} 处变更`} accent="#d97706" />
                <div style={{ padding: '4px 16px 14px' }}>
                  {entry.diff.map((d, i) => (
                    <div key={i} style={{ marginTop: 10, fontFamily: MONO, fontSize: 11 }}>
                      <div style={{ fontWeight: 600, color: '#0f172a', marginBottom: 4 }}>{d.field}</div>
                      <div style={{
                        background: '#fef2f2', color: '#7f1d1d',
                        padding: '4px 8px', borderLeft: '2px solid #dc2626', marginBottom: 2,
                        whiteSpace: 'pre-wrap', wordBreak: 'break-all',
                      }}>- {d.before || <span style={{ opacity: 0.5 }}>(空)</span>}</div>
                      <div style={{
                        background: '#f0fdf4', color: '#14532d',
                        padding: '4px 8px', borderLeft: '2px solid #16a34a',
                        whiteSpace: 'pre-wrap', wordBreak: 'break-all',
                      }}>+ {d.after || <span style={{ opacity: 0.5 }}>(空)</span>}</div>
                    </div>
                  ))}
                </div>
              </Surface>
            )}

            {entry.requestBody && (
              <Surface padding={0}>
                <SectionHead title="REQUEST BODY" />
                <JsonBlock json={entry.requestBody} />
              </Surface>
            )}

            {entry.responseBody && (
              <Surface padding={0}>
                <SectionHead title="RESPONSE BODY" />
                <JsonBlock json={entry.responseBody} />
              </Surface>
            )}

            {context.length > 0 && (
              <Surface padding={0}>
                <SectionHead title={`同会话上下文 · ${context.length} 条`} />
                <div style={{ padding: '4px 0 8px' }}>
                  {context.map((c) => (
                    <div key={c.id}
                      style={{
                        padding: '8px 16px',
                        borderTop: '1px solid rgba(15,23,42,0.04)',
                        display: 'flex', alignItems: 'center', gap: 10,
                      }}>
                      <code style={{ fontFamily: MONO, fontSize: 11, color: '#71717a', width: 140, flexShrink: 0 }}>
                        {fmtDateTime(c.occurredAt).slice(5)}
                      </code>
                      <StatusPill tone={categoryTone[c.category]}>{categoryLabel[c.category]}</StatusPill>
                      <span style={{ fontSize: 12, color: '#334155', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {c.action}
                      </span>
                      {c.result === 'failure' && <StatusPill tone="danger" dot>失败</StatusPill>}
                    </div>
                  ))}
                </div>
              </Surface>
            )}
          </div>
        </>
      )}
    </Drawer>
  );
}

function SectionHead({ title, accent }: { title: string; accent?: string }) {
  return (
    <div style={{
      padding: '10px 16px 6px', display: 'flex', alignItems: 'center', gap: 8,
      fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase',
      color: accent ?? '#2563eb',
    }}>
      <span style={{ width: 3, height: 11, background: accent ?? '#2563eb', borderRadius: 2 }} />
      {title}
    </div>
  );
}

function KvRow({ k, v, last }: { k: string; v: React.ReactNode; last?: boolean }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'baseline', gap: 12,
      padding: '6px 0',
      borderBottom: last ? 'none' : '1px solid rgba(15,23,42,0.04)',
    }}>
      <span style={{ width: 80, fontSize: 11, color: '#71717a' }}>{k}</span>
      <span style={{ flex: 1, fontSize: 12, color: '#09090b', wordBreak: 'break-all' }}>{v}</span>
    </div>
  );
}

function JsonBlock({ json }: { json: string }) {
  return (
    <pre style={{
      margin: 0,
      padding: 12,
      background: '#0f172a',
      color: '#e2e8f0',
      fontFamily: MONO,
      fontSize: 11,
      lineHeight: 1.6,
      borderRadius: '0 0 4px 4px',
      overflow: 'auto',
      maxHeight: 320,
      whiteSpace: 'pre',
    }}>{json}</pre>
  );
}
