// 住院诊查报告详情 · 六步整体用药分析 + 药师复核 → 提醒医生
// 视觉：对标院内合理用药/审方系统（美康 PASS 风格）—— 密集、有边框、警示级别红黄蓝、知识库依据
import { Button, Tag, Table, Input, message, Empty, Dropdown } from 'antd';
import { ArrowLeftOutlined, CheckCircleFilled, CloseCircleFilled, BellFilled, SyncOutlined, PrinterOutlined, FileWordOutlined, DownOutlined } from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { EmptyState } from '@/components/EmptyState';
import { useApiQuery, useApiMutation } from '@/hooks/useApi';
import { inpatientReviewApi, type InpatientReviewDetail } from '@/api/inpatientReview';

const { TextArea } = Input;
const BORDER = '1px solid #dbe3ec';

const STATUS_META: Record<string, { label: string; bg: string; fg: string }> = {
  running:        { label: '分析中',     bg: '#e6f4ff', fg: '#0958d9' },
  pending_review: { label: '待药师复核', bg: '#fff7e6', fg: '#d46b08' },
  approved:       { label: '已通过·已提醒医生', bg: '#f6ffed', fg: '#389e0d' },
  dismissed:      { label: '已驳回',     bg: '#f5f5f5', fg: '#595959' },
  failed:         { label: '失败',       bg: '#fff1f0', fg: '#cf1322' },
};
// 警示级别（PASS 风格红/橙/蓝）
const LEVEL: Record<string, { label: string; fg: string; bg: string; bd: string }> = {
  high:   { label: '严重', fg: '#cf1322', bg: '#fff1f0', bd: '#ffa39e' },
  medium: { label: '中度', fg: '#d46b08', bg: '#fff7e6', bd: '#ffd591' },
  low:    { label: '提示', fg: '#0958d9', bg: '#e6f4ff', bd: '#91caff' },
};
const VERDICT: Record<string, { label: string; fg: string; bg: string }> = {
  effective:         { label: '有效',     fg: '#389e0d', bg: '#f6ffed' },
  ineffective:       { label: '无效',     fg: '#cf1322', bg: '#fff1f0' },
  uncertain:         { label: '难判定',   fg: '#d46b08', bg: '#fff7e6' },
  insufficient_data: { label: '证据不足', fg: '#595959', bg: '#f5f5f5' },
};
const KIND_LABEL: Record<string, string> = { incompatibility: '配伍禁忌', sequence: '给药顺序', interaction: '相互作用' };

const STEPS = [
  { idx: 1, short: '信息梳理', title: '信息梳理（诊断 / 用药区间）' },
  { idx: 2, short: '单药合理性', title: '单药合理性审查' },
  { idx: 3, short: '联合用药', title: '联合用药（相互作用 / 配伍 / 重复 / 溶媒 / 重整）' },
  { idx: 4, short: '有效性评估', title: '既往用药有效性评估' },
  { idx: 5, short: '不良反应', title: '不良反应排查（疑似）' },
  { idx: 6, short: '处置建议', title: '药师建议（给医生 / 给患者）' },
];

function LevelTag({ v }: { v?: string }) {
  const l = v ? LEVEL[v] : null;
  if (!l) return <span style={{ color: '#bbb' }}>—</span>;
  return <span style={{ display: 'inline-block', minWidth: 36, textAlign: 'center', padding: '1px 8px', fontSize: 12, fontWeight: 600, color: l.fg, background: l.bg, border: `1px solid ${l.bd}`, borderRadius: 3 }}>{l.label}</span>;
}
function SourceTag({ src }: { src?: string }) {
  if (!src) return <span style={{ color: '#bbb' }}>—</span>;
  const kb = src !== 'LLM推断';
  return <Tag color={kb ? 'green' : 'default'} style={{ marginInlineEnd: 0 }}>{kb ? `${src}` : 'LLM 疑似'}</Tag>;
}

// ── 面板（带蓝色标题栏，密集有边框）──
function Panel({ idx, title, count, children }: { idx: number; title: string; count?: number; children: React.ReactNode }) {
  const hot = idx === 4;
  return (
    <div id={`step-${idx}`} style={{ border: BORDER, borderRadius: 4, marginBottom: 12, background: '#fff', overflow: 'hidden', scrollMarginTop: 56 }}>
      <div style={{
        display: 'flex', alignItems: 'center', gap: 8, padding: '9px 14px',
        background: hot ? '#eef5ff' : '#f4f6f9', borderLeft: `4px solid ${hot ? '#2563eb' : '#5b7a9d'}`,
      }}>
        <span style={{ width: 20, height: 20, borderRadius: 4, flexShrink: 0, background: hot ? '#2563eb' : '#5b7a9d', color: '#fff', fontSize: 12, fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>{idx}</span>
        <span style={{ fontSize: 14, fontWeight: 600, color: '#1f3a5f' }}>{title}</span>
        {count != null && <span style={{ fontSize: 12, color: '#8a99ab' }}>· {count} 项</span>}
        {hot && <span style={{ marginLeft: 'auto', fontSize: 12, color: '#2563eb', fontWeight: 600 }}>★ 关键演示点</span>}
      </div>
      <div style={{ padding: 12 }}>{children}</div>
    </div>
  );
}

const tblProps = { size: 'small' as const, bordered: false, pagination: false as const, rowKey: (_: any, i?: number) => String(i) };
function emptyHint(text: string) { return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={text} style={{ margin: '4px 0' }} />; }

export default function InpatientReviewDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const reportId = String(id ?? '');
  const [note, setNote] = useState('');
  const [active, setActive] = useState(1);

  const { data, isLoading } = useApiQuery(
    ['inpatient-review', reportId],
    () => inpatientReviewApi.detail(reportId),
    { enabled: reportId !== '', refetchInterval: (q: any) => (q.state.data?.status === 'running' ? 3000 : false) },
  );
  const r: InpatientReviewDetail | undefined = data;

  const reviewMut = useApiMutation(
    (vars: { decision: 'approved' | 'dismissed' }) => inpatientReviewApi.review(reportId, { decision: vars.decision, note }),
    {
      onSuccess: (res: any, vars) => {
        if (vars.decision === 'approved') message.success(res?.doctorNotified ? '已通过并提醒医生' : '已通过');
        else message.success('已驳回');
        qc.invalidateQueries({ queryKey: ['inpatient-review', reportId] });
        qc.invalidateQueries({ queryKey: ['inpatient-reviews', 'list'] });
      },
      onError: (e: any) => message.error(e?.message ?? '复核失败'),
    },
  );

  if (isLoading) return <div style={{ padding: 24 }}>加载中…</div>;
  if (!r) return <EmptyState title="报告不存在" description="该住院诊查报告未找到" />;

  const sm = STATUS_META[r.status] ?? { label: r.status, bg: '#f5f5f5', fg: '#595959' };
  const effectiveness = r.effectiveness_json?.assessments ?? [];
  const findings = r.drug_findings_json?.findings ?? [];
  const interactions = r.interactions_json?.interactions ?? [];
  const reconciliation = r.interactions_json?.reconciliation ?? [];
  const duplicates = r.interactions_json?.duplicates ?? [];
  const solventNotes = r.interactions_json?.solvent_notes ?? [];
  const signals = r.adverse_signals_json?.signals ?? [];
  const doctorAdvice = r.advice_doctor_json ?? [];
  const patientAdvice = r.advice_patient_json ?? [];
  const drugMap = new Map<string, any>();
  for (const d of (r.timeline_json?.drug_periods ?? [])) {
    const k = d.drug_name;
    if (!drugMap.has(k)) drugMap.set(k, { ...d, count: 1 });
    else drugMap.get(k).count++;
  }
  const drugPeriods = Array.from(drugMap.values());
  const diagnoses = r.timeline_json?.diagnoses ?? [];
  const step = r.current_step ?? 0;
  const running = r.status === 'running';

  // 警示级别汇总（红/橙/蓝交通灯）
  const sev = { high: 0, medium: 0, low: 0 };
  for (const f of findings) if (f.severity && (sev as any)[f.severity] != null) (sev as any)[f.severity]++;
  for (const it of interactions) if (it.severity && (sev as any)[it.severity] != null) (sev as any)[it.severity]++;
  const effIssues = effectiveness.filter((e) => e.verdict && e.verdict !== 'effective').length;
  const totalWarn = findings.length + interactions.length + duplicates.length + solventNotes.length + signals.length;

  const jumpTo = (idx: number) => { setActive(idx); document.getElementById(`step-${idx}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  const genderAge = `${r.patient_gender === 'male' ? '男' : r.patient_gender === 'female' ? '女' : ''}${r.patient_age ? ` ${r.patient_age}岁` : ''}`.trim();

  // ── 导出报告（打印 / Word）──
  const esc = (s: any) => String(s ?? '—').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const sect = (n: number, title: string, head: string[], rows: (string | number)[][]) => {
    const ths = head.map((h) => `<th>${esc(h)}</th>`).join('');
    const trs = rows.length === 0
      ? `<tr><td colspan="${head.length}" style="color:#999;text-align:center">无</td></tr>`
      : rows.map((row) => `<tr>${row.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('');
    return `<h3>${n}. ${esc(title)}</h3><table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`;
  };
  const buildReportHtml = () => {
    const today = new Date().toLocaleDateString('zh-CN');
    const dxText = diagnoses.map((d: any) => d.source_label || d.source_code).join('、') || '—';
    const s2 = findings.map((f) => [LEVEL[f.severity ?? '']?.label ?? '—', f.drug ?? '—', f.issue ?? '—', f.evidence ?? '—', f.source ?? '—']);
    const s3i = interactions.map((it: any) => [LEVEL[it.severity ?? '']?.label ?? '—', KIND_LABEL[it.kind] ?? '相互作用', `${it.drugA ?? ''} ＋ ${it.drugB ?? ''}`, it.mechanism ?? '—', it.needs_kb_check ? '待查库' : (it.source ?? '—')]);
    const s4 = effectiveness.map((e) => [e.drug ?? '—', e.indication ?? '—', VERDICT[e.verdict ?? '']?.label ?? (e.verdict ?? '—'), e.evidence ?? '—', e.confidence ?? '—']);
    const s5 = signals.map((sg) => [sg.drug ?? '—', sg.suspected_reaction ?? '—', sg.abnormal_finding ?? '—', sg.likelihood ?? '—', sg.source ?? '—']);
    const s6d = doctorAdvice.map((a) => [a.action ?? '—', a.drug ?? '—', a.reason ?? '—', a.source ?? '—']);
    const s6p = patientAdvice.map((a) => [a.drug ?? '—', a.note ?? '—']);
    const s1 = drugPeriods.map((d: any) => [d.drug_name ?? '—', d.count ?? 1, d.start_at ? String(d.start_at).slice(0, 10) : '—', d.end_at ? String(d.end_at).slice(0, 10) : '—', d.status ?? '—']);
    const reviewLine = r.status === 'approved' ? `复核结论：通过（已提醒医生）　复核药师：${esc(r.reviewer_name ?? '—')}`
      : r.status === 'dismissed' ? `复核结论：驳回　复核药师：${esc(r.reviewer_name ?? '—')}`
      : '复核结论：待药师复核';
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>住院诊查报告_${esc(r.patient_name)}</title>
      <style>
        @page{size:A4;margin:16mm}
        body{font-family:"Microsoft YaHei","PingFang SC",sans-serif;color:#1a1a1a;font-size:12px;line-height:1.6}
        h1{font-size:20px;text-align:center;margin:0 0 4px}
        .sub{text-align:center;color:#666;margin-bottom:14px;font-size:12px}
        .info{width:100%;border-collapse:collapse;margin-bottom:10px}
        .info td{border:1px solid #bbb;padding:5px 8px}
        .info .lb{background:#f2f4f7;width:90px;color:#555}
        .ov{border:1px solid #bbb;padding:8px 10px;margin-bottom:12px;background:#fafbfc}
        h3{font-size:14px;margin:16px 0 6px;padding-left:8px;border-left:4px solid #2563eb}
        table{width:100%;border-collapse:collapse;margin-bottom:6px}
        th,td{border:1px solid #ccc;padding:5px 8px;text-align:left;vertical-align:top;font-size:11.5px}
        th{background:#eef1f5;font-weight:600}
        .sign{margin-top:24px;display:flex;justify-content:space-between;color:#444}
      </style></head><body>
      <h1>住院诊查报告</h1>
      <div class="sub">六步整体用药分析　·　生成日期 ${today}</div>
      <table class="info">
        <tr><td class="lb">姓名</td><td>${esc(r.patient_name)}　${esc(genderAge)}</td><td class="lb">床号</td><td>${esc(r.bed_no)}</td></tr>
        <tr><td class="lb">科室</td><td>${esc(r.dept_name)}</td><td class="lb">主治医师</td><td>${esc(r.attending)}</td></tr>
        <tr><td class="lb">入院日期</td><td>${esc(r.admitted_at ? String(r.admitted_at).slice(0, 10) : '—')}</td><td class="lb">报告状态</td><td>${esc(sm.label)}</td></tr>
        <tr><td class="lb">诊断</td><td colspan="3">${esc(dxText)}</td></tr>
      </table>
      <div class="ov"><b>审查结果：</b>共发现 ${totalWarn} 项警示　|　严重 ${sev.high}　中度 ${sev.medium}　提示 ${sev.low}　|　单药 ${findings.length}　相互作用·配伍 ${interactions.length + duplicates.length + solventNotes.length}　有效性存疑 ${effIssues}　疑似不良反应 ${signals.length}　给医生建议 ${doctorAdvice.length}</div>
      ${sect(1, '信息梳理（诊断 / 用药区间）', ['药物', '医嘱数', '起', '止', '状态'], s1)}
      ${sect(2, '单药合理性审查', ['级别', '药物', '问题', '证据 / 依据', '来源'], s2)}
      ${sect(3, '联合用药（相互作用 / 配伍 / 给药顺序）', ['级别', '类型', '药品组合', '机制 / 说明', '来源'], s3i)}
      ${duplicates.length ? sect(3.1 as any, '重复用药', ['药物', '说明', '来源'], duplicates.map((d) => [(d.drugs || []).join(' ＋ '), d.reason ?? '—', (d as any).source ?? '—'])).replace('3.1.', '　·') : ''}
      ${solventNotes.length ? sect(3.2 as any, '注射剂溶媒适宜性', ['药物', '溶媒提示', '来源'], solventNotes.map((sn) => [sn.drug ?? '—', sn.note ?? '—', sn.source ?? '—'])).replace('3.2.', '　·') : ''}
      ${sect(4, '既往用药有效性评估', ['药物', '适应症', '评估结论', '证据（用药区间 vs 指标 / 病程趋势）', '置信'], s4)}
      ${sect(5, '不良反应排查（疑似）', ['药物', '疑似反应', '异常指标 / 依据', '可能性', '来源'], s5)}
      ${sect(6, '药师建议 · 给医生', ['建议类型', '药物', '建议说明', '依据'], s6d)}
      ${sect(6.1 as any, '药师建议 · 给患者', ['药物', '注意事项'], s6p).replace('6.1.', '　·')}
      <div class="sign"><span>${reviewLine}</span><span>打印日期：${today}　药师签字：______________</span></div>
      </body></html>`;
  };
  const doPrint = () => {
    const w = window.open('', '_blank');
    if (!w) { message.warning('浏览器拦截了弹窗，请允许后重试'); return; }
    w.document.write(buildReportHtml());
    w.document.close(); w.focus();
    setTimeout(() => w.print(), 300);
  };
  const doWord = () => {
    const blob = new Blob(['﻿', buildReportHtml()], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `住院诊查报告_${r.patient_name ?? '患者'}_${new Date().toLocaleDateString('zh-CN')}.doc`;
    a.click(); URL.revokeObjectURL(url);
    message.success('已导出 Word 报告');
  };

  const InfoCell = ({ label, value }: { label: string; value?: React.ReactNode }) => (
    <span style={{ fontSize: 13, whiteSpace: 'nowrap' }}>
      <span style={{ color: '#8a99ab' }}>{label}　</span>
      <span style={{ color: '#1f2937', fontWeight: 600 }}>{value ?? '—'}</span>
    </span>
  );

  return (
    <div className="ir-rpt" style={{ margin: '-8px 0' }}>
      <style>{`
        .ir-rpt .ant-table-thead>tr>th{background:#f4f6f9;color:#475569;font-weight:600;padding:8px 12px;border:0}
        .ir-rpt .ant-table-tbody>tr>td{padding:9px 12px;border-bottom:1px solid #f0f2f5}
        .ir-rpt .ant-table-tbody>tr:last-child>td{border-bottom:0}
      `}</style>

      {/* 患者信息条（一个卡片，仅靠间距分区，不堆分割线）*/}
      <div style={{ border: BORDER, borderRadius: 6, background: '#fff', marginBottom: 12, padding: '14px 18px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
            <Button size="small" icon={<ArrowLeftOutlined />} onClick={() => navigate('/inpatient-reviews')} />
            <span style={{ fontSize: 18, fontWeight: 700, color: '#0f172a' }}>{r.patient_name || '患者'}</span>
            {genderAge && <span style={{ fontSize: 13, color: '#64748b' }}>{genderAge}</span>}
            <span style={{ fontSize: 12, padding: '2px 10px', borderRadius: 3, background: sm.bg, color: sm.fg, fontWeight: 600 }}>{sm.label}</span>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <Dropdown menu={{ items: [
              { key: 'print', icon: <PrinterOutlined />, label: '打印 / 另存为 PDF', onClick: doPrint },
              { key: 'word', icon: <FileWordOutlined />, label: '导出 Word(.doc)', onClick: doWord },
            ] }} disabled={running}>
              <Button icon={<PrinterOutlined />}>导出报告 <DownOutlined style={{ fontSize: 10 }} /></Button>
            </Dropdown>
            {r.status === 'pending_review' && (
              <>
                <Button type="primary" icon={<BellFilled />} loading={reviewMut.isPending} onClick={() => reviewMut.mutate({ decision: 'approved' })}>通过并提醒医生</Button>
                <Button danger icon={<CloseCircleFilled />} loading={reviewMut.isPending} onClick={() => reviewMut.mutate({ decision: 'dismissed' })}>驳回</Button>
              </>
            )}
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px 28px', marginTop: 12 }}>
          <InfoCell label="床号" value={r.bed_no} />
          <InfoCell label="科室" value={r.dept_name} />
          <InfoCell label="主治医师" value={r.attending} />
          <InfoCell label="入院日期" value={r.admitted_at ? String(r.admitted_at).slice(0, 10) : undefined} />
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 10 }}>
          <span style={{ fontSize: 13, color: '#8a99ab' }}>诊断</span>
          {diagnoses.length === 0 ? <span style={{ color: '#bbb', fontSize: 13 }}>—</span>
            : diagnoses.slice(0, 12).map((d: any, i: number) => <Tag key={i} style={{ marginInlineEnd: 0 }}>{d.source_label || d.source_code}</Tag>)}
        </div>
      </div>

      {/* 审查结果概览（交通灯 + 分类，仅靠间距分区）*/}
      <div style={{ border: BORDER, borderRadius: 6, background: '#fff', marginBottom: 12, display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '10px 32px', padding: '14px 18px' }}>
        <span style={{ fontSize: 15, fontWeight: 700, color: '#0f172a' }}>
          <span style={{ fontSize: 12, color: '#8a99ab', fontWeight: 400, marginRight: 8 }}>审查结果</span>
          共发现 {totalWarn} 项警示
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          {([['high', sev.high], ['medium', sev.medium], ['low', sev.low]] as const).map(([k, n]) => (
            <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <span style={{ width: 9, height: 9, borderRadius: 99, background: LEVEL[k].fg }} />
              <span style={{ fontSize: 13, color: '#475569' }}>{LEVEL[k].label}</span>
              <span style={{ fontSize: 16, fontWeight: 700, color: n > 0 ? LEVEL[k].fg : '#cbd5e1' }}>{n}</span>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          {[['单药问题', findings.length], ['相互作用·配伍', interactions.length + duplicates.length + solventNotes.length], ['有效性存疑', effIssues], ['疑似不良反应', signals.length], ['给医生建议', doctorAdvice.length]].map(([l, n]) => (
            <span key={l as string} style={{ fontSize: 13, color: '#475569' }}>
              {l}　<span style={{ fontWeight: 700, color: (n as number) > 0 ? '#0f172a' : '#cbd5e1' }}>{n as number}</span>
            </span>
          ))}
        </div>
      </div>

      {/* 步骤标签（sticky）*/}
      <div style={{ position: 'sticky', top: 0, zIndex: 5, display: 'flex', gap: 2, background: '#fff', border: BORDER, borderRadius: 4, padding: 4, marginBottom: 12 }}>
        {STEPS.map((s) => {
          const on = active === s.idx;
          return (
            <button key={s.idx} onClick={() => jumpTo(s.idx)} style={{
              flex: 1, padding: '7px 4px', border: 'none', cursor: 'pointer', borderRadius: 3,
              fontSize: 13, fontWeight: on ? 600 : 500,
              background: on ? (s.idx === 4 ? '#2563eb' : '#5b7a9d') : 'transparent',
              color: on ? '#fff' : (s.idx === 4 ? '#2563eb' : '#475569'),
            }}>{s.idx}. {s.short}</button>
          );
        })}
      </div>

      {running && (
        <div style={{ border: '1px solid #91caff', background: '#e6f4ff', borderRadius: 4, padding: '10px 14px', marginBottom: 12, color: '#0958d9' }}>
          <SyncOutlined spin /> 六步分析进行中（{step}/6），页面将自动刷新…
        </div>
      )}
      {r.status === 'failed' && (
        <div style={{ border: '1px solid #ffa39e', background: '#fff1f0', borderRadius: 4, padding: '10px 14px', marginBottom: 12, color: '#cf1322' }}>
          分析失败：{r.error_message || '未知错误'}
        </div>
      )}

      {/* step1 用药区间 */}
      <Panel idx={1} title={STEPS[0].title} count={drugPeriods.length}>
        {drugPeriods.length === 0 ? emptyHint('无用药记录') : (
          <Table {...tblProps} dataSource={drugPeriods} columns={[
            { title: '药物', dataIndex: 'drug_name' },
            { title: '医嘱数', dataIndex: 'count', width: 80, render: (v: number) => v > 1 ? <Tag color="orange">×{v}</Tag> : v },
            { title: '起', dataIndex: 'start_at', width: 120, render: (v: string) => (v ? v.slice(0, 10) : '—') },
            { title: '止', dataIndex: 'end_at', width: 120, render: (v: string) => (v ? v.slice(0, 10) : '—') },
            { title: '状态', dataIndex: 'status', width: 90, render: (v: string) => v || '—' },
          ]} />
        )}
      </Panel>

      {/* step2 单药合理性 */}
      <Panel idx={2} title={STEPS[1].title} count={findings.length}>
        {findings.length === 0 ? emptyHint('未发现单药问题') : (
          <Table {...tblProps} dataSource={findings} columns={[
            { title: '级别', dataIndex: 'severity', width: 70, render: (v: string) => <LevelTag v={v} /> },
            { title: '药物', dataIndex: 'drug', width: 160, render: (v: string) => <span style={{ fontWeight: 600 }}>{v}</span> },
            { title: '问题', dataIndex: 'issue', render: (v: string) => v || '—' },
            { title: '证据 / 依据', dataIndex: 'evidence', render: (v: string) => v || '—' },
            { title: '来源', dataIndex: 'source', width: 110, render: (v: string) => <SourceTag src={v} /> },
          ]} />
        )}
      </Panel>

      {/* step3 联合用药 */}
      <Panel idx={3} title={STEPS[2].title} count={interactions.length + duplicates.length + solventNotes.length + reconciliation.length}>
        {interactions.length === 0 && duplicates.length === 0 && solventNotes.length === 0 && reconciliation.length === 0 ? emptyHint('未发现联合用药问题') : null}
        {interactions.length > 0 && (
          <Table {...tblProps} dataSource={interactions} columns={[
            { title: '级别', dataIndex: 'severity', width: 70, render: (v: string) => <LevelTag v={v} /> },
            { title: '类型', dataIndex: 'kind', width: 90, render: (v: string) => <Tag>{KIND_LABEL[v] || '相互作用'}</Tag> },
            { title: '药品组合', key: 'pair', width: 200, render: (_: any, it: any) => <span style={{ fontWeight: 600 }}>{it.drugA} ＋ {it.drugB}</span> },
            { title: '机制 / 说明', dataIndex: 'mechanism', render: (v: string) => v || '—' },
            { title: '来源', dataIndex: 'source', width: 110, render: (v: string, row: any) => row?.needs_kb_check ? <Tag color="orange">待查库</Tag> : <SourceTag src={v} /> },
          ]} />
        )}
        {duplicates.length > 0 && <div style={{ fontSize: 13, fontWeight: 600, color: '#475569', margin: '14px 0 6px' }}>重复用药</div>}
        {duplicates.length > 0 && (
          <Table {...tblProps} dataSource={duplicates} columns={[
            { title: '药物', dataIndex: 'drugs', width: 240, render: (v: string[]) => <span style={{ fontWeight: 600 }}>{(v || []).join(' ＋ ')}</span> },
            { title: '说明', dataIndex: 'reason', render: (v: string) => v || '—' },
            { title: '来源', dataIndex: 'source', width: 110, render: (v: string) => <SourceTag src={v} /> },
          ]} />
        )}
        {solventNotes.length > 0 && <div style={{ fontSize: 13, fontWeight: 600, color: '#475569', margin: '14px 0 6px' }}>注射剂溶媒适宜性</div>}
        {solventNotes.length > 0 && (
          <Table {...tblProps} dataSource={solventNotes} columns={[
            { title: '药物', dataIndex: 'drug', width: 160, render: (v: string) => <span style={{ fontWeight: 600 }}>{v}</span> },
            { title: '溶媒提示', dataIndex: 'note', render: (v: string) => v || '—' },
            { title: '来源', dataIndex: 'source', width: 110, render: (v: string) => <SourceTag src={v} /> },
          ]} />
        )}
        {reconciliation.length > 0 && <div style={{ fontSize: 13, fontWeight: 600, color: '#475569', margin: '14px 0 6px' }}>药物重整建议</div>}
        {reconciliation.length > 0 && (
          <Table {...tblProps} dataSource={reconciliation} columns={[
            { title: '动作', dataIndex: 'action', width: 90, render: (v: string) => <Tag color="blue">{v}</Tag> },
            { title: '药物', dataIndex: 'drug', width: 160, render: (v: string) => <span style={{ fontWeight: 600 }}>{v}</span> },
            { title: '理由', dataIndex: 'reason', render: (v: string) => v || '—' },
          ]} />
        )}
      </Panel>

      {/* step4 有效性评估（关键演示点）*/}
      <Panel idx={4} title={STEPS[3].title} count={effectiveness.length}>
        {effectiveness.length === 0 ? emptyHint('无有效性评估') : (
          <Table {...tblProps} dataSource={effectiveness} columns={[
            { title: '药物', dataIndex: 'drug', width: 150, render: (v: string) => <span style={{ fontWeight: 600 }}>{v}</span> },
            { title: '适应症', dataIndex: 'indication', width: 150, render: (v: string) => v || '—' },
            { title: '评估结论', dataIndex: 'verdict', width: 96, render: (v: string) => {
              const m = VERDICT[v] ?? { label: v || '—', fg: '#595959', bg: '#f5f5f5' };
              return <span style={{ padding: '2px 10px', borderRadius: 3, background: m.bg, color: m.fg, fontWeight: 700, fontSize: 13 }}>{m.label}</span>;
            } },
            { title: '证据（用药区间 vs 指标 / 病程趋势）', dataIndex: 'evidence', render: (v: string) => v || '—' },
            { title: '置信', dataIndex: 'confidence', width: 70, render: (v: string) => v || '—' },
          ]} />
        )}
      </Panel>

      {/* step5 不良反应 */}
      <Panel idx={5} title={STEPS[4].title} count={signals.length}>
        {signals.length === 0 ? emptyHint('未发现疑似药源性问题') : (
          <Table {...tblProps} dataSource={signals} columns={[
            { title: '药物', dataIndex: 'drug', width: 160, render: (v: string) => <span style={{ fontWeight: 600 }}>{v}</span> },
            { title: '疑似反应', dataIndex: 'suspected_reaction', render: (v: string) => v || '—' },
            { title: '异常指标 / 依据', dataIndex: 'abnormal_finding', render: (v: string) => v || '—' },
            { title: '可能性', dataIndex: 'likelihood', width: 80, render: (v: string) => v || '—' },
            { title: '来源', dataIndex: 'source', width: 110, render: (v: string) => <SourceTag src={v} /> },
          ]} />
        )}
      </Panel>

      {/* step6 建议 */}
      <Panel idx={6} title={STEPS[5].title} count={doctorAdvice.length + patientAdvice.length}>
        <div style={{ fontSize: 13, fontWeight: 600, color: '#475569', margin: '0 0 6px' }}>给医生（用药调整建议）</div>
        {doctorAdvice.length === 0 ? emptyHint('无医生建议') : (
          <Table {...tblProps} dataSource={doctorAdvice} columns={[
            { title: '建议类型', dataIndex: 'action', width: 100, render: (v: string) => <Tag color="blue">{v}</Tag> },
            { title: '药物', dataIndex: 'drug', width: 160, render: (v: string) => v ? <span style={{ fontWeight: 600 }}>{v}</span> : '—' },
            { title: '建议说明', dataIndex: 'reason', render: (v: string) => v || '—' },
            { title: '依据', dataIndex: 'source', width: 100, render: (v: string) => v ? <Tag>{v}</Tag> : '—' },
          ]} />
        )}
        <div style={{ fontSize: 13, fontWeight: 600, color: '#475569', margin: '14px 0 6px' }}>给患者（用药教育）</div>
        {patientAdvice.length === 0 ? emptyHint('无患者用药教育') : (
          <Table {...tblProps} dataSource={patientAdvice} columns={[
            { title: '药物', dataIndex: 'drug', width: 160, render: (v: string) => <span style={{ fontWeight: 600 }}>{v}</span> },
            { title: '注意事项', dataIndex: 'note', render: (v: string) => v || '—' },
          ]} />
        )}
      </Panel>

      {/* 药师复核 */}
      {r.status === 'pending_review' && (
        <div style={{ border: '1px solid #91caff', background: '#f0f7ff', borderRadius: 4, padding: 14, marginBottom: 12 }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: '#1e40af', marginBottom: 4 }}>药师复核（二次审核干预）</div>
          <div style={{ fontSize: 12, color: '#3b82f6', marginBottom: 10 }}>通过后将自动建立医生待办，把上方「给医生」建议推送给开方医生</div>
          <TextArea rows={2} placeholder="复核意见（可选）" value={note} onChange={(e) => setNote(e.target.value)} style={{ marginBottom: 12 }} />
          <div style={{ display: 'flex', gap: 8 }}>
            <Button type="primary" size="large" icon={<BellFilled />} loading={reviewMut.isPending} onClick={() => reviewMut.mutate({ decision: 'approved' })}>通过并提醒医生</Button>
            <Button danger size="large" icon={<CloseCircleFilled />} loading={reviewMut.isPending} onClick={() => reviewMut.mutate({ decision: 'dismissed' })}>驳回</Button>
          </div>
        </div>
      )}
      {(r.status === 'approved' || r.status === 'dismissed') && (
        <div style={{ border: BORDER, background: r.status === 'approved' ? '#f6ffed' : '#fafafa', borderRadius: 4, padding: '12px 14px', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
          {r.status === 'approved' ? <CheckCircleFilled style={{ color: '#389e0d' }} /> : <CloseCircleFilled style={{ color: '#999' }} />}
          <span style={{ fontWeight: 600 }}>{sm.label}</span>
          {r.reviewer_name && <span style={{ color: '#64748b' }}>· 复核 {r.reviewer_name}</span>}
          {r.reviewer_note && <span style={{ color: '#64748b' }}>· {r.reviewer_note}</span>}
        </div>
      )}
    </div>
  );
}
