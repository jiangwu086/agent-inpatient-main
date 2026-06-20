import { Button, Space, Tag, Pagination, message } from 'antd';
import { useState } from 'react';
import { ArrowLeftOutlined, ReloadOutlined, DownloadOutlined, FileTextOutlined } from '@ant-design/icons';
import { useParams, useNavigate } from 'react-router-dom';
import { useApiQuery } from '@/hooks/useApi';
import { cohortApi } from '@/api/cohort';
import { useHideChromeOnMount } from '@/stores/ui';
import { EmptyState } from '@/components/EmptyState';
import { currentHospital } from '@/mock';
import {
  buildCohortWordHtml, downloadWordDoc, parseReportSections, MdInline, cnNum,
} from '@/lib/word-report';

/**
 * 群组 × 单次智能体执行 总报告 —— Word 公文风格
 * 路由：/cohorts/:cohortId/runs/:runId
 */
export default function CohortRunReport() {
  useHideChromeOnMount();
  const { cohortId, runId } = useParams<{ cohortId: string; runId: string }>();
  const navigate = useNavigate();

  const valid = !!cohortId && !!runId;
  const { data, isLoading, refetch } = useApiQuery(
    ['cohort', cohortId, 'run-report', runId],
    () => cohortApi.runReport(cohortId!, runId!),
    { enabled: valid },
  );

  if (!valid) return null;
  if (isLoading) {
    return <div style={{ padding: 40, textAlign: 'center', color: '#a1a1aa' }}>加载报告中…</div>;
  }
  const report = data ?? { run: {}, items: [] };
  const run: any = report.run ?? {};
  const items = report.items ?? [];

  const fmtTime = (s?: string) => {
    if (!s) return '—';
    const d = new Date(s);
    return isNaN(d.getTime()) ? '—' : d.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  };
  const fmtDateCN = (s?: string) => {
    if (!s) return '';
    const d = new Date(s);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' });
  };

  const cohortName = run.cohortName ?? (run as any).cohortName ?? '—';
  const agentName = run.agentName ?? '智能体';
  const agentCategory = run.agentCategory ?? '—';
  const triggeredAt = run.triggeredAt;
  const dateStr = (triggeredAt ?? new Date().toISOString()).slice(0, 10).replace(/-/g, '');
  const filename = `${agentName}_群组报告_${dateStr}.doc`;

  // 1️⃣ 一键下载 Word .doc — 包含批次汇总分析（聚合统计 + 共性问题 + 高频 Red Flag）
  const downloadDoc = () => {
    const summaries = items
      .map((it: any) => { try { return JSON.parse(it.summaryJson || 'null'); } catch { return null; } })
      .filter(Boolean);

    // 共性问题分类词频
    const catFreq: Record<string, number> = {};
    summaries.forEach((s: any) => (s.categories ?? []).forEach((c: string) => { catFreq[c] = (catFreq[c] || 0) + 1; }));
    const topCats: Array<[string, number]> = Object.entries(catFreq).sort((a, b) => b[1] - a[1]).slice(0, 6);

    // 高频 Red Flag 词频
    const flagFreq: Record<string, number> = {};
    summaries.forEach((s: any) => (s.redFlags ?? []).forEach((f: string) => {
      const k = (f || '').trim().slice(0, 60);
      if (k) flagFreq[k] = (flagFreq[k] || 0) + 1;
    }));
    const topFlags: Array<[string, number]> = Object.entries(flagFreq).sort((a, b) => b[1] - a[1]).slice(0, 8);

    // 科室分布
    const deptCount: Record<string, number> = {};
    items.forEach((i: any) => {
      const d = i.deptName || '—';
      deptCount[d] = (deptCount[d] || 0) + 1;
    });
    const deptDistribution: Array<[string, number]> = Object.entries(deptCount).sort((a, b) => b[1] - a[1]);

    // 风险（优先 AI summary，否则 cdr_patient_ext）
    const aiRiskCount = (lvl: string) => summaries.filter((s: any) => s.riskLevel === lvl).length;
    const risk = summaries.length > 0 ? {
      high: aiRiskCount('high'),     medium: aiRiskCount('medium'),
      low:  aiRiskCount('low'),       normal: aiRiskCount('normal'),
    } : {
      high:   items.filter((i: any) => i.riskLevel === 'high').length,
      medium: items.filter((i: any) => i.riskLevel === 'medium').length,
      low:    items.filter((i: any) => i.riskLevel === 'low').length,
      normal: items.filter((i: any) => !i.riskLevel || i.riskLevel === 'normal').length,
    };

    const durations = items.map((i: any) => i.durationMs).filter((d) => d != null && d > 0);
    const avgMs = durations.length > 0 ? Math.round(durations.reduce((s, d) => s + d, 0) / durations.length) : 0;
    const totalReviews = items.reduce((s: number, i: any) => s + (i.createdReviewCount || 0), 0);
    const withLlm = items.filter((i: any) => !!i.llmContent).length;

    const html = buildCohortWordHtml({
      cohortName,
      agentName,
      agentCategory,
      batchNo: `BATCH-${run.id ?? runId}`,
      dateCN: fmtDateCN(triggeredAt),
      hospitalName: currentHospital.name,
      membersTotal: run.membersTotal ?? items.length,
      success: run.successCount ?? items.filter((i) => i.status === 'done').length,
      failed: run.failedCount ?? items.filter((i) => i.status === 'failed').length,
      attention: run.attentionCount ?? 0,
      analytics: {
        withLlm,
        totalReviews,
        avgDurationMs: avgMs,
        riskHigh: risk.high, riskMedium: risk.medium, riskLow: risk.low, riskNormal: risk.normal,
        topCategories: topCats,
        topRedFlags: topFlags,
        deptDistribution,
      },
      members: items.map((it) => ({
        name: it.patientName,
        mrn: it.mrn,
        status: it.status,
        llmContent: it.llmContent,
        createdReviewCount: it.createdReviewCount,
        errorMessage: it.errorMessage,
      })),
    });
    downloadWordDoc(html, filename);
  };

  // 2️⃣ 复制纯文本
  const copyAll = () => {
    const text = items.map((it) => {
      const head = `## ${it.patientName ?? '?'}（${it.mrn ?? '?'}）`;
      const body = it.llmContent ? it.llmContent
        : it.createdReviewCount != null ? `生成 ${it.createdReviewCount} 条审方建议`
        : it.errorMessage ? `失败：${it.errorMessage}` : '（无文本输出）';
      return `${head}\n\n${body}\n`;
    }).join('\n---\n\n');
    navigator.clipboard.writeText(`# ${cohortName} · ${agentName} 群组执行报告\n\n` + text);
    message.success('已复制到剪贴板');
  };

  const statusTag = (s: string) => {
    const map: Record<string, { color: string; text: string }> = {
      done:     { color: 'green',  text: '完成' },
      running:  { color: 'blue',   text: '执行中' },
      pending:  { color: 'gold',   text: '排队中' },
      failed:   { color: 'red',    text: '失败' },
      skipped:  { color: 'default', text: '跳过' },
      attention:{ color: 'orange', text: '需关注' },
    };
    const m = map[s] ?? { color: 'default', text: s };
    return <Tag color={m.color}>{m.text}</Tag>;
  };

  return (
    <div style={{ margin: -24, height: '100vh', display: 'flex', flexDirection: 'column', background: '#e5e7eb' }}>
      {/* 顶部工具栏 */}
      <div style={{
        flexShrink: 0, padding: '10px 16px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        background: '#ffffff', boxShadow: '0 1px 0 rgba(15,23,42,0.04)', gap: 16,
      }}>
        <Space size={10}>
          <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)} />
          <FileTextOutlined style={{ color: '#71717a' }} />
          <span style={{ fontSize: 13, color: '#0f172a' }}>
            <strong>{filename}</strong>
            <span style={{ marginLeft: 8, color: '#a1a1aa', fontSize: 11 }}>
              批次 #{run.id ?? runId} · {fmtTime(triggeredAt)} · 共 {run.membersTotal ?? items.length} 人 / 完成 {run.successCount ?? 0} / 失败 {run.failedCount ?? 0}
            </span>
          </span>
        </Space>
        <Space size={6}>
          <Button size="small" icon={<ReloadOutlined />} onClick={() => refetch()}>刷新</Button>
          <Button size="small" onClick={copyAll}>复制纯文本</Button>
          <Button size="small" type="primary" icon={<DownloadOutlined />} onClick={downloadDoc}>下载 .doc</Button>
        </Space>
      </div>

      {/* Word 公文风格预览 */}
      {items.length === 0 ? (
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <EmptyState icon="inbox" title="本次执行无成员明细" />
        </div>
      ) : (
        <div style={{ flex: 1, overflowY: 'auto', padding: 24 }}>
          {/* ========== 第 1 页：封面 ========== */}
          <PaperPage pageNo={1} hospitalName={currentHospital.name} batchNo={`BATCH-${run.id ?? runId}`}>
            <div style={{ display: 'flex', flexDirection: 'column', height: '100%', justifyContent: 'space-between' }}>
              <div>
                <h1 style={{
                  margin: '120px 0 0', fontFamily: '"SimHei", "黑体", sans-serif',
                  fontSize: '28pt', fontWeight: 700, textAlign: 'center', letterSpacing: '8px', lineHeight: 1.5,
                }}>{cohortName}</h1>
                <div style={{ textAlign: 'center', fontSize: '13pt', marginTop: 16 }}>
                  （{agentCategory} · {agentName}）
                </div>
                <div style={{ textAlign: 'center', fontSize: '11pt', color: '#444', marginTop: 6 }}>
                  群组执行汇总报告
                </div>
                <table style={{ width: '70%', margin: '80px auto 0', borderCollapse: 'collapse', fontSize: '12pt' }}>
                  <tbody>
                    <tr>
                      <td style={tdLabel}>批次编号</td>
                      <td style={tdVal}>BATCH-{run.id ?? runId}</td>
                      <td style={tdLabel}>触发时间</td>
                      <td style={tdVal}>{fmtTime(triggeredAt)}</td>
                    </tr>
                    <tr>
                      <td style={tdLabel}>成员总数</td>
                      <td style={tdVal}>{run.membersTotal ?? items.length} 人</td>
                      <td style={tdLabel}>完成 / 失败 / 需关注</td>
                      <td style={tdVal}>{run.successCount ?? 0} / {run.failedCount ?? 0} / {run.attentionCount ?? 0}</td>
                    </tr>
                    <tr>
                      <td style={tdLabel}>智能体</td>
                      <td style={tdVal} colSpan={3}>{agentName}（{agentCategory}）</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div style={{ textAlign: 'center', fontSize: '12pt' }}>
                <div style={{ marginBottom: 6 }}>{currentHospital.name}</div>
                <div>{fmtDateCN(triggeredAt)}</div>
              </div>
            </div>
          </PaperPage>

          {/* ========== 第 1.5 页：批次汇总分析 ========== */}
          <PaperPage pageNo={2} hospitalName={currentHospital.name} batchNo={`BATCH-${run.id ?? runId}`}>
            <BatchAnalysis items={items} run={run} />
          </PaperPage>

          {/* ========== 第 3 页：目录 ========== */}
          <PaperPage pageNo={3} hospitalName={currentHospital.name} batchNo={`BATCH-${run.id ?? runId}`}>
            <h2 style={{
              margin: '0 0 32px', fontFamily: '"SimHei", "黑体", sans-serif',
              fontSize: '20pt', fontWeight: 700, textAlign: 'center', letterSpacing: '12px',
            }}>目　　录</h2>
            {items.map((it, i) => (
              <div key={it.id} style={{
                display: 'flex', alignItems: 'baseline', padding: '6px 0', fontSize: '13pt',
                cursor: 'pointer',
              }} onClick={() => navigate(`/patients/${(it as any).patientId}`)}>
                <span style={{ minWidth: 200 }}>
                  {cnNum(i + 1)}、{it.patientName}
                  <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#444', marginLeft: 6 }}>{it.mrn}</span>
                  <span style={{ marginLeft: 8 }}>{statusTag(it.status)}</span>
                </span>
                <span style={{ flex: 1, margin: '0 6px', borderBottom: '1px dotted #000', transform: 'translateY(-3px)' }} />
                <span style={{ fontFamily: "'JetBrains Mono'" }}>{i + 3}</span>
              </div>
            ))}
            <div style={{ marginTop: 40, fontSize: '11pt', color: '#444', lineHeight: 1.8 }}>
              本报告由 AI 自动生成，含 <strong>{items.length}</strong> 名群组成员的执行结果。
              点击成员可跳转到对应患者档案。每位成员的完整 AI 评估见正文第 3 页起。
            </div>
          </PaperPage>

          {/* ========== 第 4 页起：每位患者一节 — 分页加载，避免 200 人一次性 DOM 卡死 ========== */}
          <MemberPagesPaged
            items={items}
            run={run}
            hospitalName={currentHospital.name}
            batchNo={`BATCH-${run.id ?? runId}`}
            statusTag={statusTag}
            fmtTime={fmtTime}
            navigate={navigate}
          />
          {/* 旧版（一次性渲染所有人），保留模板供需要打印全部时启用 — 默认禁用 */}
          {false && items.map((it, idx) => (
            <PaperPage key={it.id} pageNo={4 + idx} hospitalName={currentHospital.name} batchNo={`BATCH-${run.id ?? runId}`}>
              <div style={{
                paddingBottom: 8, marginBottom: 16, borderBottom: '2px solid #000',
                display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap',
              }}>
                <h2 style={{
                  margin: 0, fontFamily: '"SimHei", "黑体", sans-serif',
                  fontSize: '16pt', fontWeight: 700,
                }}>{cnNum(idx + 1)}、{it.patientName}</h2>
                <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#444' }}>{it.mrn}</span>
                <span>{statusTag(it.status)}</span>
                <span style={{ marginLeft: 'auto', fontSize: 11, color: '#444' }}>
                  {fmtTime(it.startedAt)} → {fmtTime(it.finishedAt)}
                </span>
              </div>

              {it.llmContent ? (
                <MemberSections content={it.llmContent} />
              ) : it.createdReviewCount != null ? (
                <p style={pStyle}>
                  本次执行为审方型智能体，生成了 <strong>{it.createdReviewCount}</strong> 条审方建议，
                  详情请到「处方审核」页面查看。
                </p>
              ) : it.errorMessage ? (
                <p style={{ ...pStyle, color: '#c00' }}>执行失败：{it.errorMessage}</p>
              ) : (
                <p style={{ ...pStyle, color: '#888' }}>本次执行无文本输出。</p>
              )}
            </PaperPage>
          ))}
        </div>
      )}
    </div>
  );
}

/** A4 仿纸（屏幕预览，复用患者详情的样式）*/
function PaperPage({ pageNo, hospitalName, batchNo, children }: {
  pageNo: number; hospitalName: string; batchNo: string; children: React.ReactNode;
}) {
  return (
    <div style={{
      width: '100%', maxWidth: 720, margin: '0 auto 24px',
      background: '#ffffff', boxShadow: '0 2px 12px rgba(15, 23, 42, 0.12)',
      padding: '56px 64px', minHeight: 920,
      fontFamily: '"SimSun", "宋体", "Songti SC", "STSong", serif',
      color: '#000000', fontSize: '12pt', lineHeight: 1.75,
      display: 'flex', flexDirection: 'column',
    }}>
      <div style={{
        paddingBottom: 6, marginBottom: 24,
        borderBottom: '1px solid #000000',
        display: 'flex', justifyContent: 'space-between', fontSize: '9pt',
      }}>
        <span>{hospitalName}</span>
        <span>批次编号　{batchNo}</span>
      </div>
      <div style={{ flex: 1 }}>{children}</div>
      <div style={{
        marginTop: 28, paddingTop: 6, borderTop: '1px solid #000000',
        display: 'flex', justifyContent: 'space-between', fontSize: '9pt',
      }}>
        <span>本报告由 AI 自动生成，仅供药师审核参考</span>
        <span>— {pageNo} —</span>
      </div>
    </div>
  );
}

/** 单成员 LLM 内容渲染为多 section + markdown 加粗 */
function MemberSections({ content }: { content: string }) {
  const sections = parseReportSections(content);
  if (sections.length === 0) {
    return <p style={pStyle}><MdInline text={content} /></p>;
  }
  return (
    <>
      {sections.map((s, i) => (
        <div key={i} style={{ marginBottom: 14 }}>
          <h3 style={{
            margin: '8px 0 6px', fontFamily: '"SimHei", "黑体", sans-serif',
            fontSize: '13pt', fontWeight: 700,
          }}>（{cnNum(i + 1)}）{s.title}</h3>
          {s.paragraphs.map((p, j) => {
            if (p.type === 'list') {
              return (
                <ol key={j} style={{ margin: '4px 0 4px 1.8em' }}>
                  {p.items.map((it, k) => (
                    <li key={k} style={{ marginBottom: 4 }}><MdInline text={it} /></li>
                  ))}
                </ol>
              );
            }
            if (p.type === 'sub') {
              return (
                <div key={j} style={{ margin: '6px 0' }}>
                  <h4 style={{ margin: '0 0 4px', fontSize: '12pt', fontWeight: 700 }}>
                    <MdInline text={p.title} />
                  </h4>
                  {p.body && <p style={pStyle}><MdInline text={p.body} /></p>}
                </div>
              );
            }
            return <p key={j} style={pStyle}><MdInline text={p.text} /></p>;
          })}
        </div>
      ))}
    </>
  );
}

const pStyle: React.CSSProperties = { margin: '6px 0', textIndent: '2em', textAlign: 'justify' };
const memberH3: React.CSSProperties = {
  margin: '14px 0 8px',
  fontFamily: '"SimHei", "黑体", sans-serif',
  fontSize: '13pt',
  fontWeight: 700,
};
const tdLabel: React.CSSProperties = { border: '1px solid #000', padding: '6px 10px', background: '#f4f4f5', width: '22%', fontWeight: 700 };
const tdVal:   React.CSSProperties = { border: '1px solid #000', padding: '6px 10px' };

/** 解析单人 summary JSON（字符串 → 对象）*/
function parseSummary(s: any): { riskLevel?: string; redFlags?: string[]; topRecs?: string[]; categories?: string[] } | null {
  if (!s) return null;
  try { return typeof s === 'string' ? JSON.parse(s) : s; } catch { return null; }
}

/** 批次汇总分析 — 完成率/失败率/风险分布/产出统计 + AI 摘要聚合 */
function BatchAnalysis({ items, run }: { items: any[]; run: any }) {
  const total = items.length;
  const done = items.filter((i) => i.status === 'done').length;
  const failed = items.filter((i) => i.status === 'failed').length;
  const attention = items.filter((i) => i.status === 'attention').length;
  const skipped = items.filter((i) => i.status === 'skipped').length;
  const withLlm = items.filter((i) => !!i.llmContent).length;
  const reviewItems = items.filter((i) => i.createdReviewCount != null && i.createdReviewCount > 0);
  const totalReviews = reviewItems.reduce((s, i) => s + (i.createdReviewCount || 0), 0);

  // 解析每人 SUMMARY JSON（agent prompt 强制 LLM 末尾输出的结构化摘要）
  const summaries = items.map((i) => parseSummary(i.summaryJson)).filter(Boolean) as Array<{
    riskLevel?: string; redFlags?: string[]; topRecs?: string[]; categories?: string[];
  }>;

  // 风险分布 — 优先 AI summary，回退 cdr_patient_ext.risk_level
  const aiRiskCount = (lvl: string) => summaries.filter((s) => s.riskLevel === lvl).length;
  const risk = summaries.length > 0 ? {
    high:   aiRiskCount('high'),
    medium: aiRiskCount('medium'),
    low:    aiRiskCount('low'),
    normal: aiRiskCount('normal'),
  } : {
    high:   items.filter((i) => i.riskLevel === 'high').length,
    medium: items.filter((i) => i.riskLevel === 'medium').length,
    low:    items.filter((i) => i.riskLevel === 'low').length,
    normal: items.filter((i) => !i.riskLevel || i.riskLevel === 'normal').length,
  };

  // 共性问题 top N（按 categories + redFlags 词频）
  const catFreq: Record<string, number> = {};
  summaries.forEach((s) => (s.categories ?? []).forEach((c) => { catFreq[c] = (catFreq[c] || 0) + 1; }));
  const topCats = Object.entries(catFreq).sort((a, b) => b[1] - a[1]).slice(0, 6);

  const flagFreq: Record<string, number> = {};
  summaries.forEach((s) => (s.redFlags ?? []).forEach((f) => {
    const key = (f || '').trim().slice(0, 40);
    if (key) flagFreq[key] = (flagFreq[key] || 0) + 1;
  }));
  const topFlags = Object.entries(flagFreq).sort((a, b) => b[1] - a[1]).slice(0, 6);

  // 科室分布
  const deptCount: Record<string, number> = {};
  items.forEach((i) => {
    const d = i.deptName || '—';
    deptCount[d] = (deptCount[d] || 0) + 1;
  });
  const depts = Object.entries(deptCount).sort((a, b) => b[1] - a[1]);

  // 平均时长
  const durations = items.map((i) => i.durationMs).filter((d) => d != null && d > 0);
  const avgMs = durations.length > 0 ? Math.round(durations.reduce((s, d) => s + d, 0) / durations.length) : 0;
  const totalDurMs = run.durationMs ?? durations.reduce((s, d) => s + d, 0);

  const pct = (n: number) => total === 0 ? 0 : Math.round((n / total) * 1000) / 10;

  return (
    <div>
      <h2 style={{
        margin: '0 0 24px',
        fontFamily: '"SimHei", "黑体", sans-serif',
        fontSize: '18pt', fontWeight: 700, textAlign: 'center', letterSpacing: '8px',
      }}>批次汇总分析</h2>

      {/* 核心指标 4 卡片 */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 8, marginBottom: 18 }}>
        <StatCard label="成员总数" value={total} suffix="人" color="#0f172a" />
        <StatCard label="完成率"   value={pct(done)} suffix="%" color="#16a34a" sub={`${done} / ${total}`} />
        <StatCard label="失败率"   value={pct(failed)} suffix="%" color={failed > 0 ? '#dc2626' : '#a1a1aa'} sub={`${failed} / ${total}`} />
        <StatCard label="文本输出率" value={pct(withLlm)} suffix="%" color="#2563eb" sub={`${withLlm} / ${total}`} />
      </div>

      {/* 状态分布 + 风险分布 */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 18 }}>
        <DistroBlock title="执行状态" rows={[
          { label: '完成',    value: done,      color: '#16a34a', total },
          { label: '失败',    value: failed,    color: '#dc2626', total },
          { label: '需关注',  value: attention, color: '#d97706', total },
          { label: '跳过',    value: skipped,   color: '#a1a1aa', total },
        ]} />
        <DistroBlock title="成员风险分布" rows={[
          { label: '高危', value: risk.high,   color: '#dc2626', total },
          { label: '中危', value: risk.medium, color: '#d97706', total },
          { label: '关注', value: risk.low,    color: '#2563eb', total },
          { label: '正常', value: risk.normal, color: '#16a34a', total },
        ]} />
      </div>

      {/* 科室分布 + 产出统计 */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 18 }}>
        <DistroBlock title="科室分布" rows={depts.map(([d, n]) => ({
          label: d, value: n, color: '#2563eb', total,
        }))} emptyText="无科室信息" />
        <div style={{ background: '#fafaf9', padding: '12px 14px', borderRadius: 6 }}>
          <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 10 }}>产出统计</div>
          <KV label="生成审方建议总数"  value={`${totalReviews} 条`}      strong />
          <KV label="出审方意见的成员"  value={`${reviewItems.length} 人`} />
          <KV label="平均执行时长"      value={`${avgMs} ms`}            />
          <KV label="本批次总耗时"      value={`${(totalDurMs/1000).toFixed(1)} 秒`} />
        </div>
      </div>

      {/* AI 摘要聚合：共性问题 + 高频 redFlag（200 人也只看 2 屏聚合数字，不用读全文）*/}
      {summaries.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 18 }}>
          {topCats.length > 0 && (
            <DistroBlock title="共性问题分类（AI 摘要）" rows={topCats.map(([c, n]) => ({
              label: c, value: n, color: '#7c3aed', total: summaries.length,
            }))} />
          )}
          {topFlags.length > 0 && (
            <div style={{ background: '#fef2f2', border: '1px solid #fecaca', padding: '12px 14px', borderRadius: 6 }}>
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8, color: '#7f1d1d' }}>高频 Red Flag（前 6）</div>
              {topFlags.map(([f, n]) => (
                <div key={f} style={{ fontSize: 12, lineHeight: 1.7, color: '#7f1d1d' }}>
                  · {f} <span style={{ color: '#a1a1aa', fontFamily: "'JetBrains Mono'", marginLeft: 4 }}>×{n}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 总结 */}
      <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: '10px 14px', fontSize: 12, color: '#78350f', lineHeight: 1.7 }}>
        <strong>结论：</strong>
        本批次共对 <strong>{total}</strong> 名成员触发执行，
        完成率 <strong>{pct(done)}%</strong>
        {failed > 0 && <>，失败 <strong style={{ color: '#dc2626' }}>{failed}</strong> 人</>}
        {totalReviews > 0 && <>，共生成 <strong style={{ color: '#2563eb' }}>{totalReviews}</strong> 条审方建议</>}
        {risk.high > 0 && <>，含 <strong style={{ color: '#dc2626' }}>{risk.high}</strong> 名高危成员需重点关注</>}
        {summaries.length > 0 && topCats[0] && <>。共性问题集中在 <strong>{topCats[0][0]}</strong>（{topCats[0][1]} 例）</>}
        。
      </div>
      {summaries.length === 0 && (
        <div style={{ fontSize: 11, color: '#a1a1aa', marginTop: 8 }}>
          提示：本次执行的 agent 未输出结构化 SUMMARY JSON。重新跑新 agent 后可获得共性问题/高频 Red Flag 聚合。
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value, suffix, color, sub }: { label: string; value: number; suffix?: string; color: string; sub?: string }) {
  return (
    <div style={{ background: '#fafaf9', padding: '12px 14px', borderRadius: 6, textAlign: 'center' }}>
      <div style={{ fontSize: 11, color: '#71717a', marginBottom: 6 }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 700, color, fontFamily: "'JetBrains Mono'" }}>
        {value}<span style={{ fontSize: 12, marginLeft: 2, color: '#71717a' }}>{suffix}</span>
      </div>
      {sub && <div style={{ fontSize: 10, color: '#a1a1aa', fontFamily: "'JetBrains Mono'", marginTop: 4 }}>{sub}</div>}
    </div>
  );
}

function DistroBlock({ title, rows, emptyText }: {
  title: string;
  rows: Array<{ label: string; value: number; color: string; total: number }>;
  emptyText?: string;
}) {
  const nonZero = rows.filter((r) => r.value > 0);
  return (
    <div style={{ background: '#fafaf9', padding: '12px 14px', borderRadius: 6 }}>
      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 10 }}>{title}</div>
      {nonZero.length === 0 ? (
        <div style={{ fontSize: 12, color: '#a1a1aa', padding: '8px 0' }}>{emptyText ?? '暂无数据'}</div>
      ) : (
        nonZero.map((r) => {
          const pct = r.total === 0 ? 0 : Math.round((r.value / r.total) * 100);
          return (
            <div key={r.label} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6, fontSize: 12 }}>
              <span style={{ width: 56, color: r.color, fontWeight: 500 }}>{r.label}</span>
              <div style={{ flex: 1, height: 8, background: '#ffffff', borderRadius: 4, overflow: 'hidden' }}>
                <div style={{ width: `${pct}%`, height: '100%', background: r.color }} />
              </div>
              <span style={{ fontFamily: "'JetBrains Mono'", width: 32, textAlign: 'right' }}>{r.value}</span>
              <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa', width: 40, textAlign: 'right' }}>{pct}%</span>
            </div>
          );
        })
      )}
    </div>
  );
}

/** 分页渲染患者明细 — 200 人不卡，默认 10 人/页 */
function MemberPagesPaged({ items, run, hospitalName, batchNo, statusTag, fmtTime, navigate }: {
  items: any[]; run: any; hospitalName: string; batchNo: string;
  statusTag: (s: string) => React.ReactNode;
  fmtTime: (s?: string) => string;
  navigate: any;
}) {
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const start = (page - 1) * pageSize;
  const slice = items.slice(start, start + pageSize);

  return (
    <>
      {items.length > pageSize && (
        <div style={{
          maxWidth: 720, margin: '0 auto 12px', padding: '10px 14px',
          background: '#ffffff', borderRadius: 6, boxShadow: '0 1px 0 rgba(15,23,42,0.04)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          fontSize: 12, color: '#71717a',
        }}>
          <span>共 {items.length} 名成员，每页 {pageSize} 人</span>
          <Pagination
            size="small" current={page} pageSize={pageSize} total={items.length}
            onChange={(p) => { setPage(p); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
            showSizeChanger={false}
          />
        </div>
      )}
      {slice.map((it, sliceIdx) => {
        const idx = start + sliceIdx;
        return (
          <PaperPage key={it.id} pageNo={4 + idx} hospitalName={hospitalName} batchNo={batchNo}>
            <div style={{
              paddingBottom: 8, marginBottom: 16, borderBottom: '2px solid #000',
              display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap',
            }}>
              <h2 style={{
                margin: 0, fontFamily: '"SimHei", "黑体", sans-serif',
                fontSize: '16pt', fontWeight: 700,
              }}>{cnNum(idx + 1)}、{it.patientName}</h2>
              <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#444' }}>{it.mrn}</span>
              <span>{statusTag(it.status)}</span>
              <a style={{ fontSize: 11, color: '#2563eb' }}
                 onClick={(e) => { e.stopPropagation(); navigate(`/patients/${it.patientId}`); }}>查看档案</a>
              <span style={{ marginLeft: 'auto', fontSize: 11, color: '#444' }}>
                {fmtTime(it.startedAt)} → {fmtTime(it.finishedAt)}
              </span>
            </div>
            <MemberOutput it={it} run={run} />
          </PaperPage>
        );
      })}
      {items.length > pageSize && (
        <div style={{
          maxWidth: 720, margin: '0 auto 24px', padding: '10px 14px',
          background: '#ffffff', borderRadius: 6, boxShadow: '0 1px 0 rgba(15,23,42,0.04)',
          display: 'flex', justifyContent: 'center',
        }}>
          <Pagination size="small" current={page} pageSize={pageSize} total={items.length}
            onChange={(p) => { setPage(p); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
            showSizeChanger={false} />
        </div>
      )}
    </>
  );
}

function MemberOutput({ it, run }: { it: any; run: any }) {
  if (it.llmContent) return <MemberSections content={it.llmContent} />;

  if (it.createdReviewCount != null) {
    return (
      <>
        <h3 style={memberH3}>（一）执行结论</h3>
        <p style={pStyle}>
          本次执行为审方型智能体，针对患者 <strong>{it.patientName}</strong>
          生成了 <strong>{it.createdReviewCount}</strong> 条审方建议。
        </p>
        <h3 style={memberH3}>（二）后续处理</h3>
        <p style={pStyle}>请到「处方审核」页面查看具体医嘱、风险点、证据来源与药师处理建议。</p>
      </>
    );
  }

  if (it.errorMessage) {
    return (
      <>
        <h3 style={memberH3}>（一）执行状态</h3>
        <p style={{ ...pStyle, color: '#c00' }}>执行失败：{it.errorMessage}</p>
      </>
    );
  }

  const statusText = it.status === 'done' ? '已完成' : it.status === 'failed' ? '失败' : (it.status ?? '未记录');
  return (
    <>
      <h3 style={memberH3}>（一）执行结论</h3>
      <p style={pStyle}>
        本次批次执行已覆盖患者 <strong>{it.patientName ?? '未知患者'}</strong>
        （病案号 <span style={{ fontFamily: "'JetBrains Mono'" }}>{it.mrn ?? '—'}</span>），
        执行智能体为「{run.agentName ?? '智能体'}」，执行状态为 <strong>{statusText}</strong>。
      </p>
      <h3 style={memberH3}>（二）患者与风险摘要</h3>
      <p style={pStyle}>
        患者当前科室为「{it.deptName ?? '未记录'}」，系统风险分层为「{riskLabel(it.riskLevel)}」。
        本次未生成新的审方建议或结构化文本结论。
      </p>
      <h3 style={memberH3}>（三）说明</h3>
      <p style={pStyle}>
        该历史批次的成员明细未回填 agent_execution 记录，因此无法展示原始 LLM 全文。
        建议结合患者档案、当前医嘱和批次汇总分析复核；如需完整文本，可重新触发该群组智能体执行。
      </p>
    </>
  );
}

function riskLabel(risk?: string) {
  const map: Record<string, string> = { high: '高危', medium: '中危', low: '关注', normal: '正常' };
  return map[risk ?? 'normal'] ?? risk ?? '正常';
}

function KV({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px dashed rgba(15,23,42,0.05)', fontSize: 12 }}>
      <span style={{ color: '#71717a' }}>{label}</span>
      <span style={{ color: '#0f172a', fontWeight: strong ? 600 : 400, fontFamily: "'JetBrains Mono'" }}>{value}</span>
    </div>
  );
}
