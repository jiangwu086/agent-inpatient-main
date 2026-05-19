import { Space, Button, Dropdown, message } from 'antd';
import {
  ArrowLeftOutlined, PrinterOutlined, DownloadOutlined, ShareAltOutlined,
  MoreOutlined, EditOutlined, CheckOutlined, CloseOutlined, SendOutlined,
  InboxOutlined, FileTextOutlined, BookOutlined,
  DatabaseOutlined, RobotOutlined, EyeOutlined,
} from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { useHideChromeOnMount } from '@/stores/ui';
import { reports, currentHospital } from '@/mock';
import { Surface, StatusPill } from '@/components/ui';
import type { ReportItem, ReportSectionContent, ReportAuditEvent } from '@/types';

// ---------- type / status conf ----------

const typeConf: Record<ReportItem['type'], { label: string; tone: any }> = {
  prescription_review_summary: { label: '审方汇总', tone: 'info'    },
  drug_evaluation:             { label: '药品评价', tone: 'accent'  },
  adr_signal:                  { label: 'ADR 信号', tone: 'danger'  },
  chronic_disease_followup:    { label: '慢病随访', tone: 'info'    },
  mtm_plan:                    { label: 'MTM',     tone: 'success' },
  discharge_education:         { label: '出院教育', tone: 'neutral' },
  special_review:              { label: '专项点评', tone: 'warning' },
  pharmacy_consultation:       { label: '药学会诊', tone: 'accent'  },
};

const statusConf: Record<ReportItem['status'], { label: string; tone: any; color: string }> = {
  draft:          { label: '草稿',   tone: 'neutral', color: '#71717a' },
  pending_review: { label: '待审核', tone: 'warning', color: '#d97706' },
  published:      { label: '已发布', tone: 'success', color: '#16a34a' },
  archived:       { label: '已归档', tone: 'neutral', color: '#71717a' },
};

const refIconMap: Record<string, { icon: any; color: string }> = {
  '指南':    { icon: BookOutlined,     color: '#2563eb' },
  '文献':    { icon: FileTextOutlined, color: '#0369a1' },
  'AI 模型': { icon: RobotOutlined,    color: '#7c3aed' },
  '数据源':  { icon: DatabaseOutlined, color: '#16a34a' },
};

// ---------- helpers ----------

function fmtDate(s?: string) {
  if (!s) return '—';
  return new Date(s).toLocaleString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function fmtDateCN(s?: string) {
  if (!s) return '';
  return new Date(s).toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' });
}

function cnNum(n: number) {
  return ['一','二','三','四','五','六','七','八','九','十','十一','十二'][n - 1] ?? String(n);
}

function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ---------- main ----------

export default function ReportDetail() {
  useHideChromeOnMount();
  const { id } = useParams();
  const navigate = useNavigate();
  const report = reports.find((r) => r.id === Number(id)) ?? reports[0];

  const sections = report.sections ?? [];
  const tc = typeConf[report.type];
  const sc = statusConf[report.status];
  const target = report.patientName ? `患者 ${report.patientName}` : report.cohortName ? `群组 ${report.cohortName}` : '—';

  const handleDownload = () => {
    const html = buildWordHtml(report);
    const filename = `${report.reportNo}_${report.title}.doc`;
    const blob = new Blob(['﻿' + html], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    message.success('已下载 .doc 文件');
  };

  const handlePrint = () => window.print();
  const handleShare = () => {
    const url = window.location.href;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url);
      message.success('报告链接已复制到剪贴板');
    } else {
      message.info(url);
    }
  };

  return (
    <div style={{
      display: 'flex', flexDirection: 'column',
      height: 'calc(100vh - 56px)', margin: '-24px',
    }}>
      {/* ============ Top Banner ============ */}
      <div style={{
        flexShrink: 0, height: 52,
        background: '#ffffff', borderBottom: '1px solid rgba(9,9,11,0.08)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 16px', gap: 16,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
          <Button type="text" size="small" icon={<ArrowLeftOutlined />} onClick={() => navigate('/reports')}>返回</Button>
          <div style={{ width: 1, height: 18, background: 'rgba(9,9,11,0.08)' }} />
          <FileTextOutlined style={{ fontSize: 14, color: '#71717a' }} />
          <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 12, color: '#2563eb', fontWeight: 600 }}>
            {report.reportNo}
          </code>
          <div style={{ minWidth: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{
              fontSize: 13, fontWeight: 600, color: '#09090b',
              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 520,
            }}>{report.title}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#71717a' }}>
            <span style={{ fontFamily: "'JetBrains Mono'" }}>v{report.version.toFixed(1)}</span>
            <span style={{ color: '#d4d4d8' }}>·</span>
            <StatusPill tone={sc.tone} dot>{sc.label}</StatusPill>
            <span style={{ color: '#d4d4d8' }}>·</span>
            <StatusPill tone={tc.tone}>{tc.label}</StatusPill>
            <span style={{ color: '#d4d4d8' }}>·</span>
            <span>关联 {target}</span>
          </div>
        </div>
        <Space size={6}>
          <Button size="small" icon={<PrinterOutlined />} onClick={handlePrint}>打印</Button>
          <Button size="small" icon={<DownloadOutlined />} onClick={handleDownload}>下载 .doc</Button>
          <Button size="small" icon={<ShareAltOutlined />} onClick={handleShare}>分享</Button>
          <Dropdown menu={{ items: [
            { key: 'history', label: '查看版本历史' },
            { key: 'audit',   label: '审计日志' },
            { type: 'divider' },
            { key: 'archive', label: '归档报告', disabled: report.status !== 'published' },
          ] }}>
            <Button size="small" icon={<MoreOutlined />} />
          </Dropdown>
        </Space>
      </div>

      {/* ============ Body: 双栏 ============ */}
      <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
        {/* 左主区 */}
        <div style={{
          flex: 1, overflowY: 'auto', background: '#e5e7eb', padding: 24,
        }}>
          {/* 封面 */}
          <PaperPage pageNo={1} report={report}>
            <CoverPage report={report} target={target} />
          </PaperPage>

          {/* 目录 */}
          <PaperPage pageNo={2} report={report}>
            <TocPage sections={sections} />
          </PaperPage>

          {/* 正文 */}
          <PaperPage pageNo={3} report={report}>
            <BodyPage sections={sections} report={report} />
          </PaperPage>
        </div>

        {/* 右栏 */}
        <div style={{
          width: 320, flexShrink: 0,
          background: '#fafaf9', borderLeft: '1px solid rgba(9,9,11,0.08)',
          overflowY: 'auto', padding: 16,
        }}>
          <RightRail report={report} navigate={navigate} />
        </div>
      </div>
    </div>
  );
}

// ============================================================
// Right Rail
// ============================================================

function RightRail({ report, navigate }: { report: ReportItem; navigate: ReturnType<typeof useNavigate> }) {
  const sc = statusConf[report.status];
  const tc = typeConf[report.type];

  return (
    <Space direction="vertical" size={12} style={{ width: '100%' }}>
      {/* —— 报告状态 —— */}
      <Surface padding={14}>
        <SubHead>报告状态</SubHead>
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '12px 14px', borderRadius: 6,
          background: sc.tone === 'success' ? '#f0fdf4' : sc.tone === 'warning' ? '#fffbeb' : '#fafaf9',
          border: `1px solid ${sc.tone === 'success' ? 'rgba(22,163,74,0.18)' : sc.tone === 'warning' ? 'rgba(217,119,6,0.18)' : 'rgba(9,9,11,0.08)'}`,
        }}>
          <div>
            <div style={{
              fontSize: 17, fontWeight: 600, color: sc.color,
              letterSpacing: '-0.01em',
            }}>{sc.label}</div>
            <div style={{ fontSize: 11, color: '#71717a', marginTop: 2 }}>
              {report.status === 'published' && report.publishedAt && `于 ${fmtDate(report.publishedAt)} 发布`}
              {report.status === 'pending_review' && '已提交，等待审核'}
              {report.status === 'draft' && '尚未提交审核'}
              {report.status === 'archived' && '已归档保存'}
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 10, color: '#a1a1aa', letterSpacing: '0.06em', textTransform: 'uppercase' }}>v{report.version.toFixed(1)}</div>
          </div>
        </div>
        <div style={{
          marginTop: 10, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8,
        }}>
          <MiniStat icon={<EyeOutlined />} label="阅读" value={report.viewCount ?? 0} />
          <MiniStat icon={<DownloadOutlined />} label="下载" value={report.downloadCount ?? 0} />
        </div>
      </Surface>

      {/* —— 审核流程时间轴 —— */}
      <Surface padding={14}>
        <SubHead>审核流程</SubHead>
        <AuditTimeline events={report.audit ?? []} />
      </Surface>

      {/* —— 元信息 —— */}
      <Surface padding={14}>
        <SubHead>元信息</SubHead>
        <MetaRow label="类型" value={<StatusPill tone={tc.tone}>{tc.label}</StatusPill>} />
        <MetaRow label="来源智能体" value={<span style={{ color: '#09090b' }}>{report.agentName}</span>} />
        <MetaRow label="关联" value={
          report.patientName
            ? <a onClick={() => navigate(`/patients/${report.patientId ?? ''}`)} style={{ color: '#2563eb' }}>患者 {report.patientName}</a>
            : report.cohortName
              ? <a onClick={() => navigate(`/cohorts/${report.cohortId ?? ''}`)} style={{ color: '#2563eb' }}>群组 {report.cohortName}</a>
              : <span style={{ color: '#a1a1aa' }}>—</span>
        } />
        <MetaRow label="创建人" value={<span style={{ color: '#09090b' }}>{report.creatorName}</span>} />
        <MetaRow label="创建科室" value={<span style={{ color: '#09090b' }}>{report.deptName}</span>} />
        <MetaRow label="创建时间" value={<span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#3f3f46' }}>{fmtDate(report.createdAt)}</span>} />
        {report.reviewerName && (
          <MetaRow label="审核人" value={<span style={{ color: '#09090b' }}>{report.reviewerName}</span>} />
        )}
        {report.publishedBy && (
          <MetaRow label="发布人" value={<span style={{ color: '#09090b' }}>{report.publishedBy}</span>} />
        )}
        <MetaRow label="报告编号" value={<code style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#2563eb' }}>{report.reportNo}</code>} last />
      </Surface>

      {/* —— 引用证据 —— */}
      {(report.references && report.references.length > 0) && (
        <Surface padding={14}>
          <SubHead>引用证据</SubHead>
          <Space direction="vertical" size={6} style={{ width: '100%' }}>
            {report.references.map((ref, i) => {
              const iconCfg = refIconMap[ref.type] ?? { icon: FileTextOutlined, color: '#71717a' };
              const Icon = iconCfg.icon;
              return (
                <div key={i} style={{
                  display: 'flex', gap: 10, padding: '8px 10px',
                  background: '#ffffff', borderRadius: 6,
                  border: '1px solid rgba(9,9,11,0.04)',
                }}>
                  <div style={{
                    width: 24, height: 24, borderRadius: 4,
                    background: iconCfg.color + '14',
                    color: iconCfg.color, flexShrink: 0,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    <Icon style={{ fontSize: 12 }} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 2 }}>
                      <StatusPill tone={ref.type === 'AI 模型' ? 'accent' : ref.type === '指南' ? 'info' : ref.type === '数据源' ? 'success' : 'neutral'}>
                        {ref.type}
                      </StatusPill>
                    </div>
                    <div style={{ fontSize: 12, color: '#09090b', fontWeight: 500, lineHeight: 1.4 }}>{ref.name}</div>
                    {ref.detail && <div style={{ fontSize: 10, color: '#71717a', marginTop: 2, fontFamily: ref.detail.includes('-') ? "'JetBrains Mono'" : undefined }}>{ref.detail}</div>}
                  </div>
                </div>
              );
            })}
          </Space>
        </Surface>
      )}

      {/* —— 操作按钮组 —— */}
      <Surface padding={14}>
        <SubHead>操作</SubHead>
        <ActionGroup report={report} />
      </Surface>
    </Space>
  );
}

function SubHead({ children }: { children: React.ReactNode }) {
  return (
    <div style={{
      fontSize: 10, fontWeight: 600, letterSpacing: '0.08em',
      textTransform: 'uppercase', color: '#71717a', marginBottom: 10,
      display: 'flex', alignItems: 'center', gap: 6,
    }}>
      <span style={{ width: 2, height: 10, background: '#2563eb', borderRadius: 1 }} />
      {children}
    </div>
  );
}

function MiniStat({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div style={{
      padding: '8px 10px', background: '#ffffff', borderRadius: 6,
      border: '1px solid rgba(9,9,11,0.04)',
    }}>
      <div style={{ fontSize: 10, color: '#a1a1aa', display: 'flex', alignItems: 'center', gap: 4 }}>
        {icon}
        {label}
      </div>
      <div style={{
        marginTop: 2, fontFamily: "'JetBrains Mono'",
        fontSize: 16, fontWeight: 600, color: '#09090b',
      }}>{value}</div>
    </div>
  );
}

function MetaRow({ label, value, last }: { label: string; value: React.ReactNode; last?: boolean }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '6px 0', borderBottom: last ? 'none' : '1px solid rgba(9,9,11,0.04)',
      fontSize: 12, gap: 8,
    }}>
      <span style={{ fontSize: 11, color: '#71717a', flexShrink: 0 }}>{label}</span>
      <span style={{ textAlign: 'right', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{value}</span>
    </div>
  );
}

// ============================================================
// Audit Timeline
// ============================================================

function AuditTimeline({ events }: { events: ReportAuditEvent[] }) {
  if (events.length === 0) {
    return <div style={{ fontSize: 12, color: '#a1a1aa', padding: '8px 0' }}>暂无审核记录</div>;
  }

  const actionColor: Record<ReportAuditEvent['action'], string> = {
    '创建':     '#71717a',
    '提交审核': '#2563eb',
    '审核通过': '#2563eb',
    '退回':     '#dc2626',
    '发布':     '#16a34a',
    '归档':     '#71717a',
  };

  return (
    <div style={{ position: 'relative' }}>
      {events.map((e, i) => {
        const isLast = i === events.length - 1;
        const color = actionColor[e.action];
        return (
          <div key={i} style={{ display: 'flex', gap: 10, position: 'relative' }}>
            <div style={{ position: 'relative', width: 14, flexShrink: 0 }}>
              <div style={{
                width: 10, height: 10, borderRadius: '50%',
                background: color, border: `2px solid ${color === '#71717a' ? '#fafaf9' : color + '22'}`,
                marginTop: 4, position: 'relative', zIndex: 1,
              }} />
              {!isLast && (
                <div style={{
                  position: 'absolute', left: 4, top: 14, bottom: -8, width: 2,
                  background: 'rgba(9,9,11,0.08)',
                }} />
              )}
            </div>
            <div style={{ flex: 1, paddingBottom: isLast ? 0 : 14, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: '#09090b' }}>{e.action}</span>
                <span style={{ fontSize: 10, color: '#a1a1aa', fontFamily: "'JetBrains Mono'" }}>{fmtDate(e.at)}</span>
              </div>
              <div style={{ fontSize: 11, color: '#71717a', marginTop: 1 }}>{e.by}</div>
              {e.comment && (
                <div style={{
                  marginTop: 4, padding: '6px 8px', background: '#ffffff',
                  borderLeft: `2px solid ${color}`, borderRadius: '0 4px 4px 0',
                  fontSize: 11, color: '#3f3f46', lineHeight: 1.55,
                }}>{e.comment}</div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ============================================================
// Action Group
// ============================================================

function ActionGroup({ report }: { report: ReportItem }) {
  const onAction = (action: string) => message.info(`${action}：演示中未接后端`);

  if (report.status === 'draft') {
    return (
      <Space direction="vertical" size={6} style={{ width: '100%' }}>
        <Button type="primary" icon={<EditOutlined />} block onClick={() => onAction('继续编辑')}>继续编辑</Button>
        <Button icon={<SendOutlined />} block onClick={() => onAction('提交审核')}>提交审核</Button>
        <Button danger icon={<CloseOutlined />} block onClick={() => onAction('删除草稿')}>删除草稿</Button>
      </Space>
    );
  }
  if (report.status === 'pending_review') {
    return (
      <Space direction="vertical" size={6} style={{ width: '100%' }}>
        <Button type="primary" icon={<CheckOutlined />} block onClick={() => onAction('审核通过')}>审核通过</Button>
        <Button icon={<CloseOutlined />} block onClick={() => onAction('退回修改')}>退回修改</Button>
        <Button icon={<EditOutlined />} block onClick={() => onAction('编辑')}>编辑报告</Button>
      </Space>
    );
  }
  if (report.status === 'published') {
    return (
      <Space direction="vertical" size={6} style={{ width: '100%' }}>
        <Button type="primary" icon={<SendOutlined />} block onClick={() => onAction('分发')}>推送相关人员</Button>
        <Button icon={<EditOutlined />} block onClick={() => onAction('创建新版本')}>创建新版本</Button>
        <Button icon={<InboxOutlined />} block onClick={() => onAction('归档')}>归档报告</Button>
      </Space>
    );
  }
  return (
    <Space direction="vertical" size={6} style={{ width: '100%' }}>
      <Button icon={<EditOutlined />} block onClick={() => onAction('恢复编辑')}>恢复编辑</Button>
    </Space>
  );
}

// ============================================================
// Paper Page
// ============================================================

function PaperPage({ pageNo, report, children }: {
  pageNo: number;
  report: ReportItem;
  children: React.ReactNode;
}) {
  return (
    <div style={{
      width: '100%', maxWidth: 720, margin: '0 auto 24px',
      background: '#ffffff',
      boxShadow: '0 2px 12px rgba(15, 23, 42, 0.12)',
      padding: '56px 64px', minHeight: 920,
      fontFamily: '"SimSun", "宋体", "Songti SC", "STSong", serif',
      color: '#000000', fontSize: '12pt', lineHeight: 1.75,
      position: 'relative', display: 'flex', flexDirection: 'column',
    }}>
      {/* 页眉 */}
      <div style={{
        paddingBottom: 6, marginBottom: 24, borderBottom: '1px solid #000000',
        display: 'flex', justifyContent: 'space-between', fontSize: '9pt',
      }}>
        <span>{currentHospital.name}</span>
        <span>报告编号　{report.reportNo}</span>
      </div>
      <div style={{ flex: 1 }}>{children}</div>
      {/* 页脚 */}
      <div style={{
        marginTop: 28, paddingTop: 6, borderTop: '1px solid #000000',
        display: 'flex', justifyContent: 'space-between', fontSize: '9pt',
      }}>
        <span>本报告由 AI 自动生成，经药师人工审核，仅供临床参考</span>
        <span>— {pageNo} —</span>
      </div>
    </div>
  );
}

// ============================================================
// Cover Page
// ============================================================

function CoverPage({ report, target }: { report: ReportItem; target: string }) {
  const tc = typeConf[report.type];
  return (
    <div style={{
      display: 'flex', flexDirection: 'column',
      height: '100%', justifyContent: 'space-between',
    }}>
      <div>
        <h1 style={{
          margin: '120px 0 0',
          fontFamily: '"SimHei", "黑体", sans-serif',
          fontSize: '22pt', fontWeight: 700,
          textAlign: 'center', letterSpacing: '6px', lineHeight: 1.5,
        }}>{report.title}</h1>
        <div style={{
          textAlign: 'center', fontSize: '13pt', marginTop: 16, color: '#000000',
        }}>
          （{tc.label}　·　{report.agentName}）
        </div>

        <table style={{
          width: '70%', margin: '80px auto 0',
          borderCollapse: 'collapse', fontSize: '12pt',
        }}>
          <tbody>
            <tr>
              <td style={tdLabel}>报告编号</td>
              <td style={tdVal}>{report.reportNo}</td>
              <td style={tdLabel}>版本</td>
              <td style={tdVal}>v{report.version.toFixed(1)}</td>
            </tr>
            <tr>
              <td style={tdLabel}>关联对象</td>
              <td style={tdVal} colSpan={3}>{target}</td>
            </tr>
            <tr>
              <td style={tdLabel}>来源智能体</td>
              <td style={tdVal} colSpan={3}>{report.agentName}</td>
            </tr>
            <tr>
              <td style={tdLabel}>创建人</td>
              <td style={tdVal}>{report.creatorName}</td>
              <td style={tdLabel}>创建科室</td>
              <td style={tdVal}>{report.deptName}</td>
            </tr>
            <tr>
              <td style={tdLabel}>创建日期</td>
              <td style={tdVal} colSpan={3}>{fmtDateCN(report.createdAt)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div style={{ textAlign: 'center', fontSize: '12pt' }}>
        <div style={{ marginBottom: 6 }}>{currentHospital.name}</div>
        <div>{fmtDateCN(report.publishedAt ?? report.createdAt)}</div>
      </div>
    </div>
  );
}

// ============================================================
// TOC Page
// ============================================================

function TocPage({ sections }: { sections: ReportSectionContent[] }) {
  return (
    <>
      <h2 style={{
        margin: '0 0 32px',
        fontFamily: '"SimHei", "黑体", sans-serif',
        fontSize: '20pt', fontWeight: 700,
        textAlign: 'center', letterSpacing: '12px',
      }}>目　　录</h2>
      {sections.length === 0 ? (
        <div style={{ textAlign: 'center', color: '#999' }}>（暂无正文章节）</div>
      ) : sections.map((s, i) => (
        <div key={i} style={{
          display: 'flex', alignItems: 'baseline',
          padding: '6px 0', fontSize: '13pt',
        }}>
          <span>{cnNum(i + 1)}、{s.title}</span>
          <span style={{
            flex: 1, margin: '0 6px',
            borderBottom: '1px dotted #000000',
            transform: 'translateY(-3px)',
          }} />
          <span style={{ fontFamily: "'JetBrains Mono'" }}>{i + 3}</span>
        </div>
      ))}
    </>
  );
}

// ============================================================
// Body Page
// ============================================================

function BodyPage({ sections, report }: { sections: ReportSectionContent[]; report: ReportItem }) {
  return (
    <>
      {sections.length === 0 ? (
        <div style={{ textAlign: 'center', color: '#999', padding: '120px 0' }}>（暂无正文内容）</div>
      ) : sections.map((s, i) => (
        <div key={i} style={{ marginBottom: 20 }}>
          <h2 style={{
            margin: '0 0 10px',
            fontFamily: '"SimHei", "黑体", sans-serif',
            fontSize: '14pt', fontWeight: 700, color: '#000000',
          }}>{cnNum(i + 1)}、{s.title}</h2>
          {s.paragraphs.map((p, j) => (
            p.type === 'list' ? (
              <ol key={j} style={{ margin: '6px 0', paddingLeft: '2em' }}>
                {p.items.map((item, k) => (
                  <li key={k} style={{ marginBottom: 4 }}>{item}</li>
                ))}
              </ol>
            ) : (
              <p key={j} style={pStyle}>{p.text}</p>
            )
          ))}
        </div>
      ))}
      <div style={{ marginTop: 60, textAlign: 'right', fontSize: '12pt' }}>
        <div>{currentHospital.name}</div>
        <div style={{ marginTop: 6 }}>{fmtDateCN(report.publishedAt ?? report.createdAt)}</div>
      </div>
    </>
  );
}

const pStyle: React.CSSProperties = {
  margin: '6px 0',
  textIndent: '2em',
  textAlign: 'justify',
};
const tdLabel: React.CSSProperties = {
  border: '1px solid #000000',
  padding: '6px 10px',
  background: '#f4f4f5',
  width: '20%',
  fontWeight: 700,
};
const tdVal: React.CSSProperties = {
  border: '1px solid #000000',
  padding: '6px 10px',
};

// ============================================================
// Word HTML 生成
// ============================================================

function buildWordHtml(report: ReportItem): string {
  const sections = report.sections ?? [];
  const dateCN = fmtDateCN(report.publishedAt ?? report.createdAt);
  const target = report.patientName ? `患者 ${report.patientName}` : report.cohortName ? `群组 ${report.cohortName}` : '—';
  const tc = typeConf[report.type];

  const tocItems = sections.map((s, i) => `
    <p class="toc-item">
      <span>${cnNum(i + 1)}、${escapeHtml(s.title)}</span>
      <span class="toc-leader"></span>
      <span>${i + 3}</span>
    </p>`).join('');

  const body = sections.map((s, i) => {
    const ps = s.paragraphs.map((p) => {
      if (p.type === 'list') {
        return '<ol>' + p.items.map((it) => `<li>${escapeHtml(it)}</li>`).join('') + '</ol>';
      }
      return `<p>${escapeHtml(p.text)}</p>`;
    }).join('');
    return `<h2 class="MsoHeading1">${cnNum(i + 1)}、${escapeHtml(s.title)}</h2>${ps}`;
  }).join('');

  const pageBreak = `<br clear=all style='mso-special-character:line-break;page-break-before:always' />`;

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="UTF-8">
<title>${escapeHtml(report.title)}</title>
<style>
  @page { size: A4; margin: 2.54cm 2cm; }
  body { font-family: "SimSun", "宋体", serif; font-size: 12pt; line-height: 1.75; color: #000; }
  h1 { font-family: "SimHei", "黑体", sans-serif; font-size: 22pt; font-weight: bold; text-align: center; letter-spacing: 6pt; margin: 0 0 16pt; }
  h2.MsoHeading1 { font-family: "SimHei", "黑体", sans-serif; font-size: 14pt; font-weight: bold; margin: 18pt 0 10pt; }
  p  { margin: 6pt 0; text-indent: 2em; text-align: justify; }
  ol { margin: 6pt 0 6pt 2em; }
  li { margin-bottom: 4pt; }
  table { width: 70%; border-collapse: collapse; margin: 80pt auto 0; }
  td { border: 1px solid #000; padding: 6pt 10pt; font-size: 12pt; }
  .tdLabel { background: #f4f4f5; width: 22%; font-weight: bold; }
  .subtitle { text-align: center; font-size: 13pt; margin: 0 0 18pt; }
  .toc-title { font-family: "SimHei", sans-serif; font-size: 20pt; font-weight: bold; text-align: center; letter-spacing: 12pt; margin: 0 0 32pt; }
  .toc-item { display: flex; text-indent: 0; margin: 6pt 0; font-size: 13pt; }
  .toc-leader { flex: 1; border-bottom: 1px dotted #000; margin: 0 6pt; transform: translateY(-3pt); }
  .sign { margin-top: 30pt; text-align: right; }
  .cover-title { margin-top: 120pt; }
  .cover-sign  { text-align: center; font-size: 12pt; }
</style>
</head>
<body>

<!-- 第 1 页：封面 -->
<h1 class="cover-title">${escapeHtml(report.title)}</h1>
<p class="subtitle">（${escapeHtml(tc.label)} · ${escapeHtml(report.agentName)}）</p>
<table>
  <tr>
    <td class="tdLabel">报告编号</td><td>${escapeHtml(report.reportNo)}</td>
    <td class="tdLabel">版本</td><td>v${report.version.toFixed(1)}</td>
  </tr>
  <tr>
    <td class="tdLabel">关联对象</td><td colspan="3">${escapeHtml(target)}</td>
  </tr>
  <tr>
    <td class="tdLabel">来源智能体</td><td colspan="3">${escapeHtml(report.agentName)}</td>
  </tr>
  <tr>
    <td class="tdLabel">创建人</td><td>${escapeHtml(report.creatorName)}</td>
    <td class="tdLabel">创建科室</td><td>${escapeHtml(report.deptName)}</td>
  </tr>
  <tr>
    <td class="tdLabel">创建日期</td><td colspan="3">${escapeHtml(fmtDateCN(report.createdAt))}</td>
  </tr>
</table>
<p class="cover-sign" style="margin-top:200pt;">${escapeHtml(currentHospital.name)}</p>
<p class="cover-sign" style="margin-top:6pt;">${escapeHtml(dateCN)}</p>

${pageBreak}

<!-- 第 2 页：目录 -->
<p class="toc-title">目　　录</p>
${tocItems}

${pageBreak}

<!-- 第 3 页：正文 -->
${body}

<p class="sign">${escapeHtml(currentHospital.name)}</p>
<p class="sign">${escapeHtml(dateCN)}</p>

</body>
</html>`;
}

