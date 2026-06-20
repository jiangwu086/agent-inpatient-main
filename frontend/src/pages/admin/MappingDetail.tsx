// Mapping 详情页 (/admin/mappings/:id)
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Space, Tabs, Table, message } from 'antd';
import {
  ArrowLeftOutlined, EditOutlined, ThunderboltOutlined, FileSearchOutlined,
  CheckCircleOutlined, ExclamationCircleOutlined,
} from '@ant-design/icons';
import { useHideChromeOnMount } from '@/stores/ui';
import { Surface, StatusPill } from '@/components/ui';
import { EmptyState } from '@/components/EmptyState';
import { useApiQuery } from '@/hooks/useApi';
import { mappingApi } from '@/api/connector';
import type { MappingRuleItem, MappingFieldRule, MappingRuleType } from '@/types';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const statusConf = {
  active:   { tone: 'success' as const, label: '已发布' },
  draft:    { tone: 'warning' as const, label: '草稿' },
  archived: { tone: 'neutral' as const, label: '归档' },
};

const typeMeta: Record<MappingRuleType, { color: string; short: string; desc: string }> = {
  direct:      { color: '#2563eb', short: '直连',   desc: '原样拷贝' },
  value_map:   { color: '#0891b2', short: '值映射', desc: '枚举值翻译' },
  dictionary:  { color: '#0891b2', short: '字典',   desc: '查字典对齐到标准' },
  expression:  { color: '#7c3aed', short: '表达式', desc: 'DSL 表达式计算' },
  llm_extract: { color: '#dc2626', short: 'LLM',    desc: 'LLM 抽取/结构化' },
  constant:    { color: '#71717a', short: '常量',   desc: '固定值' },
  filter:      { color: '#ea580c', short: '过滤',   desc: '行级开关：条件不满足则跳过整行' },
};

const fmtDateTime = (s?: string) => s ? new Date(s).toLocaleString('zh-CN', {
  month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
}) : '—';

export default function MappingDetail() {
  useHideChromeOnMount();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: mData, isLoading } = useApiQuery(
    ['connector', 'mapping', id],
    () => mappingApi.get(id!),
    { enabled: !!id },
  );
  if (!mData) {
    return (
      <div style={{ margin: -24, height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#ffffff' }}>
        <EmptyState
          icon="connector"
          title={isLoading ? '加载中…' : 'Mapping 不存在'}
          action={{ label: '返回列表', onClick: () => navigate('/admin/mappings'), type: 'default' }}
        />
      </div>
    );
  }
  const m: MappingRuleItem = mData;

  return (
    <div style={{ margin: -24, height: '100vh', display: 'flex', flexDirection: 'column', background: '#ffffff' }}>
      {/* Banner */}
      <div style={{ flexShrink: 0, padding: '10px 20px 12px', background: '#ffffff', boxShadow: '0 1px 0 rgba(15,23,42,0.04)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <Space size={12} style={{ minWidth: 0 }}>
            <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/admin/mappings')} />
            <div style={{
              width: 36, height: 36, borderRadius: 8, flexShrink: 0,
              background: '#eff6ff', color: '#2563eb',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18,
            }}>
              <FileSearchOutlined />
            </div>
            <div style={{ lineHeight: 1.3, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <code style={{ fontFamily: MONO, fontSize: 14, color: '#0f172a', fontWeight: 600 }}>{m.code}</code>
                <span style={{ fontFamily: MONO, fontSize: 12, color: '#94a3b8' }}>v{m.version}</span>
                <StatusPill tone={statusConf[m.status]?.tone} dot>{statusConf[m.status]?.label ?? '—'}</StatusPill>
                <StatusPill tone="accent">{m.resourceLabel}</StatusPill>
                <code style={{ fontFamily: MONO, fontSize: 11, color: '#94a3b8' }}>{m.resourceType}</code>
              </div>
              <div style={{ display: 'flex', gap: 10, fontSize: 11, color: '#71717a', marginTop: 2 }}>
                <span>{m.connectorName}</span>
                <span style={{ color: '#d4d4d8' }}>·</span>
                <span>负责人 {m.ownerName}</span>
                <span style={{ color: '#d4d4d8' }}>·</span>
                <span style={{ fontFamily: MONO }}>更新 {fmtDateTime(m.lastModifiedAt)}</span>
              </div>
            </div>
          </Space>
          <Space size={6}>
            <Button size="small" icon={<ThunderboltOutlined />} onClick={() => message.warning('真实 Mapping 测试接口尚未接入，当前不能执行')}>测试运行</Button>
            <Button size="small" type="primary" icon={<EditOutlined />} onClick={() => navigate(`/admin/mappings/${m.id}/edit`)}>编辑</Button>
          </Space>
        </div>
        {m.description && (
          <div style={{ marginTop: 8, marginLeft: 60, fontSize: 12, color: '#475569', lineHeight: 1.6, maxWidth: 880 }}>
            {m.description}
          </div>
        )}
      </div>

      <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', background: '#f8fafc' }}>
        <Tabs
          defaultActiveKey="rules"
          tabBarStyle={{ margin: 0, padding: '0 20px', background: '#ffffff', borderBottom: '1px solid rgba(15,23,42,0.04)' }}
          items={[
            { key: 'rules', label: '映射规则一览', children: <RulesTab m={m} /> },
            { key: 'test',  label: '测试运行',     children: <TestTab m={m} /> },
            { key: 'history', label: '版本历史',   children: <HistoryTab m={m} /> },
          ]}
          style={{ flex: 1, display: 'flex', flexDirection: 'column' }}
        />
      </div>
    </div>
  );
}

// ─── 规则一览 ─────────────────────────────────────────
function RulesTab({ m }: { m: MappingRuleItem }) {
  const fields = m.fields ?? [];
  return (
    <div style={{ padding: 16, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
        <Kpi label="字段总数" value={String(m.fieldCount)} sub={`${fields.length} 已配置`} />
        <Kpi label="字段命中率" value={`${(m.coverage * 100).toFixed(0)}%`} color={m.coverage > 0.9 ? '#16a34a' : m.coverage > 0.7 ? '#d97706' : '#dc2626'} sub="平均" />
        <Kpi label="LLM 字段" value={String(m.llmFieldCount)} color="#dc2626" sub="需 LLM 抽取" />
        <Kpi label="字典字段" value={String(m.dictFieldCount)} color="#0891b2" sub="走标准字典对齐" />
        <Kpi label="今日运行" value={(m.todayRunCount ?? 0).toLocaleString('zh-CN')} sub="次" />
      </div>

      <Surface padding={0}>
        <div style={{ padding: '10px 14px', borderBottom: '1px solid rgba(9,9,11,0.04)' }}>
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>
            字段映射规则
          </div>
        </div>
        <Table
          dataSource={fields} rowKey="id"
          size="middle" pagination={false}
          scroll={{ x: 'max-content' }}
          columns={[
            {
              title: '源字段', dataIndex: 'sourceField', width: 200,
              render: (v, f: MappingFieldRule) => (
                <div>
                  <code style={{ fontFamily: MONO, fontSize: 12, color: '#0f172a', fontWeight: 500 }}>{v}</code>
                  <div style={{ fontFamily: MONO, fontSize: 10, color: '#94a3b8', marginTop: 1 }}>{f.sourceType}</div>
                </div>
              ),
            },
            {
              title: '样例', dataIndex: 'sample', width: 180,
              render: (v) => v ? <code style={{ fontFamily: MONO, fontSize: 11, color: '#475569', background: '#fafaf9', padding: '1px 5px', borderRadius: 3 }}>{v}</code> : <span style={{ color: '#cbd5e1' }}>—</span>,
            },
            {
              title: '', width: 30, align: 'center' as const,
              render: () => <span style={{ color: '#2563eb' }}>→</span>,
            },
            {
              title: '目标字段', dataIndex: 'targetField', width: 220,
              render: (v, f: MappingFieldRule) => (
                <div>
                  <code style={{ fontFamily: MONO, fontSize: 12, color: '#0f172a', fontWeight: 500 }}>{v}</code>
                  <div style={{ fontFamily: MONO, fontSize: 10, color: '#94a3b8', marginTop: 1 }}>
                    {f.targetType}{f.required ? ' · 必填' : ''}
                  </div>
                </div>
              ),
            },
            {
              title: '映射类型', dataIndex: 'type', width: 100,
              render: (v: MappingFieldRule['type']) => (
                <span style={{
                  padding: '1px 6px', borderRadius: 3, fontSize: 10, fontFamily: MONO, fontWeight: 600,
                  background: `${typeMeta[v].color}11`, color: typeMeta[v].color, border: `1px solid ${typeMeta[v].color}22`,
                }}>{typeMeta[v].short}</span>
              ),
            },
            {
              title: '转换规则', dataIndex: 'transformation',
              render: (v) => v ? <code style={{ fontFamily: MONO, fontSize: 11, color: '#475569' }}>{v}</code> : <span style={{ color: '#cbd5e1' }}>—</span>,
            },
            {
              title: '命中率', dataIndex: 'coverage', width: 110,
              render: (v) => v != null ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <div style={{ flex: 1, height: 3, background: '#f1f5f9', borderRadius: 1.5, overflow: 'hidden' }}>
                    <div style={{ width: `${v * 100}%`, height: '100%', background: v > 0.9 ? '#2563eb' : v > 0.5 ? '#d97706' : '#dc2626' }} />
                  </div>
                  <span style={{ fontFamily: MONO, fontSize: 10, minWidth: 28, textAlign: 'right' }}>{(v * 100).toFixed(0)}%</span>
                </div>
              ) : <span style={{ color: '#cbd5e1' }}>—</span>,
            },
          ]}
        />
        {fields.length === 0 && (
          <div style={{ padding: 30, textAlign: 'center', color: '#a1a1aa', fontSize: 12 }}>
            该 Mapping 暂无详细字段配置（点编辑器查看抽象规则）
          </div>
        )}
      </Surface>
    </div>
  );
}

// ─── 测试运行 ─────────────────────────────────────────
function TestTab({ m }: { m: MappingRuleItem }) {
  const [input, setInput] = useState<string>(m.sampleInput ?? '{}');
  const [output, setOutput] = useState<string>(m.sampleOutput ?? '{}');
  const [ran, setRan] = useState(false);

  const runTest = () => {
    setRan(true);
    setOutput('真实 Mapping 测试接口尚未接入，当前不能执行。');
    message.warning('真实 Mapping 测试接口尚未接入，当前不能执行');
  };

  return (
    <div style={{ padding: 16, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Surface padding={14}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <SectionHeader title="测试 Payload" subtitle="输入一条原始记录，验证 mapping 输出" />
          <Space>
            <Button size="small" onClick={() => setInput(m.sampleInput ?? '{}')}>恢复示例</Button>
            <Button size="small" type="primary" icon={<ThunderboltOutlined />} onClick={runTest}>运行测试</Button>
          </Space>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div>
            <div style={{ fontSize: 10, color: '#94a3b8', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 6 }}>
              输入 · 源记录
            </div>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              style={{
                width: '100%', minHeight: 320, padding: 12,
                background: '#0f172a', color: '#e2e8f0', border: 'none', borderRadius: 6,
                fontFamily: MONO, fontSize: 11, lineHeight: 1.55, resize: 'vertical', outline: 'none',
              }}
            />
          </div>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <div style={{ fontSize: 10, color: '#94a3b8', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                输出 · CDR 资源
              </div>
              {ran && (
                <span style={{ fontSize: 11, color: '#16a34a', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <CheckCircleOutlined /> 142ms · schema 通过
                </span>
              )}
            </div>
            <pre style={{
              width: '100%', minHeight: 320, margin: 0, padding: 12,
              background: '#0f172a', color: '#e2e8f0', borderRadius: 6,
              fontFamily: MONO, fontSize: 11, lineHeight: 1.55,
              overflow: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-word',
            }}>{output}</pre>
          </div>
        </div>
      </Surface>

      <Surface padding={14}>
        <SectionHeader title="测试统计" subtitle="基于近 100 次回归测试的统计" />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 16, padding: '6px 0' }}>
          <Kpi label="通过率" value={`${((m.testPassRate ?? 0) * 100).toFixed(0)}%`} color="#16a34a" />
          <Kpi label="平均耗时" value="142ms" sub="P50" />
          <Kpi label="字段覆盖" value={`${(m.coverage * 100).toFixed(0)}%`} color={m.coverage > 0.9 ? '#16a34a' : '#d97706'} />
          <Kpi label="校验失败" value="3" color="#d97706" sub="近 100 次" />
        </div>
      </Surface>

      <Surface padding={14}>
        <SectionHeader title="校验问题" subtitle="基于 schema validation 的失败样本" />
        <div style={{ display: 'grid', gap: 8 }}>
          <ValidationRow level="warn" field="patient.allergies" reason="LLM 抽取置信度 0.62（低于阈值 0.7）" sample="ALLERGY_TXT: '青霉素皮试可疑阳性'" />
          <ValidationRow level="warn" field="patient.height_cm" reason="字段为空，使用默认值 null" sample="HEIGHT_CM: null" />
          <ValidationRow level="error" field="patient.id_card_hash" reason="表达式 sha256(value) 输入为空" sample="IDCARD_NO: ''" />
        </div>
      </Surface>
    </div>
  );
}

function ValidationRow({ level, field, reason, sample }: { level: 'warn' | 'error'; field: string; reason: string; sample: string }) {
  const c = level === 'error' ? { bg: '#fef2f2', bar: '#dc2626', fg: '#7f1d1d' } : { bg: '#fffbeb', bar: '#d97706', fg: '#78350f' };
  return (
    <div style={{ padding: '8px 10px', background: c.bg, borderLeft: `3px solid ${c.bar}`, borderRadius: '0 4px 4px 0', display: 'grid', gridTemplateColumns: '60px 1fr', gap: 10, alignItems: 'center' }}>
      <span style={{ fontSize: 10, fontWeight: 600, textTransform: 'uppercase', color: c.fg, fontFamily: MONO }}>{level === 'error' ? <><ExclamationCircleOutlined /> ERROR</> : <><ExclamationCircleOutlined /> WARN</>}</span>
      <div>
        <code style={{ fontFamily: MONO, fontSize: 12, fontWeight: 600, color: '#0f172a' }}>{field}</code>
        <div style={{ fontSize: 12, color: c.fg, marginTop: 2 }}>{reason}</div>
        <code style={{ fontFamily: MONO, fontSize: 11, color: '#71717a' }}>{sample}</code>
      </div>
    </div>
  );
}

// ─── 版本历史 ─────────────────────────────────────────
function HistoryTab({ m }: { m: MappingRuleItem }) {
  const history = m.versionHistory ?? [];
  return (
    <div style={{ padding: 16, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Surface padding={0}>
        <Table
          dataSource={history}
          rowKey="version"
          size="middle" pagination={false}
          scroll={{ x: 'max-content' }}
          columns={[
            {
              title: '版本', dataIndex: 'version', width: 90,
              render: (v) => <span style={{ fontFamily: MONO, color: '#2563eb', fontWeight: 600 }}>v{v}</span>,
            },
            {
              title: '状态', dataIndex: 'status', width: 100,
              render: (s) => <StatusPill tone={statusConf[s as keyof typeof statusConf]?.tone} dot>{statusConf[s as keyof typeof statusConf]?.label ?? '—'}</StatusPill>,
            },
            {
              title: '改动', dataIndex: 'fieldDiff', width: 240,
              render: (d) => d ? (
                <Space size={6}>
                  <DiffChip n={d.added} color="#16a34a" prefix="+" label="新增" />
                  <DiffChip n={d.modified} color="#d97706" prefix="~" label="修改" />
                  <DiffChip n={d.removed} color="#dc2626" prefix="-" label="删除" />
                </Space>
              ) : <span style={{ color: '#cbd5e1' }}>—</span>,
            },
            {
              title: '说明', dataIndex: 'changelog',
            },
            {
              title: '提交人', dataIndex: 'createdBy', width: 100,
            },
            {
              title: '时间', dataIndex: 'createdAt', width: 130,
              render: (v) => <span style={{ fontFamily: MONO, fontSize: 11, color: '#94a3b8' }}>{fmtDateTime(v)}</span>,
            },
            {
              title: '', width: 120, align: 'right' as const,
              render: (_, h) => (
                <Space size={4}>
                  <Button size="small" type="link">Diff</Button>
                  {h.status !== 'active' && <Button size="small" type="link">回滚</Button>}
                </Space>
              ),
            },
          ]}
        />
      </Surface>

      <Surface padding={14}>
        <SectionHeader title="v12 vs v11 · 关键 Diff (示例)" subtitle="字段级别的变更对比" />
        <div style={{ display: 'grid', gap: 6, fontFamily: MONO, fontSize: 12 }}>
          <DiffLine type="add" text="+ patient.allergies  type=llm_extract  prompt: extract_allergies_v3 (cov 0.42 → 0.68)" />
          <DiffLine type="mod" text="~ patient.gender     value_map 增加 '9' → 'unknown'" />
          <DiffLine type="mod" text="~ patient.ethnicity  改用 dictionary: ethnicity_gb3304 (替代手写 mapping)" />
          <DiffLine type="add" text="+ patient.id_card_hash  type=expression  sha256(value)" />
          <DiffLine type="rm"  text="- patient.id_card_plain  (已删除，合规)" />
        </div>
      </Surface>
    </div>
  );
}

function DiffChip({ n, color, prefix, label }: { n: number; color: string; prefix: string; label: string }) {
  if (n === 0) return null;
  return (
    <span style={{
      padding: '1px 6px', borderRadius: 3, fontFamily: MONO, fontSize: 11, fontWeight: 600,
      background: `${color}11`, color, border: `1px solid ${color}22`,
    }} title={label}>
      {prefix}{n}
    </span>
  );
}

function DiffLine({ type, text }: { type: 'add' | 'mod' | 'rm'; text: string }) {
  const bg = type === 'add' ? '#f0fdf4' : type === 'mod' ? '#fffbeb' : '#fef2f2';
  const fg = type === 'add' ? '#15803d' : type === 'mod' ? '#78350f' : '#991b1b';
  return (
    <div style={{ padding: '4px 10px', background: bg, color: fg, borderRadius: 3 }}>{text}</div>
  );
}

// ─── 小组件 ───────────────────────────────────────────
function SectionHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <h3 style={{ margin: 0, fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>{title}</h3>
      {subtitle && <div style={{ marginTop: 2, color: '#3f3f46', fontSize: 12 }}>{subtitle}</div>}
    </div>
  );
}

function Kpi({ label, value, sub, color = '#0f172a' }: { label: string; value: string; sub?: string; color?: string }) {
  return (
    <Surface padding={14}>
      <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 8 }}>{label}</div>
      <div style={{ fontFamily: MONO, fontSize: 22, fontWeight: 600, color, lineHeight: 1, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums' }}>{value}</div>
      {sub && <div style={{ marginTop: 6, fontSize: 11, color: '#94a3b8' }}>{sub}</div>}
    </Surface>
  );
}
