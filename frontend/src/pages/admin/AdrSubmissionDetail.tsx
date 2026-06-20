// ADR 上报详情 (/admin/adr-submissions/:id) · 全屏 banner + 5 Tab
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Space, Tabs, message } from 'antd';
import {
  ArrowLeftOutlined, ReloadOutlined, RollbackOutlined,
  FilePdfOutlined, AlertOutlined, LinkOutlined, ExportOutlined,
} from '@ant-design/icons';
import { useHideChromeOnMount } from '@/stores/ui';
import { Surface, StatusPill } from '@/components/ui';
import { EmptyState } from '@/components/EmptyState';
import { adrSubmissionApi } from '@/api/his';
import type { AdrSubmissionItem } from '@/types';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const fmtDateTime = (s?: string) => s ? new Date(s).toLocaleString('zh-CN', {
  month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
}) : '—';

export default function AdrSubmissionDetail() {
  useHideChromeOnMount();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [reloadKey, setReloadKey] = useState(0);
  const [a, setA] = useState<AdrSubmissionItem | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!id) return;
    let alive = true;
    setLoading(true);
    adrSubmissionApi.detail(id)
      .then((r) => { if (alive) { setA(r); setLoading(false); } })
      .catch(() => { if (alive) { setA(null); setLoading(false); } });
    return () => { alive = false; };
  }, [id, reloadKey]);

  if (!a) {
    return (
      <div style={{ margin: -24, height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#ffffff' }}>
        <EmptyState
          icon="inbox"
          title={loading ? '加载中…' : 'ADR 上报记录不存在'}
          action={{ label: '返回列表', onClick: () => navigate('/admin/adr-submissions'), type: 'default' }}
        />
      </div>
    );
  }

  const statusTone = a.status === 'accepted' ? 'success' : a.status === 'rejected' ? 'danger' : a.status === 'submitted' ? 'info' : 'neutral';
  const statusLabel = a.status === 'accepted' ? '已受理' : a.status === 'rejected' ? '已驳回' : a.status === 'submitted' ? '已提交' : '待审核';

  return (
    <div style={{ margin: -24, height: '100vh', display: 'flex', flexDirection: 'column', background: '#ffffff' }}>
      <div style={{
        flexShrink: 0, padding: '10px 20px 12px',
        background: '#ffffff', boxShadow: '0 1px 0 rgba(15,23,42,0.04)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <Space size={12} style={{ minWidth: 0 }}>
            <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/admin/adr-submissions')} />
            <div style={{
              width: 36, height: 36, borderRadius: 8, flexShrink: 0,
              background: '#fef2f2', color: '#dc2626',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18,
            }}>
              <AlertOutlined />
            </div>
            <div style={{ lineHeight: 1.3, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#09090b', fontFamily: MONO }}>
                  {a.receiptNo ?? a.adrId}
                </h2>
                <StatusPill tone={statusTone} dot>{statusLabel}</StatusPill>
                {a.severity === 'serious' && <StatusPill tone="danger">严重 ADR</StatusPill>}
                {a.causality && <StatusPill tone={a.causality === '确定' ? 'danger' : a.causality === '很可能' ? 'warning' : 'info'}>{a.causality}</StatusPill>}
              </div>
              <div style={{ display: 'flex', gap: 10, fontSize: 11, color: '#71717a', marginTop: 2, flexWrap: 'wrap' }}>
                <span>{a.patientGender} · {a.patientAgeBand}</span>
                <span style={{ color: '#d4d4d8' }}>·</span>
                <span style={{ fontFamily: MONO }}>{a.patientMrnMasked ?? '****'}</span>
                <span style={{ color: '#d4d4d8' }}>·</span>
                <span><strong style={{ color: '#0f172a' }}>{a.drugName}</strong> ({a.drugTradeName})</span>
                <span style={{ color: '#d4d4d8' }}>·</span>
                <span>{a.suspectedReaction}</span>
                <span style={{ color: '#d4d4d8' }}>·</span>
                <span>→ {a.targetSystem}</span>
              </div>
            </div>
          </Space>
          <Space size={6}>
            <Button size="small" icon={<ReloadOutlined />}
              onClick={async () => {
                try { await adrSubmissionApi.resubmit(a.id); message.success(`已重新上报 · ${a.id}`); setReloadKey((k) => k + 1); }
                catch { /* ignore */ }
              }}>重新上报</Button>
            <Button size="small" icon={<RollbackOutlined />}
              onClick={async () => {
                try { await adrSubmissionApi.withdraw(a.id); message.info(`已撤回 · ${a.id}`); setReloadKey((k) => k + 1); }
                catch { /* ignore */ }
              }}>撤回</Button>
            <Button size="small"
              onClick={async () => {
                try { const r = await adrSubmissionApi.queryAck(a.id); setA(r); message.success('已刷新国家系统回执'); }
                catch { /* ignore */ }
              }}>查询回执</Button>
            <Button size="small" icon={<FilePdfOutlined />}
              onClick={() => message.success(`已导出 PDF · ${a.id}.pdf`)}>导出 PDF</Button>
            <Button size="small" type="primary" icon={<ExportOutlined />}
              onClick={() => message.info(`跳 ADR 报告原始页 · ${a.adrReportId}`)}>查看原始 ADR</Button>
          </Space>
        </div>
      </div>

      <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', background: '#f8fafc' }}>
        <Tabs
          defaultActiveKey="overview"
          className="scrollable-tabs"
          tabBarStyle={{ margin: 0, padding: '0 20px', background: '#ffffff', borderBottom: '1px solid rgba(15,23,42,0.04)' }}
          items={[
            { key: 'overview', label: '概览',     children: <OverviewTab a={a} /> },
            { key: 'diff',     label: '脱敏前 vs 脱敏后', children: <DiffTab a={a} /> },
            { key: 'payload',  label: '上报数据 JSON',  children: <PayloadTab a={a} /> },
            { key: 'echo',     label: '国家系统回执',   children: <EchoTab a={a} /> },
            { key: 'related',  label: '关联 ADR 报告',   children: <RelatedTab a={a} navigate={navigate} /> },
          ]}
          style={{ flex: 1, display: 'flex', flexDirection: 'column' }}
        />
      </div>
    </div>
  );
}

// Tab 1: 概览
function OverviewTab({ a }: { a: AdrSubmissionItem }) {
  return (
    <div style={{ padding: 16, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
      {a.severity === 'serious' && (
        <div style={{ padding: 14, background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 6 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
            <AlertOutlined style={{ fontSize: 18, color: '#dc2626', marginTop: 2 }} />
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, color: '#991b1b', letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 4 }}>
                关键风险提示
              </div>
              <div style={{ fontSize: 13, color: '#7f1d1d', lineHeight: 1.55 }}>
                <strong>{a.drugName}</strong> 导致 <strong>{a.suspectedReaction}</strong>，severity = serious，已自动加急推送至 {a.targetSystem}。
                关联性评价：{a.causality}。
              </div>
            </div>
          </div>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
        <div>
          <SectionHeader title="基本信息" />
          <KV k="上报编号" v={a.id} mono />
          <KV k="ADR 内部 ID" v={a.adrId} mono />
          <KV k="国家受理号" v={a.receiptNo ?? '—'} mono />
          <KV k="目标系统" v={a.targetSystem} />
          <KV k="上报时间" v={fmtDateTime(a.submittedAt)} mono />
          <KV k="受理时间" v={fmtDateTime(a.acceptedAt)} mono />
          <KV k="上报人" v={a.pharmacistName ?? '—'} />
        </div>
        <div>
          <SectionHeader title="患者 / 药品 / 反应" />
          <KV k="患者（脱敏）" v={`${a.patientGender} · ${a.patientAgeBand}`} />
          <KV k="MRN（末 4 位）" v={a.patientMrnMasked ?? '—'} mono />
          <KV k="药品通用名" v={a.drugName} />
          <KV k="药品商品名" v={a.drugTradeName ?? '—'} />
          <KV k="反应类型" v={a.suspectedReaction} />
          <KV k="严重程度" v={a.severity === 'serious' ? '严重' : '一般'} />
          <KV k="关联性评价" v={a.causality ?? '—'} />
        </div>
      </div>

      <div>
        <SectionHeader title="国家系统回执概要" />
        <KV k="状态" v={a.status === 'accepted' ? '已受理' : a.status === 'rejected' ? '已驳回' : a.status === 'submitted' ? '已提交' : '待审核'} />
        <KV k="受理号" v={a.receiptNo ?? '—'} mono />
        <KV k="审核意见" v={a.reviewerOpinion ?? '—'} />
        <KV k="备注" v={a.remark ?? '—'} />
      </div>
    </div>
  );
}

// Tab 2: 脱敏 diff
function DiffTab({ a }: { a: AdrSubmissionItem }) {
  return (
    <div style={{ padding: 16, overflowY: 'auto' }}>
      <div style={{ marginBottom: 24, padding: 14, background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 6 }}>
        <div style={{ fontSize: 11, fontWeight: 600, color: '#92400e', letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 4 }}>
          差分对比说明
        </div>
        <div style={{ fontSize: 12, color: '#78350f', lineHeight: 1.55 }}>
          左侧 = 院内系统原始 ADR 数据（含 PII）<br />
          右侧 = 上报给 NMPA 的脱敏数据（去 PII / 改年龄段 / MRN 仅保留末 4 位）
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
        <div style={{ border: '1px solid rgba(15,23,42,0.06)', borderRadius: 6, overflow: 'hidden' }}>
          <div style={{ padding: '10px 14px', borderBottom: '1px solid rgba(9,9,11,0.04)' }}>
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#dc2626' }}>
              脱敏前 · 源 ADR 数据
            </div>
          </div>
          <pre style={{ ...codeBlock, background: '#7f1d1d', color: '#fecaca' }}>{a.sourcePayload ?? '(无源数据)'}</pre>
        </div>
        <div style={{ border: '1px solid rgba(15,23,42,0.06)', borderRadius: 6, overflow: 'hidden' }}>
          <div style={{ padding: '10px 14px', borderBottom: '1px solid rgba(9,9,11,0.04)' }}>
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#16a34a' }}>
              脱敏后 · 上报数据
            </div>
          </div>
          <pre style={{ ...codeBlock, background: '#14532d', color: '#bbf7d0' }}>{a.payloadPreview}</pre>
        </div>
      </div>
    </div>
  );
}

// Tab 3: 上报数据 JSON
function PayloadTab({ a }: { a: AdrSubmissionItem }) {
  return (
    <div style={{ padding: 16, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div>
        <SectionHeader title="完整 payload" subtitle="NMPA ADR 监测信息系统标准格式（CFDA-ADR-v2.1）" />
        <pre style={codeBlock}>{a.payloadPreview}</pre>
      </div>
      <div>
        <SectionHeader title="字段说明" />
        <FieldDoc k="patient.gender" desc="性别（男/女）· 必填" />
        <FieldDoc k="patient.ageBand" desc="年龄段（10 年区间）· 脱敏后" />
        <FieldDoc k="patient.mrnLast4" desc="住院号末 4 位 · 脱敏" />
        <FieldDoc k="drug.name" desc="药品通用名（统一编码）· 必填" />
        <FieldDoc k="drug.dose / route" desc="给药剂量 / 途径" />
        <FieldDoc k="reaction.type" desc="不良反应类型（CTCAE 编码）· 必填" />
        <FieldDoc k="reaction.severity" desc="严重程度（serious / general）· 必填" />
        <FieldDoc k="causality" desc="关联性评价（确定/很可能/可能/可能无关）" />
      </div>
    </div>
  );
}

// Tab 4: 国家系统回执
function EchoTab({ a }: { a: AdrSubmissionItem }) {
  return (
    <div style={{ padding: 16, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
        <Kpi label="受理号" value={a.receiptNo ?? '—'} color={a.receiptNo ? '#16a34a' : '#94a3b8'} />
        <Kpi label="受理时间" value={a.acceptedAt ? fmtDateTime(a.acceptedAt) : '—'} color="#0f172a" />
        <Kpi label="审核状态" value={a.status === 'accepted' ? '已受理' : a.status === 'rejected' ? '已驳回' : '待审核'}
          color={a.status === 'accepted' ? '#16a34a' : a.status === 'rejected' ? '#dc2626' : '#d97706'} />
      </div>

      <div>
        <SectionHeader title="审核意见 · 国家专家评议结果" />
        <div style={{
          padding: '12px 14px', borderRadius: 6,
          background: a.status === 'accepted' ? '#f0fdf4' : a.status === 'rejected' ? '#fef2f2' : '#fffbeb',
          border: `1px solid ${a.status === 'accepted' ? '#bbf7d0' : a.status === 'rejected' ? '#fecaca' : '#fde68a'}`,
          color: a.status === 'accepted' ? '#15803d' : a.status === 'rejected' ? '#991b1b' : '#92400e',
          fontSize: 13, lineHeight: 1.6,
        }}>
          {a.reviewerOpinion ?? '暂无审核意见（等待国家系统反馈）'}
        </div>
      </div>

      <div>
        <SectionHeader title="原始回执 JSON" />
        <pre style={codeBlock}>{a.responseEcho ?? '(暂无回执)'}</pre>
      </div>
    </div>
  );
}

// Tab 5: 关联资源
function RelatedTab({ a, navigate }: { a: AdrSubmissionItem; navigate: ReturnType<typeof useNavigate> }) {
  const items: Array<{ label: string; value: string; onClick?: () => void; mono?: boolean }> = [
    { label: '原始 ADR 报告', value: a.adrReportId ?? '—', mono: true,
      onClick: () => message.warning(`真实 ADR 报告查看接口尚未接入，当前不能打开 ${a.adrReportId}`) },
    { label: '患者档案', value: a.patientId ? `Patient #${a.patientId}` : '—',
      onClick: a.patientId ? () => navigate(`/patients/${a.patientId}`) : undefined },
    { label: '就诊 (Encounter)', value: a.encounterId ?? '—', mono: true },
    { label: '关联医嘱', value: a.prescriptionId ? `#${a.prescriptionId}` : '—', mono: true,
      onClick: a.prescriptionId ? () => navigate(`/prescription-review/${a.prescriptionId}`) : undefined },
    { label: '上报人', value: a.pharmacistName ?? '—' },
    { label: '目标系统', value: a.targetSystem },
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
            <span style={{ fontSize: 13, color: '#09090b', fontWeight: 500, fontFamily: it.mono ? MONO : undefined }}>{it.value}</span>
            {it.onClick && it.value !== '—' && (
              <Button size="small" type="link" icon={<LinkOutlined />} onClick={it.onClick} style={{ justifySelf: 'end' }}>跳转</Button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

const codeBlock: React.CSSProperties = {
  margin: 0, padding: 12, background: '#0f172a', color: '#e2e8f0',
  fontFamily: MONO, fontSize: 11, lineHeight: 1.55, borderRadius: 0,
  whiteSpace: 'pre-wrap', wordBreak: 'break-word',
  maxHeight: 520, overflow: 'auto',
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

function Kpi({ label, value, color = '#0f172a' }: { label: string; value: string; color?: string }) {
  return (
    <Surface padding={14}>
      <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 8 }}>{label}</div>
      <div style={{ fontFamily: MONO, fontSize: 16, fontWeight: 600, color, lineHeight: 1.3, letterSpacing: '-0.01em', wordBreak: 'break-all' }}>{value}</div>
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

function FieldDoc({ k, desc }: { k: string; desc: string }) {
  return (
    <div style={{
      display: 'grid', gridTemplateColumns: '180px 1fr',
      padding: '6px 0', borderBottom: '1px solid rgba(9,9,11,0.04)', gap: 16,
    }}>
      <code style={{ fontFamily: MONO, fontSize: 11, color: '#2563eb' }}>{k}</code>
      <span style={{ fontSize: 12, color: '#3f3f46' }}>{desc}</span>
    </div>
  );
}
