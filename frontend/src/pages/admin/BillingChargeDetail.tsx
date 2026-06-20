// Billing 详情 (/admin/billing-charges/:id) · 全屏 banner + 4 Tab
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Space, Tabs, message, Popconfirm } from 'antd';
import {
  ArrowLeftOutlined, ReloadOutlined, UserSwitchOutlined,
  CloseOutlined, DownloadOutlined, DollarCircleOutlined, LinkOutlined,
  ArrowRightOutlined,
} from '@ant-design/icons';
import { useHideChromeOnMount } from '@/stores/ui';
import { Surface, StatusPill } from '@/components/ui';
import { EmptyState } from '@/components/EmptyState';
import { SignoffTimeline, HisStatusBadge } from '@/components/clinical/his';
import { billingChargeApi, hisPushApi } from '@/api/his';
import type { BillingCharge, ConnectorPushLog } from '@/types';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const HIS_STATUS_LABEL: Record<BillingCharge['hisPushStatus'], string> = {
  pending: '待发送',
  sent:    '已发送',
  acked:   '已确认',
  failed:  '失败',
  dead:    '死信',
};

const fmtDateTime = (s?: string) => s ? new Date(s).toLocaleString('zh-CN', {
  month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
}) : '—';

export default function BillingChargeDetail() {
  useHideChromeOnMount();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [reloadKey, setReloadKey] = useState(0);
  const [b, setB] = useState<BillingCharge | null>(null);
  const [loading, setLoading] = useState(true);
  const [relatedPushes, setRelatedPushes] = useState<ConnectorPushLog[]>([]);

  useEffect(() => {
    if (!id) return;
    let alive = true;
    setLoading(true);
    billingChargeApi.detail(id).then((r) => {
      if (!alive) return;
      setB(r);
      setLoading(false);
    }).catch(() => { if (alive) { setB(null); setLoading(false); } });
    hisPushApi.list({ pageSize: 500 }).then((page) => {
      if (!alive || !b) return;
      const all = page.items ?? [];
      setRelatedPushes(all.filter((p) => p.resourceId === b.id || p.resourceId === b.progressNoteDocId));
    }).catch(() => { /* ignore */ });
    return () => { alive = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, reloadKey]);

  if (!b) {
    return (
      <div style={{ margin: -24, height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#ffffff' }}>
        <EmptyState
          icon="inbox"
          title={loading ? '加载中…' : '账单不存在'}
          action={{ label: '返回列表', onClick: () => navigate('/admin/billing-charges'), type: 'default' }}
        />
      </div>
    );
  }

  const statusPill = b.hisPushStatus === 'acked' ? <StatusPill tone="success" dot>已收</StatusPill>
                   : b.hisPushStatus === 'sent' ? <StatusPill tone="info" dot>已推送</StatusPill>
                   : b.hisPushStatus === 'pending' ? <StatusPill tone="neutral" dot>排队中</StatusPill>
                   : b.hisPushStatus === 'failed' ? <StatusPill tone="warning" dot>失败 · 待重试</StatusPill>
                   : <StatusPill tone="danger" dot>死信 · 待人工</StatusPill>;

  return (
    <div style={{ margin: -24, height: '100vh', display: 'flex', flexDirection: 'column', background: '#ffffff' }}>
      {/* Banner */}
      <div style={{
        flexShrink: 0, padding: '10px 20px 12px',
        background: '#ffffff', boxShadow: '0 1px 0 rgba(15,23,42,0.04)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <Space size={12} style={{ minWidth: 0 }}>
            <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/admin/billing-charges')} />
            <div style={{
              width: 36, height: 36, borderRadius: 8, flexShrink: 0,
              background: '#f0fdf4', color: '#16a34a',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18,
            }}>
              <DollarCircleOutlined />
            </div>
            <div style={{ lineHeight: 1.3, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em', fontFamily: MONO }}>
                  {b.id}
                </h2>
                {statusPill}
                {b.cappedReached && <StatusPill tone="warning">触顶</StatusPill>}
                <StatusPill tone="info">¥{b.amountYuan} / 床日</StatusPill>
              </div>
              <div style={{ display: 'flex', gap: 10, fontSize: 11, color: '#71717a', marginTop: 2, flexWrap: 'wrap' }}>
                <span><strong style={{ color: '#0f172a' }}>{b.patientName}</strong> · 床 {b.bedNo}</span>
                <span style={{ color: '#d4d4d8' }}>·</span>
                <span style={{ fontFamily: MONO }}>{b.patientMrn}</span>
                <span style={{ color: '#d4d4d8' }}>·</span>
                <span>{b.deptName}</span>
                <span style={{ color: '#d4d4d8' }}>·</span>
                <span>主治 {b.attendingPhysician}</span>
                <span style={{ color: '#d4d4d8' }}>·</span>
                <span style={{ fontFamily: MONO }}>入院 {b.admittedDate}</span>
                <span style={{ color: '#d4d4d8' }}>·</span>
                <span style={{ fontFamily: MONO }}>{b.encounterId}</span>
              </div>
            </div>
          </Space>
          <Space size={6}>
            <Button size="small" icon={<DownloadOutlined />}
              onClick={async () => {
                try {
                  const blob = await billingChargeApi.evidenceBundle(b.id);
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `evidence-${b.id}.zip`;
                  a.click();
                  URL.revokeObjectURL(url);
                  message.success('证据包已开始下载');
                } catch { /* client 已 toast */ }
              }}>
              导出证据包
            </Button>
            {(b.hisPushStatus === 'failed' || b.hisPushStatus === 'dead') && (
              <Button size="small" type="primary" danger icon={<ReloadOutlined />}
                onClick={async () => {
                  try { await billingChargeApi.retry(b.id); message.success('已加入重试队列'); setReloadKey((k) => k + 1); }
                  catch { /* ignore */ }
                }}>
                重试回写
              </Button>
            )}
            <Button size="small" icon={<UserSwitchOutlined />}
              onClick={async () => {
                try { await billingChargeApi.manualResolve(b.id); message.info('已标记为人工处理'); setReloadKey((k) => k + 1); }
                catch { /* ignore */ }
              }}>
              标记人工
            </Button>
            <Popconfirm
              title="确认取消该加收？" description="将不再向 HIS 推送收费请求"
              onConfirm={async () => {
                try {
                  await billingChargeApi.cancel(b.id);
                  message.success('已取消加收');
                  navigate('/admin/billing-charges');
                } catch (e: any) {
                  message.error(e?.message || '取消失败');
                }
              }}
              okText="取消加收" cancelText="返回" okButtonProps={{ danger: true }}
            >
              <Button size="small" icon={<CloseOutlined />}>取消加收</Button>
            </Popconfirm>
          </Space>
        </div>
      </div>

      <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', background: '#f8fafc' }}>
        <Tabs
          defaultActiveKey="overview"
          className="scrollable-tabs"
          tabBarStyle={{ margin: 0, padding: '0 20px', background: '#ffffff', borderBottom: '1px solid rgba(15,23,42,0.04)' }}
          items={[
            { key: 'overview', label: '概览',         children: <OverviewTab b={b} /> },
            { key: 'signoff',  label: '三方签字证据链', children: <SignoffTab b={b} /> },
            { key: 'pushlog',  label: 'HIS 回写日志',   children: <PushLogTab pushes={relatedPushes} navigate={navigate} /> },
            { key: 'related',  label: '关联资源',       children: <RelatedTab b={b} navigate={navigate} /> },
          ]}
          style={{ flex: 1, display: 'flex', flexDirection: 'column' }}
        />
      </div>
    </div>
  );
}

// ─── Tab 1: 概览 ─────────────────────────────────────────
function OverviewTab({ b }: { b: BillingCharge }) {
  return (
    <div style={{ padding: 16, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
        <Kpi label="应收金额" value={`¥${b.amountYuan}`} color="#2563eb" sub="本次收费" />
        <Kpi label="本月累计" value={`¥${b.monthlyAccumYuan}`}
          color={b.cappedReached ? '#d97706' : '#0f172a'}
          sub={b.cappedReached ? '已触顶 · 不再加收' : '未触顶'} />
        <Kpi label="证据归档" value={b.hisPushStatus === 'acked' ? '已归档' : '待归档'}
          color={b.hisPushStatus === 'acked' ? '#16a34a' : '#94a3b8'}
          sub="医保抽查证据包 sha256" />
        <Kpi label="HIS 回写" value={HIS_STATUS_LABEL[b.hisPushStatus]}
          color={b.hisPushStatus === 'acked' ? '#16a34a' : b.hisPushStatus === 'failed' || b.hisPushStatus === 'dead' ? '#dc2626' : '#2563eb'}
          sub={b.hisOrderNo ?? '待写入'} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
        <div>
          <SectionHeader title="关键 KV" />
          <KV k="收费编码" v={b.id} mono />
          <KV k="医嘱单 ID" v={`#${b.prescriptionId}`} mono />
          <KV k="患者" v={`${b.patientName} · ${b.patientMrn}`} />
          <KV k="床位 / 科室" v={`${b.bedNo} · ${b.deptName}`} />
          <KV k="主治医师" v={b.attendingPhysician ?? '—'} />
          <KV k="入院日 / 收费日" v={`${b.admittedDate} → ${b.chargeDate}`} mono />
          <KV k="封顶规则" v="单患者 7 天封顶 · 每床日 ¥15" />
          <KV k="当月累计" v={`¥${b.monthlyAccumYuan} (${b.monthlyAccumYuan / 15} / 7 天)`} mono />
        </div>

        <div>
          <SectionHeader title="HIS 回写状态" />
          <KV k="HIS 单号" v={b.hisOrderNo ?? '—'} mono />
          <KV k="加收状态" v={HIS_STATUS_LABEL[b.hisPushStatus]} />
          <KV k="推送时间" v={fmtDateTime(b.hisPushedAt)} mono />
          <KV k="HIS ACK 时间" v={fmtDateTime(b.hisAckedAt)} mono />
          <KV k="重试次数" v={String(b.retryCount)} mono />
          <KV k="下次重试" v={fmtDateTime(b.nextRetryAt)} mono />
          <KV k="病程 doc_id" v={b.progressNoteDocId ?? '—'} mono />
          <KV k="错误信息" v={b.errorMessage ?? '—'} />
        </div>
      </div>

      <div style={{
        display: 'flex', alignItems: 'center', gap: 12,
        padding: '12px 16px', background: '#fafaf9',
        borderRadius: 6, fontSize: 12, color: '#3f3f46',
        flexWrap: 'wrap',
      }}>
        <TimeNode label="创建" ts={b.createdAt} />
        <ArrowRightOutlined style={{ color: '#cbd5e1', fontSize: 10 }} />
        <TimeNode label="三方签字齐" ts={b.signoffCompleteAt} />
        <ArrowRightOutlined style={{ color: '#cbd5e1', fontSize: 10 }} />
        <TimeNode label="HIS 回写完成" ts={b.writebackDoneAt} />
      </div>
    </div>
  );
}

// ─── Tab 2: 三方签字证据链 ─────────────────────────────
function SignoffTab({ b }: { b: BillingCharge }) {
  return (
    <div style={{ padding: 16, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
      {b.signoff && <SignoffTimeline signoff={b.signoff} evidenceLink={`GET /prescriptions/${b.prescriptionId}/_evidence-bundle`} />}

      <div>
        <SectionHeader title="阶段详细数据" subtitle="每阶段展开 · AI finding JSON / SSO 票据 / 医生回复" />
        <StageDetail title="AI Finding（JSON）"
          payload={JSON.stringify({
            findings: [
              { level: 'high', title: '剂量过高', detail: 'eGFR 28 ml/min · 建议 q24h', evidenceSource: '《抗微生物指南》2024', page: 142 },
              { level: 'medium', title: '血药浓度监测', detail: '第 3 剂前测谷浓度' },
            ],
            recommendation: '1g q24h iv',
            modelVersion: 'antimicrobial-review-v3.2',
            timestamp: b.signoff?.aiFlagged?.occurredAt,
          }, null, 2)}
        />
        <StageDetail title="药师备注 + SSO 票据"
          payload={JSON.stringify({
            decision: 'amend',
            note: '建议医生改为 1g q24h iv · 已与开方医生电话沟通',
            pharmacistId: 'pharm-128',
            ssoTicketHash: b.signoff?.pharmacistDecided?.signatureHash?.slice(0, 32),
            timestamp: b.signoff?.pharmacistDecided?.occurredAt,
          }, null, 2)}
        />
        <StageDetail title="医生回复 + SSO 票据"
          payload={JSON.stringify({
            response: 'accept',
            replyNote: '同意药师建议 · 已下新医嘱',
            physicianId: 'phys-345',
            ssoTicketHash: b.signoff?.physicianReplied?.signatureHash?.slice(0, 32),
            timestamp: b.signoff?.physicianReplied?.occurredAt,
          }, null, 2)}
        />
      </div>
    </div>
  );
}

function StageDetail({ title, payload }: { title: string; payload: string }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ fontSize: 11, fontWeight: 600, color: '#71717a', marginBottom: 4, letterSpacing: '0.04em' }}>{title}</div>
      <pre style={{
        margin: 0, padding: 10, background: '#0f172a', color: '#e2e8f0',
        fontFamily: MONO, fontSize: 11, lineHeight: 1.5, borderRadius: 6,
        whiteSpace: 'pre-wrap', wordBreak: 'break-word', maxHeight: 220, overflow: 'auto',
      }}>{payload}</pre>
    </div>
  );
}

// ─── Tab 3: HIS 回写日志 ─────────────────────────────────
function PushLogTab({ pushes, navigate }: { pushes: ConnectorPushLog[]; navigate: ReturnType<typeof useNavigate> }) {
  return (
    <div style={{ padding: 16, overflowY: 'auto' }}>
      <div style={{ border: '1px solid rgba(15,23,42,0.06)', borderRadius: 6, overflow: 'hidden' }}>
        <div style={{ padding: '10px 14px', borderBottom: '1px solid rgba(9,9,11,0.04)' }}>
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>
            关联 connector_push_log · {pushes.length} 条
          </div>
        </div>
        {pushes.length === 0 && (
          <div style={{ padding: 40, textAlign: 'center', color: '#a1a1aa', fontSize: 12 }}>暂无回写日志</div>
        )}
        {pushes.map((p) => (
          <div key={p.id} style={{
            display: 'grid', gridTemplateColumns: '140px 100px 1fr 96px 90px',
            padding: '10px 14px', gap: 12, alignItems: 'center',
            borderBottom: '1px solid rgba(9,9,11,0.04)', fontSize: 12,
          }}>
            <span style={{ fontFamily: MONO, fontSize: 11, color: '#64748b' }}>{fmtDateTime(p.ts)}</span>
            <span style={{ fontFamily: MONO, fontSize: 11, color: '#2563eb', cursor: 'pointer' }}
              onClick={() => navigate(`/admin/his-integration/${p.id}`)}>{p.id}</span>
            <div>
              <code style={{ fontFamily: MONO, fontSize: 11, color: '#0f172a' }}>{p.method} {p.targetEndpoint}</code>
              {p.errorMessage && (
                <div style={{ fontSize: 11, color: '#dc2626', marginTop: 2, fontFamily: MONO }}>{p.errorMessage}</div>
              )}
            </div>
            <span style={{ fontFamily: MONO, fontSize: 11, color: '#71717a', textAlign: 'right' }}>{p.durationMs ?? '—'} ms</span>
            <Space size={6} style={{ justifySelf: 'end' }}>
              <HisStatusBadge status={p.status} />
              {(p.status === 'failed' || p.status === 'dead') && (
                <Button size="small" type="link" onClick={async () => {
                  try { await hisPushApi.retry(p.id); message.success(`已重试 · ${p.id}`); }
                  catch { /* ignore */ }
                }}>重试</Button>
              )}
            </Space>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Tab 4: 关联资源 ─────────────────────────────────
function RelatedTab({ b, navigate }: { b: BillingCharge; navigate: ReturnType<typeof useNavigate> }) {
  const items: Array<{ label: string; value: string; mono?: boolean; onClick?: () => void }> = [
    { label: '医嘱审查 ID', value: `#${b.prescriptionId}`, mono: true,
      onClick: () => navigate(`/prescription-review/${b.prescriptionId}`) },
    { label: '病程回写 doc_id', value: b.progressNoteDocId ?? '—', mono: true },
    { label: '就诊 (Encounter)', value: b.encounterId ?? '—', mono: true },
    { label: '患者 MRN', value: b.patientMrn, mono: true,
      onClick: () => navigate('/patients') },
    { label: '主治医师', value: b.attendingPhysician ?? '—' },
    { label: '科室', value: b.deptName },
  ];
  return (
    <div style={{ padding: 16, overflowY: 'auto' }}>
      <div style={{ border: '1px solid rgba(15,23,42,0.06)', borderRadius: 6, overflow: 'hidden' }}>
        {items.map((it, i) => (
          <div key={i} style={{
            display: 'grid', gridTemplateColumns: '180px 1fr 60px',
            padding: '14px 16px', gap: 16, alignItems: 'center',
            borderBottom: i < items.length - 1 ? '1px solid rgba(9,9,11,0.04)' : 'none',
          }}>
            <span style={{ fontSize: 11, color: '#71717a', letterSpacing: '0.04em', textTransform: 'uppercase', fontWeight: 600 }}>{it.label}</span>
            <span style={{ fontSize: 13, color: '#09090b', fontWeight: 500, fontFamily: it.mono ? MONO : undefined }}>
              {it.value}
            </span>
            {it.onClick && it.value !== '—' && (
              <Button size="small" type="link" icon={<LinkOutlined />} onClick={it.onClick} style={{ justifySelf: 'end' }}>
                跳转
              </Button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── 小组件 ───────────────────────────────────────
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
      <div style={{ fontFamily: MONO, fontSize: 22, fontWeight: 600, color, lineHeight: 1, letterSpacing: '-0.02em' }}>{value}</div>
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
        wordBreak: 'break-all', ...(mono ? { fontFamily: MONO } : {}),
      }}>{v}</span>
    </div>
  );
}

function TimeNode({ label, ts }: { label: string; ts?: string }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      <span>{label}</span>
      <code style={{
        fontFamily: MONO, fontSize: 11,
        color: ts ? '#0f172a' : '#a1a1aa', fontWeight: ts ? 600 : 400,
      }}>{ts ? fmtDateTime(ts) : '—'}</code>
    </span>
  );
}
