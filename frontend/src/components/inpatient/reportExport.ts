// 住院诊查报告导出 —— 详情页与列表行共用：由报告数据生成 A4 公文 HTML，支持打印(可另存 PDF)/导出 Word
import type { InpatientReviewDetail } from '@/api/inpatientReview';

const LEVEL_LABEL: Record<string, string> = { high: '严重', medium: '中度', low: '提示' };
const VERDICT_LABEL: Record<string, string> = { effective: '有效', ineffective: '无效', uncertain: '难判定', insufficient_data: '证据不足' };
const KIND_LABEL: Record<string, string> = { incompatibility: '配伍禁忌', sequence: '给药顺序', interaction: '相互作用' };
const MED_STATUS: Record<string, string> = { active: '在用', stopped: '已停', completed: '已完成', cancelled: '已取消', 'on-hold': '暂停', suspended: '暂停', 'entered-in-error': '误录', draft: '草拟', unknown: '未知' };
const CONF_ZH: Record<string, string> = { high: '高', medium: '中', low: '低' };
const LIKELIHOOD_ZH: Record<string, string> = { high: '高', medium: '中', low: '低', possible: '可能', probable: '很可能', likely: '较可能', unlikely: '不太可能', confirmed: '确认', certain: '确认' };
const zh = (map: Record<string, string>, v: any) => (v ? (map[String(v).toLowerCase()] ?? v) : '—');
const STATUS_LABEL: Record<string, string> = {
  running: '分析中', pending_review: '待药师复核', approved: '已通过·已提醒医生', dismissed: '已驳回', failed: '失败',
};

const esc = (s: any) => String(s ?? '—').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function sect(heading: string, head: string[], rows: (string | number)[][]): string {
  const ths = head.map((h) => `<th>${esc(h)}</th>`).join('');
  const trs = rows.length === 0
    ? `<tr><td colspan="${head.length}" style="color:#999;text-align:center">无</td></tr>`
    : rows.map((row) => `<tr>${row.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('');
  return `<h3>${esc(heading)}</h3><table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`;
}

export function buildReviewReportHtml(r: InpatientReviewDetail): string {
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

  const sev = { high: 0, medium: 0, low: 0 };
  for (const f of findings) if (f.severity && (sev as any)[f.severity] != null) (sev as any)[f.severity]++;
  for (const it of interactions) if (it.severity && (sev as any)[it.severity] != null) (sev as any)[it.severity]++;
  const effIssues = effectiveness.filter((e) => e.verdict && e.verdict !== 'effective').length;
  const totalWarn = findings.length + interactions.length + duplicates.length + solventNotes.length + signals.length;

  const today = new Date().toLocaleDateString('zh-CN');
  const genderAge = `${r.patient_gender === 'male' ? '男' : r.patient_gender === 'female' ? '女' : ''}${r.patient_age ? ` ${r.patient_age}岁` : ''}`.trim();
  const dxText = diagnoses.map((d: any) => d.source_label || d.source_code).join('、') || '—';
  const statusLabel = STATUS_LABEL[r.status] ?? r.status;

  const s1 = drugPeriods.map((d: any) => [d.drug_name ?? '—', d.count ?? 1, d.start_at ? String(d.start_at).slice(0, 10) : '—', d.end_at ? String(d.end_at).slice(0, 10) : '—', zh(MED_STATUS, d.status)]);
  const s2 = findings.map((f) => [LEVEL_LABEL[f.severity ?? ''] ?? '—', f.drug ?? '—', f.issue ?? '—', f.evidence ?? '—', f.source ?? '—']);
  const s3i = interactions.map((it: any) => [LEVEL_LABEL[it.severity ?? ''] ?? '—', KIND_LABEL[it.kind] ?? '相互作用', `${it.drugA ?? ''} ＋ ${it.drugB ?? ''}`, it.mechanism ?? '—', it.needs_kb_check ? '待查库' : (it.source ?? '—')]);
  const s4 = effectiveness.map((e) => [e.drug ?? '—', e.indication ?? '—', VERDICT_LABEL[e.verdict ?? ''] ?? (e.verdict ?? '—'), e.evidence ?? '—', zh(CONF_ZH, e.confidence)]);
  const s5 = signals.map((sg) => [sg.drug ?? '—', sg.suspected_reaction ?? '—', sg.abnormal_finding ?? '—', zh(LIKELIHOOD_ZH, sg.likelihood), sg.source ?? '—']);
  const s6d = doctorAdvice.map((a) => [a.action ?? '—', a.drug ?? '—', a.reason ?? '—', a.source ?? '—']);
  const s6p = patientAdvice.map((a) => [a.drug ?? '—', a.note ?? '—']);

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
      <tr><td class="lb">入院日期</td><td>${esc(r.admitted_at ? String(r.admitted_at).slice(0, 10) : '—')}</td><td class="lb">报告状态</td><td>${esc(statusLabel)}</td></tr>
      <tr><td class="lb">诊断</td><td colspan="3">${esc(dxText)}</td></tr>
    </table>
    <div class="ov"><b>审查结果：</b>共发现 ${totalWarn} 项警示　|　严重 ${sev.high}　中度 ${sev.medium}　提示 ${sev.low}　|　单药 ${findings.length}　相互作用·配伍 ${interactions.length + duplicates.length + solventNotes.length}　有效性存疑 ${effIssues}　疑似不良反应 ${signals.length}　给医生建议 ${doctorAdvice.length}</div>
    ${sect('1. 信息梳理（诊断 / 用药区间）', ['药物', '医嘱数', '起', '止', '状态'], s1)}
    ${sect('2. 单药合理性审查', ['级别', '药物', '问题', '证据 / 依据', '来源'], s2)}
    ${sect('3. 联合用药（相互作用 / 配伍 / 给药顺序）', ['级别', '类型', '药品组合', '机制 / 说明', '来源'], s3i)}
    ${duplicates.length ? sect('　· 重复用药', ['药物', '说明', '来源'], duplicates.map((d) => [(d.drugs || []).join(' ＋ '), d.reason ?? '—', (d as any).source ?? '—'])) : ''}
    ${solventNotes.length ? sect('　· 注射剂溶媒适宜性', ['药物', '溶媒提示', '来源'], solventNotes.map((sn) => [sn.drug ?? '—', sn.note ?? '—', sn.source ?? '—'])) : ''}
    ${reconciliation.length ? sect('　· 药物重整建议', ['动作', '药物', '理由'], reconciliation.map((rc) => [rc.action ?? '—', rc.drug ?? '—', rc.reason ?? '—'])) : ''}
    ${sect('4. 既往用药有效性评估', ['药物', '适应症', '评估结论', '证据（用药区间 vs 指标 / 病程趋势）', '置信'], s4)}
    ${sect('5. 不良反应排查（疑似）', ['药物', '疑似反应', '异常指标 / 依据', '可能性', '来源'], s5)}
    ${sect('6. 药师建议 · 给医生', ['建议类型', '药物', '建议说明', '依据'], s6d)}
    ${sect('　· 药师建议 · 给患者', ['药物', '注意事项'], s6p)}
    <div class="sign"><span>${reviewLine}</span><span>打印日期：${today}　药师签字：______________</span></div>
    </body></html>`;
}

/** 打印（用户可在打印对话框另存为 PDF）。弹窗被拦截返回 false。 */
export function printReviewReport(r: InpatientReviewDetail): boolean {
  const w = window.open('', '_blank');
  if (!w) return false;
  w.document.write(buildReviewReportHtml(r));
  w.document.close(); w.focus();
  setTimeout(() => w.print(), 300);
  return true;
}

/** 导出 Word(.doc)。 */
export function downloadReviewReportWord(r: InpatientReviewDetail): void {
  const blob = new Blob(['﻿', buildReviewReportHtml(r)], { type: 'application/msword' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `住院诊查报告_${r.patient_name ?? '患者'}_${new Date().toLocaleDateString('zh-CN')}.doc`;
  a.click();
  URL.revokeObjectURL(url);
}
