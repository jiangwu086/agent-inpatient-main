/**
 * Word 公文风格报告渲染器（共享）
 * - 屏幕预览：A4 仿纸 + 页眉页脚
 * - 下载 .doc：构造 Word 兼容 HTML（mso 命名空间 + TOC 字段）
 *
 * 患者详情单人报告 (PatientDetail) 和 群组执行汇总报告 (CohortRunReport) 共用。
 */
import React from 'react';

export function escapeHtml(s: string) {
  return (s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function cnNum(n: number) {
  return ['一','二','三','四','五','六','七','八','九','十',
          '十一','十二','十三','十四','十五','十六','十七','十八','十九','二十'][n - 1] ?? String(n);
}

/** 屏幕预览专用：把 `**xx**` 渲染成 <strong>xx</strong>，其它原文 */
export function MdInline({ text }: { text: string }) {
  const parts: (string | { b: string })[] = [];
  const re = /\*\*([^*]+?)\*\*/g;
  let last = 0; let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    parts.push({ b: m[1] });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts.map((p, i) => typeof p === 'string' ? <span key={i}>{p}</span> : <strong key={i}>{p.b}</strong>)}</>;
}

export type Para =
  | { type: 'text'; text: string }
  | { type: 'list'; items: string[] }
  | { type: 'sub'; title: string; body?: string };
export type Section = { title: string; paragraphs: Para[] };

/** 把 LLM Markdown 文本解析成 section[]（### N. xxx → section；- / 1. → list；其它 → text）*/
export function parseReportSections(text: string): Section[] {
  const lines = (text ?? '').split('\n').map((l) => l.trim());
  const sections: Section[] = [];
  let cur: Section | null = null;
  const startSection = (title: string) => { cur = { title, paragraphs: [] }; sections.push(cur); };
  for (const line of lines) {
    if (!line) continue;
    const mdH = line.match(/^#{1,3}\s+(.+)$/);
    if (mdH) {
      const title = mdH[1].replace(/^\d+[.\s、]+/, '').replace(/^[*_`]+|[*_`]+$/g, '').trim();
      startSection(title);
      continue;
    }
    if (line.startsWith('【') && line.endsWith('】')) {
      startSection(line.replace(/^【|】$/g, ''));
      continue;
    }
    if (!cur) startSection('执行摘要');
    if (/^[-*]\s+/.test(line)) {
      const last = cur!.paragraphs[cur!.paragraphs.length - 1];
      const item = line.replace(/^[-*]\s+/, '');
      if (last && last.type === 'list') last.items.push(item);
      else cur!.paragraphs.push({ type: 'list', items: [item] });
      continue;
    }
    if (/^[①②③④⑤⑥⑦⑧⑨⑩]/.test(line) || /^\d+[.\s)、]/.test(line)) {
      const last = cur!.paragraphs[cur!.paragraphs.length - 1];
      const item = line.replace(/^[①②③④⑤⑥⑦⑧⑨⑩]\s*/, '').replace(/^\d+[.\s)、]+\s*/, '');
      if (last && last.type === 'list') last.items.push(item);
      else cur!.paragraphs.push({ type: 'list', items: [item] });
      continue;
    }
    if (line.startsWith('>')) cur!.paragraphs.push({ type: 'text', text: line.slice(1).trim() });
    else                       cur!.paragraphs.push({ type: 'text', text: line });
  }
  return sections;
}

const PAGE_BREAK = `<br clear=all style='mso-special-character:line-break;page-break-before:always' />`;

/** 共享 Word 样式 + 头部 */
const WORD_DOC_HEAD = (title: string) => `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="UTF-8">
<title>${escapeHtml(title)}</title>
<style>
  /* 公文规范（黑白灰）·按 公文格式标准说明.docx 第 1-8 节 */
  /* 1. 页面：A4 / 边距 上下 2.6cm 左右 2.1cm */
  @page { size: A4; margin: 2.6cm 2.1cm; }

  /* 2. 正文：仿宋 小四 12pt 行距 1.5 首行缩进 2 字符 两端对齐 */
  body { font-family: "FangSong", "仿宋", "STFangsong", serif; font-size: 12pt; line-height: 1.5; color: #000; }
  p { margin: 6pt 0 0; text-indent: 2em; text-align: justify; line-height: 1.5; }
  p.no-indent { text-indent: 0; }

  /* 大标题（封面）：方正小标宋简体 一号 26pt 加粗居中 */
  h1.cover-title { font-family: "FZXiaoBiaoSong-B05S", "方正小标宋简体", "SimSun", "宋体", serif; font-size: 26pt; font-weight: bold; text-align: center; margin: 240pt 0 24pt; letter-spacing: 4pt; }
  /* 副标题：楷体 小二 18pt 居中 */
  p.cover-subtitle { font-family: "KaiTi", "楷体", "STKaiti", serif; font-size: 18pt; text-align: center; text-indent: 0; margin: 0 0 18pt; line-height: 1.6; }

  /* 一级标题：黑体 小三 15pt 加粗左对齐 段前 8pt 段后 4pt */
  h2.heading-1 { font-family: "SimHei", "黑体", sans-serif; font-size: 15pt; font-weight: bold; text-align: left; margin: 18pt 0 8pt; text-indent: 0; mso-outline-level: 1; }
  /* 患者节标题 = 一级标题 + 强制分页 */
  h2.patient-section { font-family: "SimHei", "黑体", sans-serif; font-size: 15pt; font-weight: bold; text-align: left; margin: 0 0 8pt; text-indent: 0; mso-outline-level: 1; page-break-before: always; }
  /* 分析页标题（无分页）*/
  h2.analytics-heading { font-family: "SimHei", "黑体", sans-serif; font-size: 15pt; font-weight: bold; text-align: left; margin: 0 0 12pt; text-indent: 0; mso-outline-level: 1; }

  /* 二级标题：楷体 四号 14pt 加粗左对齐 */
  h3.heading-2 { font-family: "KaiTi", "楷体", "STKaiti", serif; font-size: 14pt; font-weight: bold; text-align: left; margin: 12pt 0 6pt; text-indent: 0; mso-outline-level: 2; }
  /* 兼容旧 LLM 输出的 ### → h3，按二级标题样式 */
  h3 { font-family: "KaiTi", "楷体", "STKaiti", serif; font-size: 14pt; font-weight: bold; text-align: left; margin: 12pt 0 6pt; text-indent: 0; }

  /* 列表 */
  ol { margin: 4pt 0 4pt 2em; padding-left: 0; line-height: 1.5; }
  li { margin: 2pt 0; line-height: 1.5; }

  /* 表标题：黑体 小四 12pt 加粗居中 */
  .table-caption { font-family: "SimHei", "黑体", sans-serif; font-size: 12pt; font-weight: bold; text-align: center; margin: 14pt 0 4pt; text-indent: 0; }

  /* 公文标准表格 */
  table.gw { width: 100%; border-collapse: collapse; margin: 4pt 0; font-family: "FangSong", "仿宋", serif; font-size: 12pt; }
  table.gw th { background: #f0f0f0; border: 0.5pt solid #000; font-family: "SimHei", "黑体", sans-serif; font-weight: bold; padding: 4pt 8pt; text-align: center; vertical-align: middle; }
  table.gw td { border: 0.5pt solid #000; padding: 4pt 8pt; vertical-align: middle; }
  table.gw td.num    { text-align: right; }
  table.gw td.label  { text-align: left; }
  table.gw td.center { text-align: center; }
  table.gw tr.sum    { font-weight: bold; }

  /* 封面信息表：100% 宽（窄列会把日期挤成竖排），用 colgroup 控制列宽
     标签列 18% / 值列 32%（4 列总和 100%）*/
  table.cover-info { width: 100%; border-collapse: collapse; margin: 40pt 0 0; font-family: "FangSong", serif; font-size: 12pt; table-layout: fixed; }
  table.cover-info td { border: 0.5pt solid #000; padding: 6pt 10pt; vertical-align: middle; word-wrap: break-word; }
  table.cover-info td.tdLabel { background: #f0f0f0; font-family: "SimHei", sans-serif; font-weight: bold; text-align: center; white-space: nowrap; }
  /* 兼容旧引用 .tdLabel（无 cover-info 包装时）*/
  td.tdLabel { background: #f0f0f0; font-family: "SimHei", sans-serif; font-weight: bold; }

  /* 目录 */
  .toc-title { font-family: "SimHei", "黑体", sans-serif; font-size: 15pt; font-weight: bold; text-align: center; margin: 0 0 16pt; text-indent: 0; }
  .toc-item  { display: flex; text-indent: 0; margin: 4pt 0; font-size: 12pt; font-family: "FangSong", serif; }
  .toc-leader { flex: 1; border-bottom: 0.5pt dotted #000; margin: 0 4pt; transform: translateY(-3pt); }

  /* 落款：右对齐 仿宋 小四 12pt 分两行 */
  .sign { margin-top: 36pt; text-align: right; font-family: "FangSong", serif; font-size: 12pt; line-height: 1.8; text-indent: 0; }

  /* 强调：仅加粗，不变色（黑白灰原则）*/
  strong { font-weight: bold; color: #000; }
</style>
<!--[if gte mso 9]><xml>
<w:WordDocument>
  <w:View>Print</w:View>
  <w:Zoom>100</w:Zoom>
  <w:DoNotOptimizeForBrowser/>
</w:WordDocument>
</xml><![endif]-->
</head>
<body>`;

// 把 markdown 装饰转 Word HTML：先 escape（避免 < > 等被解释），再把 **xx** / __xx__ 还原为 <strong>
function mdBold(s: string) {
  return escapeHtml(s)
    .replace(/\*\*([^*]+?)\*\*/g, '<strong>$1</strong>')
    .replace(/__([^_]+?)__/g, '<strong>$1</strong>');
}

function sectionsToBody(sections: Section[], heading: 'heading-1' | 'patient-section' = 'heading-1', startIdx = 1) {
  return sections.map((s, i) => {
    let subIdx = 0;
    const ps = s.paragraphs.map((p) => {
      if (p.type === 'list') {
        return '<ol>' + p.items.map((it) => `<li>${mdBold(it)}</li>`).join('') + '</ol>';
      }
      if (p.type === 'sub') {
        subIdx++;
        return `<h3 class="heading-2">（${cnNum(subIdx)}）${mdBold(p.title)}</h3>` + (p.body ? `<p>${mdBold(p.body)}</p>` : '');
      }
      return `<p>${mdBold(p.text)}</p>`;
    }).join('');
    const num = heading === 'patient-section' ? '' : `${cnNum(i + startIdx)}、`;
    return `<h2 class="${heading}">${num}${escapeHtml(s.title)}</h2>${ps}`;
  }).join('');
}

/** 患者单人报告 .doc（PatientDetail 用）*/
export function buildPatientWordHtml({
  title, reportNo, dateCN, patient, agentName, agentCategory, sections, hospitalName,
}: {
  title: string; reportNo: string; dateCN: string;
  patient: any; agentName: string; agentCategory: string;
  sections: Section[]; hospitalName: string;
}) {
  void reportNo;
  const tocItems = sections.map((s, i) => `
    <p class="MsoToc1 toc-item">
      <span>${cnNum(i + 1)}、${escapeHtml(s.title)}</span>
      <span class="toc-leader"></span>
      <span>${i + 3}</span>
    </p>`).join('');
  return WORD_DOC_HEAD(title) + `
<!-- 封面：仅主标题/副标题/信息表 + 落款 -->
<h1 class="cover-title">${escapeHtml(title)}</h1>
<p class="cover-subtitle">（${escapeHtml(agentCategory)} · ${escapeHtml(agentName)}）</p>
<table class="cover-info">
  <colgroup>
    <col style="width: 18%;" />
    <col style="width: 32%;" />
    <col style="width: 18%;" />
    <col style="width: 32%;" />
  </colgroup>
  <tr><td class="tdLabel">患者姓名</td><td>${escapeHtml(patient.name)}</td><td class="tdLabel">性别 / 年龄</td><td>${patient.gender === 'male' ? '男' : '女'} / ${patient.age} 岁</td></tr>
  <tr><td class="tdLabel">住院号</td><td>${escapeHtml(patient.mrn)}</td><td class="tdLabel">床位</td><td>${escapeHtml(patient.bedNo)}</td></tr>
  <tr><td class="tdLabel">科室</td><td>${escapeHtml(patient.deptName)}</td><td class="tdLabel">主治医师</td><td>${escapeHtml(patient.attendingPhysician ?? '—')}</td></tr>
  <tr><td class="tdLabel">主要诊断</td><td colspan="3">${escapeHtml(patient.primaryDiagnosis)}</td></tr>
</table>
<div class="sign" style="margin-top: 80pt;">
  <div>${escapeHtml(hospitalName)}</div>
  <div>${escapeHtml(dateCN)}</div>
</div>
${PAGE_BREAK}
<!-- 目录 -->
<p class="toc-title">目　　录</p>
${tocItems}
${PAGE_BREAK}
<!-- 正文（落款在封面已出现，此处不再重复，避免占用孤立的尾页）-->
${sectionsToBody(sections, 'heading-1', 1)}
</body></html>`;
}

/** 群组执行汇总报告 .doc（CohortRunReport 用）—— 一份大 Word 覆盖所有成员 */
export function buildCohortWordHtml({
  cohortName, agentName, agentCategory,
  batchNo, dateCN, hospitalName,
  membersTotal, success, failed, attention,
  analytics,
  members,
}: {
  cohortName: string; agentName: string; agentCategory: string;
  batchNo: string; dateCN: string; hospitalName: string;
  membersTotal: number; success: number; failed: number; attention: number;
  /** 聚合统计（可选）— 如果传，会在封面后插入"批次汇总分析"页 */
  analytics?: {
    withLlm: number; totalReviews: number; avgDurationMs: number;
    riskHigh: number; riskMedium: number; riskLow: number; riskNormal: number;
    topCategories: Array<[string, number]>;
    topRedFlags:   Array<[string, number]>;
    deptDistribution: Array<[string, number]>;
  };
  members: Array<{
    name: string; mrn?: string; status: string;
    llmContent?: string; createdReviewCount?: number | null; errorMessage?: string;
  }>;
}) {
  const title = `${cohortName} · ${agentName} 群组执行报告`;
  const tocItems = members.map((m, i) => `
    <p class="MsoToc1 toc-item">
      <span>${cnNum(i + 1)}、${escapeHtml(m.name)} ${m.mrn ? `(${escapeHtml(m.mrn)})` : ''}</span>
      <span class="toc-leader"></span>
      <span>${i + 3}</span>
    </p>`).join('');

  const body = members.map((m, i) => {
    let inner: string;
    if (m.llmContent) {
      inner = sectionsToBody(parseReportSections(m.llmContent), 'heading-1', 1);
    } else if (m.createdReviewCount != null) {
      inner = `<p>本次执行为审方型智能体，生成了 <strong>${m.createdReviewCount}</strong> 条审方建议，详情见处方审核页面。</p>`;
    } else if (m.errorMessage) {
      inner = `<p>执行失败：${escapeHtml(m.errorMessage)}</p>`;
    } else {
      inner = `<p>本次执行无文本输出。</p>`;
    }
    return `<h2 class="patient-section">${cnNum(i + 1)}、${escapeHtml(m.name)}${m.mrn ? `（${escapeHtml(m.mrn)}）` : ''}</h2>${inner}`;
  }).join('');

  // ── 批次汇总分析（公文规范：黑白灰，表格呈现）──
  const pct = (n: number) => membersTotal === 0 ? 0 : Math.round((n / membersTotal) * 1000) / 10;
  const memCount = members.length || 1;
  const analyticsBlock = analytics ? `
<h2 class="heading-1">一、执行情况总览</h2>
<p class="table-caption">表 1  执行结果统计</p>
<table class="gw">
  <thead><tr><th>指标</th><th>数值</th><th>占比</th></tr></thead>
  <tbody>
    <tr><td class="label">成员总数</td><td class="num">${membersTotal}</td><td class="num">100%</td></tr>
    <tr><td class="label">完成</td><td class="num">${success}</td><td class="num">${pct(success)}%</td></tr>
    <tr><td class="label">失败</td><td class="num">${failed}</td><td class="num">${pct(failed)}%</td></tr>
    <tr><td class="label">需关注</td><td class="num">${attention}</td><td class="num">${pct(attention)}%</td></tr>
    <tr><td class="label">有文本输出</td><td class="num">${analytics.withLlm}</td><td class="num">${pct(analytics.withLlm)}%</td></tr>
    <tr class="sum"><td class="label">累计审方建议</td><td class="num">${analytics.totalReviews}</td><td class="num">—</td></tr>
    <tr><td class="label">平均执行时长（毫秒）</td><td class="num">${analytics.avgDurationMs.toLocaleString()}</td><td class="num">—</td></tr>
  </tbody>
</table>

<h2 class="heading-1">二、成员风险分布</h2>
<p class="table-caption">表 2  成员风险分布（按 AI 摘要 riskLevel）</p>
<table class="gw">
  <thead><tr><th>风险等级</th><th>人数</th><th>占比</th></tr></thead>
  <tbody>
    <tr><td class="label">高危</td><td class="num">${analytics.riskHigh}</td><td class="num">${memCount === 0 ? 0 : Math.round(analytics.riskHigh/memCount*1000)/10}%</td></tr>
    <tr><td class="label">中危</td><td class="num">${analytics.riskMedium}</td><td class="num">${memCount === 0 ? 0 : Math.round(analytics.riskMedium/memCount*1000)/10}%</td></tr>
    <tr><td class="label">关注</td><td class="num">${analytics.riskLow}</td><td class="num">${memCount === 0 ? 0 : Math.round(analytics.riskLow/memCount*1000)/10}%</td></tr>
    <tr><td class="label">正常</td><td class="num">${analytics.riskNormal}</td><td class="num">${memCount === 0 ? 0 : Math.round(analytics.riskNormal/memCount*1000)/10}%</td></tr>
    <tr class="sum"><td class="label">合计</td><td class="num">${analytics.riskHigh + analytics.riskMedium + analytics.riskLow + analytics.riskNormal}</td><td class="num">100%</td></tr>
  </tbody>
</table>

${analytics.topCategories.length > 0 ? `
<h2 class="heading-1">三、共性问题分类</h2>
<p class="table-caption">表 3  共性问题分类（AI 摘要 categories 词频）</p>
<table class="gw">
  <thead><tr><th>问题类别</th><th>命中人数</th><th>占比</th></tr></thead>
  <tbody>
    ${analytics.topCategories.map(([c, n]) => `<tr><td class="label">${escapeHtml(c)}</td><td class="num">${n}</td><td class="num">${Math.round(n/memCount*1000)/10}%</td></tr>`).join('')}
  </tbody>
</table>` : ''}

${analytics.topRedFlags.length > 0 ? `
<h2 class="heading-1">四、高频 Red Flag</h2>
<p class="table-caption">表 4  高频 Red Flag（按短句词频 Top ${analytics.topRedFlags.length}）</p>
<table class="gw">
  <thead><tr><th>序号</th><th>Red Flag 描述</th><th>命中人数</th></tr></thead>
  <tbody>
    ${analytics.topRedFlags.map(([f, n], i) => `<tr><td class="center">${i + 1}</td><td class="label">${escapeHtml(f)}</td><td class="num">${n}</td></tr>`).join('')}
  </tbody>
</table>` : ''}

${analytics.deptDistribution.length > 0 ? `
<h2 class="heading-1">五、科室分布</h2>
<p class="table-caption">表 5  成员所在科室分布</p>
<table class="gw">
  <thead><tr><th>科室</th><th>成员数</th><th>占比</th></tr></thead>
  <tbody>
    ${analytics.deptDistribution.map(([d, n]) => `<tr><td class="label">${escapeHtml(d)}</td><td class="num">${n}</td><td class="num">${Math.round(n/memCount*1000)/10}%</td></tr>`).join('')}
  </tbody>
</table>` : ''}

<h2 class="heading-1">六、综合结论</h2>
<p>
  本批次共对 <strong>${membersTotal}</strong> 名成员触发执行，
  完成率 <strong>${pct(success)}%</strong>${failed > 0 ? `，失败 <strong>${failed}</strong> 人` : ''}${analytics.totalReviews > 0 ? `，共生成 <strong>${analytics.totalReviews}</strong> 条审方建议` : ''}${analytics.riskHigh > 0 ? `，含 <strong>${analytics.riskHigh}</strong> 名高危成员需重点关注` : ''}${analytics.topCategories[0] ? `。共性问题集中在 <strong>${escapeHtml(analytics.topCategories[0][0])}</strong>（${analytics.topCategories[0][1]} 例）` : ''}。
</p>` : '';

  return WORD_DOC_HEAD(title) + `
<!-- 第 1 页：封面（无页眉无页码）-->
<h1 class="cover-title">${escapeHtml(cohortName)}</h1>
<p class="cover-subtitle">（${escapeHtml(agentCategory)} · ${escapeHtml(agentName)}）</p><p class="cover-subtitle" style="font-size:14pt;">群组执行汇总报告</p>
<table class="cover-info">
  <colgroup>
    <col style="width: 18%;" />
    <col style="width: 32%;" />
    <col style="width: 18%;" />
    <col style="width: 32%;" />
  </colgroup>
  <tr><td class="tdLabel">批次编号</td><td>${escapeHtml(batchNo)}</td><td class="tdLabel">触发时间</td><td>${escapeHtml(dateCN)}</td></tr>
  <tr><td class="tdLabel">成员总数</td><td>${membersTotal}</td><td class="tdLabel">完成 / 失败 / 需关注</td><td>${success} / ${failed} / ${attention}</td></tr>
  <tr><td class="tdLabel">智能体</td><td colspan="3">${escapeHtml(agentName)}（${escapeHtml(agentCategory)}）</td></tr>
</table>
<div class="sign" style="margin-top: 80pt;">
  <div>${escapeHtml(hospitalName)}</div>
  <div>${escapeHtml(dateCN)}</div>
</div>
${PAGE_BREAK}

<!-- 第 2 页起：批次汇总分析（公文表格）-->
${analyticsBlock}
${analyticsBlock ? PAGE_BREAK : ''}

<!-- 目录 -->
<p class="toc-title">目　　录</p>
${tocItems}

<!-- 正文：每位成员一节（h2.patient-section 自带 page-break-before，所以这里不再额外加 PAGE_BREAK，
     否则会和 patient-section 的 page-break-before 叠加，目录后多空一页）-->
${body}

</body></html>`;
}

/** 触发下载 .doc */
export function downloadWordDoc(html: string, filename: string) {
  const blob = new Blob(['﻿' + html], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.doc') ? filename : filename + '.doc';
  a.click();
  URL.revokeObjectURL(url);
}
