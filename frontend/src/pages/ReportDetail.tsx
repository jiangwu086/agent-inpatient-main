import { Space, Button, Table, Avatar, Tag } from 'antd';
import {
  ArrowLeftOutlined, PrinterOutlined, DownloadOutlined, ShareAltOutlined,
  EditOutlined,
} from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { reports } from '@/mock';
import { Surface, StatusPill, RiskBadge, KeyValue, Section, HR } from '@/components/ui';

const moduleScores = [
  { module: '用药安全性', score: 85, status: '良好', tone: 'success' as const, risks: 1, suggestions: 2 },
  { module: '治疗有效性', score: 92, status: '优秀', tone: 'success' as const, risks: 0, suggestions: 1 },
  { module: '经济性',     score: 78, status: '一般', tone: 'warning' as const, risks: 0, suggestions: 3 },
  { module: '依从性',     score: 80, status: '良好', tone: 'success' as const, risks: 1, suggestions: 1 },
  { module: '相互作用',   score: 65, status: '关注', tone: 'warning' as const, risks: 2, suggestions: 4 },
];

const findings = [
  {
    severity: 'high' as const,
    title: '万古霉素剂量过高',
    body: '患者 eGFR 28 ml/min (CKD4)，当前医嘱万古霉素 1g q12h iv 剂量偏高。',
    evidence: { source: '《抗微生物指南》2024 版', page: 142, quote: '严重肾功能不全患者需调整剂量为 q24h 给药' },
    suggestion: '调整为 1g q24h iv，第 3 剂前测谷浓度（目标 15-20 μg/mL）',
  },
  {
    severity: 'medium' as const,
    title: '阿托伐他汀 + 红霉素相互作用',
    body: 'CYP3A4 抑制相互作用，可能增加他汀类血药浓度致横纹肌溶解风险。',
    evidence: { source: '《临床药物相互作用手册》', quote: '强效 CYP3A4 抑制剂与他汀类联用应慎重' },
    suggestion: '替换为克拉霉素或减量阿托伐他汀至 10mg qn',
  },
];

export default function ReportDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const report = reports.find((r) => r.id === Number(id)) ?? reports[0];

  return (
    <div style={{ maxWidth: 980, margin: '0 auto' }}>
      {/* 顶部工具栏 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Space size={12}>
          <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/reports')}>返回报告中心</Button>
          <StatusPill tone="success" dot>已发布</StatusPill>
        </Space>
        <Space>
          <Button icon={<PrinterOutlined />}>打印</Button>
          <Button icon={<DownloadOutlined />}>下载 PDF</Button>
          <Button icon={<ShareAltOutlined />}>分享</Button>
          <Button type="primary" icon={<EditOutlined />}>编辑</Button>
        </Space>
      </div>

      {/* 报告主体 - 模拟 A4 */}
      <Surface padding={48} style={{ minHeight: '75vh', boxShadow: '0 8px 32px rgba(15, 23, 42, 0.06)' }}>
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: 8 }}>
          <div style={{
            fontSize: 11, fontWeight: 600, letterSpacing: '0.2em', textTransform: 'uppercase',
            color: '#0f766e', marginBottom: 10,
          }}>
            药学评估报告
          </div>
          <h1 style={{
            margin: 0, fontSize: 28, fontWeight: 600, letterSpacing: '-0.025em',
            color: '#0f172a', lineHeight: 1.25,
          }}>{report.title}</h1>
          <div style={{ marginTop: 8, fontSize: 12, color: '#64748b' }}>
            由智能体 <strong style={{ color: '#0f172a' }}>{report.agentName}</strong> 生成 ·{' '}
            {new Date(report.createdAt).toLocaleString('zh-CN')}
          </div>
        </div>

        <HR />

        {/* §1 项目基本信息 */}
        <div style={{ marginBottom: 28 }}>
          <SectionHeading no="01" title="项目基本信息" />
          <div style={{
            background: '#fafaf9', padding: '20px 24px', borderRadius: 8,
            border: '1px solid #e2e8f0', marginTop: 16,
          }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 32px' }}>
              <KeyValue label="报告编号" mono>RPT-{report.id}</KeyValue>
              <KeyValue label="生成时间" mono>{new Date(report.createdAt).toLocaleString('zh-CN')}</KeyValue>
              <KeyValue label="智能体">{report.agentName}</KeyValue>
              <KeyValue label="版本" mono>v3.2</KeyValue>
              {report.patientName && <KeyValue label="患者">{report.patientName}</KeyValue>}
              {report.cohortName && <KeyValue label="群组">{report.cohortName}</KeyValue>}
              <KeyValue label="创建人">{report.creatorName}</KeyValue>
              <KeyValue label="科室">{report.deptName}</KeyValue>
              <KeyValue label="发布状态">已发布</KeyValue>
              <KeyValue label="发布时间" mono>{report.publishedAt ? new Date(report.publishedAt).toLocaleString('zh-CN') : '—'}</KeyValue>
            </div>
          </div>
        </div>

        {/* §2 总体评估 */}
        <div style={{ marginBottom: 28 }}>
          <SectionHeading no="02" title="总体评估" />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginTop: 16 }}>
            <MetricBig label="综合得分" value="80" tone="info" sublabel="良好" />
            <MetricBig label="风险项" value="4" tone="warning" sublabel="需关注" />
            <MetricBig label="优化建议" value="11" tone="success" sublabel="已提供" />
          </div>
        </div>

        {/* §3 模块评估 */}
        <div style={{ marginBottom: 28 }}>
          <SectionHeading no="03" title="模块评估" />
          <Table
            size="middle" pagination={false} dataSource={moduleScores} rowKey="module"
            style={{ marginTop: 16, border: '1px solid #e2e8f0', borderRadius: 8, overflow: 'hidden' }}
            columns={[
              { title: '评估模块', dataIndex: 'module', render: (v) => <strong style={{ fontSize: 13 }}>{v}</strong> },
              {
                title: '得分', dataIndex: 'score', width: 220,
                render: (v, r: any) => (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{
                      flex: 1, height: 6, background: '#f1f5f9', borderRadius: 3, position: 'relative', overflow: 'hidden',
                    }}>
                      <div style={{
                        position: 'absolute', inset: 0, width: `${v}%`,
                        background: r.tone === 'warning' ? '#f59e0b' : '#0f766e',
                        transition: 'width 600ms cubic-bezier(0.2,0.8,0.2,1)',
                      }} />
                    </div>
                    <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12, fontWeight: 600, color: '#0f172a', minWidth: 40, textAlign: 'right' }}>{v}/100</span>
                  </div>
                ),
              },
              { title: '状态', dataIndex: 'status', width: 90, render: (v, r: any) => <StatusPill tone={r.tone}>{v}</StatusPill> },
              { title: '风险', dataIndex: 'risks', width: 80, render: (v) => v > 0 ? <StatusPill tone="danger">{v}</StatusPill> : <span style={{ color: '#94a3b8' }}>—</span> },
              { title: '建议', dataIndex: 'suggestions', width: 80, render: (v) => v > 0 ? <StatusPill tone="neutral">{v}</StatusPill> : <span style={{ color: '#94a3b8' }}>—</span> },
            ]}
          />
        </div>

        {/* §4 详细评估 - 关键发现 */}
        <div style={{ marginBottom: 28 }}>
          <SectionHeading no="04" title="关键发现" />
          {findings.map((f, i) => (
            <div key={i} style={{
              marginTop: 16,
              border: '1px solid #e2e8f0',
              borderLeft: `3px solid ${f.severity === 'high' ? '#b91c1c' : '#b45309'}`,
              borderRadius: 6, padding: '16px 20px', background: '#fff',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <span style={{
                  fontFamily: "'JetBrains Mono'", fontSize: 11, fontWeight: 600,
                  color: '#94a3b8', letterSpacing: '0.05em',
                }}>FINDING · {String(i + 1).padStart(2, '0')}</span>
                <RiskBadge level={f.severity} />
                <h4 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#0f172a' }}>{f.title}</h4>
              </div>
              <p style={{ margin: '0 0 12px', color: '#475569', fontSize: 13, lineHeight: 1.7 }}>{f.body}</p>
              <div style={{
                background: '#f8fafc', borderLeft: '2px solid #0f766e', padding: '10px 14px',
                fontSize: 12, color: '#475569', marginBottom: 12, borderRadius: '0 4px 4px 0',
              }}>
                <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#0f766e', marginBottom: 4 }}>
                  EVIDENCE
                </div>
                <strong style={{ color: '#0f172a' }}>{f.evidence.source}</strong>
                {(f.evidence as any).page && <span style={{ fontFamily: "'JetBrains Mono'", color: '#64748b' }}> · p.{(f.evidence as any).page}</span>}
                <div style={{ marginTop: 4, fontStyle: 'italic' }}>"{f.evidence.quote}"</div>
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                <StatusPill tone="success">建议</StatusPill>
                <span style={{ fontSize: 13, color: '#0f172a', lineHeight: 1.7 }}>{f.suggestion}</span>
              </div>
            </div>
          ))}
        </div>

        {/* §5 优化建议汇总 */}
        <div style={{ marginBottom: 28 }}>
          <SectionHeading no="05" title="优化建议" />
          <div style={{ marginTop: 16 }}>
            {[
              { cat: '安全性', items: ['立即调整万古霉素为 1g q24h iv', '替换红霉素为克拉霉素或减量阿托伐他汀'] },
              { cat: '经济性', items: ['阿托伐他汀替换为基药通用名厂家产品（年节约 ¥600）', '提前出院教育减少住院日'] },
              { cat: '依从性', items: ['出院教育采用图文形式', '第 7 天电话随访 + 第 30 天复诊提醒', '建议家属参与教育'] },
            ].map((g) => (
              <div key={g.cat} style={{ marginBottom: 18 }}>
                <div style={{
                  fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase',
                  color: '#0f766e', marginBottom: 8,
                }}>{g.cat}</div>
                <ul style={{ margin: 0, paddingLeft: 0, listStyle: 'none' }}>
                  {g.items.map((item, i) => (
                    <li key={i} style={{
                      display: 'flex', gap: 10, padding: '8px 0', borderBottom: '1px dashed #f1f5f9',
                      fontSize: 13, color: '#0f172a', lineHeight: 1.6,
                    }}>
                      <span style={{
                        fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#94a3b8',
                        minWidth: 28, paddingTop: 2,
                      }}>{String(i + 1).padStart(2, '0')}</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* §6 结论 */}
        <div style={{ marginBottom: 28 }}>
          <SectionHeading no="06" title="结论" />
          <div style={{
            marginTop: 16, padding: '20px 24px', background: '#0f172a', color: '#cbd5e1',
            borderRadius: 8, lineHeight: 1.75,
          }}>
            <div style={{
              fontSize: 11, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase',
              color: '#5eead4', marginBottom: 8,
            }}>
              CONCLUSION
            </div>
            <p style={{ margin: 0, fontSize: 14 }}>
              患者目前治疗方案 <strong style={{ color: '#fff' }}>基本合理</strong>，但需关注 2 处用药安全风险（万古霉素剂量、阿托伐他汀相互作用）。
              建议立即调整万古霉素为 1g q24h iv 并启动 TDM 监测；考虑替换红霉素为克拉霉素。
              出院后需重点随访患者肾功能恢复情况和抗血小板用药依从性。
            </p>
          </div>
        </div>

        <HR />

        {/* 签字区 */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 32, marginTop: 28 }}>
          {[
            { role: '报告生成', name: report.creatorName },
            { role: '审核药师', name: '王主任药师' },
            { role: '签发日期', name: new Date(report.publishedAt ?? report.createdAt).toLocaleDateString('zh-CN') },
          ].map((s) => (
            <div key={s.role}>
              <div style={{
                fontSize: 10, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase',
                color: '#94a3b8', marginBottom: 8,
              }}>{s.role}</div>
              <div style={{ fontSize: 14, color: '#0f172a', fontWeight: 500, paddingBottom: 8, borderBottom: '1px solid #0f172a' }}>
                {s.name}
              </div>
            </div>
          ))}
        </div>

        <div style={{
          marginTop: 32, padding: '12px 16px', background: '#fafaf9', borderRadius: 6,
          fontSize: 11, color: '#94a3b8', lineHeight: 1.7,
        }}>
          本报告由 院内 AI 系统 - 智能体 <strong>{report.agentName}</strong> 自动生成，并经药师人工审核。报告内容仅供临床参考，最终诊疗决策由主治医师/药师负责。
          报告编号 <code style={{ fontFamily: "'JetBrains Mono'", color: '#475569' }}>RPT-{report.id}</code>，可通过审计日志追溯生成过程。
        </div>
      </Surface>
    </div>
  );
}

function SectionHeading({ no, title }: { no: string; title: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}>
      <span style={{
        fontFamily: "'JetBrains Mono'", fontSize: 11, fontWeight: 600, color: '#0f766e',
        letterSpacing: '0.1em',
      }}>§ {no}</span>
      <h3 style={{ margin: 0, fontSize: 18, fontWeight: 600, color: '#0f172a', letterSpacing: '-0.01em' }}>{title}</h3>
      <div style={{ flex: 1, height: 1, background: '#e2e8f0', alignSelf: 'center', marginLeft: 6 }} />
    </div>
  );
}

function MetricBig({ label, value, tone, sublabel }: {
  label: string; value: string; tone: 'success' | 'warning' | 'danger' | 'info';
  sublabel: string;
}) {
  const colors = { success: '#15803d', warning: '#b45309', danger: '#b91c1c', info: '#0369a1' };
  return (
    <div style={{
      padding: '20px 24px', background: '#fff', border: '1px solid #e2e8f0', borderRadius: 8,
      borderTop: `3px solid ${colors[tone]}`,
    }}>
      <div style={{
        fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase',
        color: '#64748b', marginBottom: 12,
      }}>{label}</div>
      <div style={{
        fontFamily: "'JetBrains Mono'", fontSize: 40, fontWeight: 600, lineHeight: 1,
        letterSpacing: '-0.03em', color: colors[tone], fontVariantNumeric: 'tabular-nums',
      }}>{value}</div>
      <div style={{ marginTop: 10, fontSize: 12, color: '#64748b' }}>{sublabel}</div>
    </div>
  );
}
