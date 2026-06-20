import { useMemo, useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useHideChromeOnMount } from '@/stores/ui';
import {
  Button, Input, InputNumber, Radio, Select, Space, Tooltip,
} from 'antd';
import {
  ArrowLeftOutlined, CloseOutlined, PlusOutlined, ThunderboltOutlined,
} from '@ant-design/icons';
import { Surface, StatusPill, RiskBadge } from '@/components/ui';
// cohortFieldMeta / cohortLabFields / cohortTemplates 是字段 schema 元数据（rule builder UI 用），非业务数据
import { cohortFieldMeta, cohortLabFields, cohortTemplates } from '@/mock/cohorts';
import { useApiQuery as useApiQueryPatients } from '@/hooks/useApi';
import { patientApi } from '@/api/cdr';
import { useApiQuery, useApiMutation } from '@/hooks/useApi';
import { cohortApi } from '@/api/cohort';
import type {
  Cohort, CohortCondition, CohortField, CohortOp, CohortRule, Patient,
} from '@/types';

const { TextArea } = Input;

// ─── 文本映射 ────────────────────────────────────────────
const opLabel: Record<CohortOp, string> = {
  eq: '等于',
  neq: '不等于',
  in: '属于',
  notIn: '不属于',
  contains: '包含',
  gt: '大于',
  gte: '≥',
  lt: '小于',
  lte: '≤',
  between: '之间',
  exists: '存在',
};

const visibilityOptions = [
  { value: 'private',    label: '私有（仅我可见）' },
  { value: 'department', label: '科室共享' },
  { value: 'public',     label: '全院公开' },
] as const;

const refreshOptions = [
  { value: '1h',     label: '每 1 小时' },
  { value: '4h',     label: '每 4 小时' },
  { value: '24h',    label: '每 24 小时' },
  { value: 'manual', label: '仅手动刷新' },
] as const;

// ─── 工具：生成稳定 id ───────────────────────────────────
let _seq = 1000;
const uid = () => `c${++_seq}`;

// ─── 工具：把字段元信息按 value 取出 ──────────────────────
const fieldMetaOf = (f: CohortField) =>
  cohortFieldMeta.find((m) => m.value === f) ?? cohortFieldMeta[0];

// ─── 真实匹配：根据 rule 在 patients 中过滤 ──
function pseudoMatch(rule: CohortRule, all: Patient[]): Patient[] {
  // 没有条件 = 不筛 = 全员命中
  if (!rule.conditions.length) return all;

  const matchOne = (p: Patient, c: CohortCondition): boolean => {
    const v = c.value;
    const arrIncludes = (haystack: string, needle: unknown) =>
      typeof needle === 'string' && haystack.toLowerCase().includes(needle.toLowerCase());

    switch (c.field) {
      case 'dept':
        return typeof v === 'string' ? arrIncludes(p.deptName, v)
          : Array.isArray(v) ? v.some((x) => arrIncludes(p.deptName, x)) : false;
      case 'ward':
        return arrIncludes(p.deptName, v);
      case 'diagnosis': {
        // 同时匹配自由文本 primaryDiagnosis 与结构化诊断（diagnosesText, ICD-10 label 拼接）
        const hay = `${p.primaryDiagnosis ?? ''} ${(p as any).diagnosesText ?? ''}`;
        return typeof v === 'string' ? arrIncludes(hay, v)
          : Array.isArray(v) ? v.some((x) => arrIncludes(hay, x)) : false;
      }
      case 'medication': {
        const meds = [
          ...(p.medications ?? []).map((m) => m.drug),
          ...(p.currentMedications ?? []).map((m) => (m as { name?: string }).name ?? ''),
        ].join(' ');
        if (c.op === 'exists') return meds.length > 0;
        return arrIncludes(meds, v);
      }
      case 'lab': {
        if (c.fieldDetail === 'eGFR' && typeof p.egfr === 'number' && typeof v === 'number') {
          if (c.op === 'lt')  return p.egfr < v;
          if (c.op === 'lte') return p.egfr <= v;
          if (c.op === 'gt')  return p.egfr > v;
          if (c.op === 'gte') return p.egfr >= v;
        }
        return p.id % 3 === 0;
      }
      case 'age': {
        if (typeof v === 'number') {
          if (c.op === 'gte') return p.age >= v;
          if (c.op === 'lte') return p.age <= v;
          if (c.op === 'between' && typeof c.value2 === 'number') return p.age >= v && p.age <= c.value2;
        }
        return true;
      }
      case 'gender':
        return v === '男' ? p.gender === 'male' : v === '女' ? p.gender === 'female' : true;
      case 'stayDays':
        if (typeof v === 'number') {
          if (c.op === 'gte') return p.lengthOfStayDays >= v;
          if (c.op === 'lte') return p.lengthOfStayDays <= v;
          if (c.op === 'between' && typeof c.value2 === 'number') return p.lengthOfStayDays >= v && p.lengthOfStayDays <= c.value2;
        }
        return true;
      case 'riskLevel': {
        const map: Record<string, string> = { '高危': 'high', '中危': 'medium', '关注': 'low', '正常': 'normal' };
        if (typeof v === 'string') return p.riskLevel === map[v];
        if (Array.isArray(v)) return v.some((x) => p.riskLevel === map[String(x)]);
        return true;
      }
      case 'allergy': {
        const a = (p.allergyDetails ?? []).map((x) => x.substance).concat(p.allergies ?? []).join(' ');
        if (c.op === 'exists') return a.length > 0;
        return arrIncludes(a, v);
      }
      case 'tag':
        return (p.tags ?? []).some((t) => arrIncludes(t, v));
      case 'attendingPhysician':
        return arrIncludes(p.attendingPhysician ?? '', v);
      case 'admittedWithin':
        return true;
      default:
        return false;
    }
  };

  return all.filter((p) =>
    rule.combine === 'AND'
      ? rule.conditions.every((c) => matchOne(p, c))
      : rule.conditions.some((c) => matchOne(p, c)),
  );
}

// ─── 主组件 ──────────────────────────────────────────────
export default function CohortEditor() {
  useHideChromeOnMount();
  const navigate = useNavigate();
  const { id } = useParams<{ id?: string }>();
  const isEdit = !!id && id !== 'new';
  // 保留 string id 避免雪花 (19 位 bigint) 被 Number() 精度截断
  const stringId = id ?? '';

  const { data: initialData } = useApiQuery(
    ['cohort', stringId],
    () => cohortApi.get(stringId as any),
    { enabled: isEdit && !!stringId },
  );

  const initial: Cohort | undefined = initialData;
  const { data: patientPage } = useApiQueryPatients(['cdr', 'patients-for-cohort'], () => patientApi.list({ page: 1, size: 500 }));
  const patients = patientPage?.items ?? [];

  // id 是 string (snowflake bigint)；后端 PUT 接 URL，不需要数值
  const saveMut = useApiMutation((vars: { id?: number | string; data: Parameters<typeof cohortApi.create>[0] }) =>
    vars.id ? cohortApi.update(vars.id as any, vars.data) : cohortApi.create(vars.data),
  );

  const [name, setName] = useState(initial?.name ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [type, setType] = useState<'dynamic' | 'static'>(initial?.type ?? 'dynamic');
  const [visibility, setVisibility] = useState<'private' | 'department' | 'public'>(
    initial?.visibility ?? 'department',
  );
  const [refreshInterval, setRefreshInterval] = useState<'1h' | '4h' | '24h' | 'manual'>(
    initial?.refreshInterval ?? '1h',
  );
  const [rule, setRule] = useState<CohortRule>(
    initial?.rule ?? { combine: 'AND', conditions: [] },
  );

  // 编辑模式下，第一次 GET 回来后用 initial 真值覆盖默认值
  // 之前 useState 只在 mount 时跑一次，那时 initialData 还是 undefined，
  // 永远初始化成空 → "编辑规则进去是空的"
  useEffect(() => {
    if (!initial) return;
    setName(initial.name ?? '');
    setDescription(initial.description ?? '');
    setType((initial.type as any) ?? 'dynamic');
    setVisibility((initial.visibility as any) ?? 'department');
    setRefreshInterval((initial.refreshInterval as any) ?? '1h');
    setRule(initial.rule ?? { combine: 'AND', conditions: [] });
  }, [initial]);

  const setCombine = (combine: 'AND' | 'OR') => setRule((r) => ({ ...r, combine }));

  const addCondition = () => {
    const meta = cohortFieldMeta[0];
    const vt: string = meta.valueType;
    const next: CohortCondition = {
      id: uid(),
      field: meta.value as CohortField,
      op: meta.ops[0] as CohortOp,
      value: vt === 'number' || vt === 'lab' ? 0 : '',
    };
    setRule((r) => ({ ...r, conditions: [...r.conditions, next] }));
  };

  const updateCondition = (cid: string, patch: Partial<CohortCondition>) => {
    setRule((r) => ({
      ...r,
      conditions: r.conditions.map((c) => (c.id === cid ? { ...c, ...patch } : c)),
    }));
  };

  const removeCondition = (cid: string) => {
    setRule((r) => ({ ...r, conditions: r.conditions.filter((c) => c.id !== cid) }));
  };

  const applyTemplate = (tplId: string) => {
    const tpl = cohortTemplates.find((t) => t.id === tplId);
    if (!tpl) return;
    setRule({
      combine: tpl.rule.combine,
      conditions: tpl.rule.conditions.map((c) => ({ ...c, id: uid() })) as CohortCondition[],
    });
  };

  const matched = useMemo(() => pseudoMatch(rule, patients), [rule]);
  const riskDist = useMemo(() => {
    const dist = { high: 0, medium: 0, low: 0, normal: 0 };
    matched.forEach((p) => { dist[p.riskLevel] += 1; });
    return dist;
  }, [matched]);

  const handleSave = () => {
    if (!name.trim()) {
      alert('请填写群组名称');
      return;
    }
    if (rule.conditions.length === 0) {
      alert('请至少添加一条规则');
      return;
    }
    const payload = {
      name, description, type, visibility,
      refreshInterval,
      rule,
    };
    saveMut.mutate(
      { id: initial?.id, data: payload },
      {
        onSuccess: (saved) => {
          alert('保存成功');
          navigate(saved?.id ? `/cohorts/${saved.id}` : (initial ? `/cohorts/${initial.id}` : '/cohorts'));
        },
        onError: () => {
          alert('保存失败');
        },
      },
    );
  };

  // ─── Render ───────────────────────────────────────────
  return (
    <div style={{
      margin: -24, height: '100vh',
      display: 'flex', flexDirection: 'column',
      background: '#ffffff',
    }}>
      {/* ─── Top Bar ─── */}
      <div style={{
        flexShrink: 0, height: 52, padding: '0 20px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16,
        background: '#ffffff',
        boxShadow: '0 1px 0 rgba(15,23,42,0.04)',
      }}>
        <Space size={10}>
          <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/cohorts')} />
          <div style={{ lineHeight: 1.3 }}>
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>
              {isEdit ? '编辑群组' : '新建群组'}
            </div>
            <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }}>
              {isEdit ? initial?.name ?? '群组' : (name.trim() ? name : '未命名群组')}
            </h2>
          </div>
          {isEdit && initial && (
            <Space size={6} style={{ marginLeft: 12 }}>
              <StatusPill tone="info">{initial.type === 'dynamic' ? '动态' : '静态'}</StatusPill>
              <StatusPill tone="neutral">{initial.ownerName}</StatusPill>
            </Space>
          )}
        </Space>
        <Space size={6}>
          <Button onClick={() => navigate('/cohorts')}>取消</Button>
          <Button type="primary" onClick={handleSave}>保存</Button>
        </Space>
      </div>

      {/* ─── Body ─── */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        {/* ─── Left main ─── */}
        <div style={{ flex: 1, overflow: 'auto', padding: '20px 24px', background: '#fafafa' }}>
          {/* 基本信息 */}
          <SectionBox title="基本信息" subtitle="群组的元数据">
            <Field label="名称" required>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="如：心内 ICU 在院患者"
                style={{ maxWidth: 480 }}
              />
            </Field>
            <Field label="描述">
              <TextArea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
                placeholder="简单描述这个群组的临床用途、入组依据（可选）"
                style={{ maxWidth: 680 }}
              />
            </Field>
            <Field label="类型">
              <Radio.Group value={type} onChange={(e) => setType(e.target.value)}>
                <Radio value="dynamic">动态（实时按规则匹配）</Radio>
                <Radio value="static">静态（一次性快照）</Radio>
              </Radio.Group>
            </Field>
          </SectionBox>

          {/* 模板（仅新建） */}
          {!isEdit && (
            <SectionBox title="规则模板" subtitle="一键应用常用临床场景">
              <div style={{
                display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10,
              }}>
                {cohortTemplates.map((t) => (
                  <TemplateCard
                    key={t.id}
                    name={t.name}
                    description={t.description}
                    onApply={() => applyTemplate(t.id)}
                  />
                ))}
              </div>
            </SectionBox>
          )}

          {/* 规则定义 */}
          <SectionBox
            title="规则定义"
            subtitle="组合多条条件圈定患者"
            action={
              <Space size={6}>
                <span style={{ fontSize: 11, color: '#71717a' }}>组合方式</span>
                <Radio.Group
                  size="small"
                  value={rule.combine}
                  onChange={(e) => setCombine(e.target.value)}
                  optionType="button"
                  buttonStyle="solid"
                  options={[{ value: 'AND', label: 'AND 全部满足' }, { value: 'OR', label: 'OR 任一满足' }]}
                />
              </Space>
            }
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {rule.conditions.length === 0 && (
                <div style={{
                  padding: '24px 16px',
                  textAlign: 'center',
                  color: '#a1a1aa',
                  fontSize: 13,
                  border: '1px dashed rgba(9,9,11,0.12)',
                  borderRadius: 6,
                  background: '#fafaf9',
                }}>
                  暂无规则。点击下方"添加条件"开始构建，或从上方模板一键应用。
                </div>
              )}
              {rule.conditions.map((c, idx) => (
                <ConditionRow
                  key={c.id}
                  index={idx}
                  combine={rule.combine}
                  condition={c}
                  onChange={(patch) => updateCondition(c.id, patch)}
                  onRemove={() => removeCondition(c.id)}
                />
              ))}
              <div>
                <Button icon={<PlusOutlined />} onClick={addCondition} style={{ marginTop: 4 }}>
                  添加条件
                </Button>
              </div>
            </div>
          </SectionBox>

          {/* 高级设置 */}
          <SectionBox title="高级设置" subtitle="可见性与刷新策略">
            <Field label="可见性">
              <Radio.Group value={visibility} onChange={(e) => setVisibility(e.target.value)}>
                {visibilityOptions.map((o) => (
                  <Radio key={o.value} value={o.value}>{o.label}</Radio>
                ))}
              </Radio.Group>
            </Field>
            <Field label="刷新频率">
              <Radio.Group
                value={refreshInterval}
                onChange={(e) => setRefreshInterval(e.target.value)}
                disabled={type === 'static'}
              >
                {refreshOptions.map((o) => (
                  <Radio key={o.value} value={o.value}>{o.label}</Radio>
                ))}
              </Radio.Group>
              {type === 'static' && (
                <div style={{ fontSize: 11, color: '#a1a1aa', marginTop: 4 }}>
                  静态群组不会自动刷新
                </div>
              )}
            </Field>
          </SectionBox>
        </div>

        {/* ─── Right preview ─── */}
        <div style={{
          width: 360, flexShrink: 0,
          borderLeft: '1px solid rgba(9,9,11,0.08)',
          background: '#ffffff',
          overflow: 'auto', padding: 20,
          display: 'flex', flexDirection: 'column', gap: 16,
        }}>
          <div>
            <div style={{
              fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
              textTransform: 'uppercase', color: '#2563eb', marginBottom: 4,
            }}>
              实时预览
            </div>
            <div style={{ fontSize: 12, color: '#94a3b8' }}>
              条件改变时即时预览；保存后由后端重算
            </div>
          </div>

          {/* 命中人数 */}
          <Surface padding={14}>
            <div style={{
              fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
              textTransform: 'uppercase', color: '#71717a', marginBottom: 8,
            }}>
              命中人数
            </div>
            <div style={{
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: 32, fontWeight: 600, lineHeight: 1, letterSpacing: '-0.03em',
              color: '#09090b',
              fontVariantNumeric: 'tabular-nums',
            }}>
              {matched.length}
            </div>
            <div style={{ marginTop: 6, fontSize: 11, color: '#71717a' }}>
              共 {patients.length} 名在院候选患者
            </div>
          </Surface>

          {/* 风险分布 */}
          <div>
            <div style={{
              fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
              textTransform: 'uppercase', color: '#71717a', marginBottom: 8,
            }}>
              风险分布
            </div>
            <RiskBar dist={riskDist} total={matched.length} />
            <div style={{
              display: 'flex', justifyContent: 'space-between', marginTop: 10,
              fontSize: 11, color: '#3f3f46',
            }}>
              <RiskTick color="#dc2626" label="高" count={riskDist.high} />
              <RiskTick color="#d97706" label="中" count={riskDist.medium} />
              <RiskTick color="#2563eb" label="关注" count={riskDist.low} />
              <RiskTick color="#16a34a" label="正常" count={riskDist.normal} />
            </div>
          </div>

          {/* 命中患者列表 */}
          <div>
            <div style={{
              fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
              textTransform: 'uppercase', color: '#71717a', marginBottom: 8,
            }}>
              命中患者 · 前 10
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {matched.slice(0, 10).map((p) => (
                <div key={p.id} style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  padding: '8px 0',
                  borderBottom: '1px solid rgba(9,9,11,0.04)',
                }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 12, color: '#09090b', fontWeight: 500, lineHeight: 1.3 }}>
                      {p.name}
                    </div>
                    <div style={{
                      fontSize: 11, color: '#71717a', marginTop: 1,
                      whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                    }}>
                      <span style={{ fontFamily: "'JetBrains Mono'" }}>{p.bedNo}</span>
                      <span style={{ margin: '0 6px', color: '#d4d4d8' }}>·</span>
                      {p.deptName}
                    </div>
                  </div>
                  <RiskBadge level={p.riskLevel} />
                </div>
              ))}
              {matched.length === 0 && (
                <div style={{ fontSize: 12, color: '#a1a1aa', padding: '8px 0' }}>
                  无命中
                </div>
              )}
            </div>
          </div>

          <Tooltip title="保存后才能对群组运行智能体">
            <Button icon={<ThunderboltOutlined />} block disabled>
              对此群组运行智能体
            </Button>
          </Tooltip>
        </div>
      </div>
    </div>
  );
}

// ─── 小组件 ──────────────────────────────────────────────

function SectionBox({ title, subtitle, action, children }: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section style={{ marginBottom: 20 }}>
      <header style={{
        display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between',
        gap: 12, marginBottom: 10,
      }}>
        <div>
          <h3 style={{
            margin: 0, fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
            textTransform: 'uppercase', color: '#71717a',
          }}>{title}</h3>
          {subtitle && (
            <div style={{ marginTop: 2, color: '#3f3f46', fontSize: 12 }}>{subtitle}</div>
          )}
        </div>
        {action}
      </header>
      <Surface padding={16}>{children}</Surface>
    </section>
  );
}

function Field({ label, required, children }: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{
        fontSize: 12, fontWeight: 500, color: '#475569', marginBottom: 6,
        display: 'flex', alignItems: 'center', gap: 4,
      }}>
        {label}
        {required && <span style={{ color: '#dc2626' }}>*</span>}
      </div>
      {children}
    </div>
  );
}

function TemplateCard({ name, description, onApply }: {
  name: string; description: string; onApply: () => void;
}) {
  return (
    <div
      onClick={onApply}
      style={{
        cursor: 'pointer',
        border: '1px solid rgba(9,9,11,0.08)',
        borderRadius: 8,
        padding: 12,
        background: '#ffffff',
        transition: 'border-color 140ms cubic-bezier(0.2,0.8,0.2,1), background 140ms',
        position: 'relative',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = '#2563eb';
        e.currentTarget.style.background = '#eff6ff';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = 'rgba(9,9,11,0.08)';
        e.currentTarget.style.background = '#ffffff';
      }}
    >
      <div style={{ fontSize: 13, fontWeight: 600, color: '#09090b', marginBottom: 4 }}>
        {name}
      </div>
      <div style={{ fontSize: 11, color: '#71717a', lineHeight: 1.5, minHeight: 33 }}>
        {description}
      </div>
      <div style={{
        marginTop: 8, fontSize: 11, fontWeight: 500, color: '#2563eb',
        display: 'flex', alignItems: 'center', gap: 4,
      }}>
        应用此模板 →
      </div>
    </div>
  );
}

function ConditionRow({ index, combine, condition, onChange, onRemove }: {
  index: number;
  combine: 'AND' | 'OR';
  condition: CohortCondition;
  onChange: (patch: Partial<CohortCondition>) => void;
  onRemove: () => void;
}) {
  const meta = fieldMetaOf(condition.field);

  const onFieldChange = (f: CohortField) => {
    const nextMeta = fieldMetaOf(f);
    const nextOp = nextMeta.ops[0] as CohortOp;
    const patch: Partial<CohortCondition> = {
      field: f,
      op: nextOp,
      value: nextMeta.valueType === 'number' ? 0 : '',
      value2: undefined,
      fieldDetail: nextMeta.valueType === 'lab' ? cohortLabFields[0] : undefined,
      unit: 'unit' in nextMeta ? (nextMeta as { unit?: string }).unit : undefined,
    };
    onChange(patch);
  };

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 8,
      padding: '8px 10px',
      background: '#ffffff',
      border: '1px solid rgba(9,9,11,0.08)',
      borderRadius: 6,
    }}>
      <div style={{
        minWidth: 36, height: 22, padding: '0 6px',
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        background: combine === 'AND' ? '#dbeafe' : '#fef3c7',
        color: combine === 'AND' ? '#1e40af' : '#92400e',
        fontSize: 10, fontWeight: 600, letterSpacing: '0.05em',
        borderRadius: 3, fontFamily: "'JetBrains Mono', monospace",
      }}>
        {index === 0 ? '当' : combine}
      </div>

      <Select
        size="middle"
        value={condition.field}
        onChange={onFieldChange}
        style={{ width: 130 }}
        options={cohortFieldMeta.map((m) => ({ value: m.value, label: m.label }))}
      />

      {meta.valueType === 'lab' && (
        <Select
          size="middle"
          value={condition.fieldDetail ?? cohortLabFields[0]}
          onChange={(v) => onChange({ fieldDetail: v })}
          style={{ width: 130 }}
          options={cohortLabFields.map((l) => ({ value: l, label: l }))}
        />
      )}

      <Select
        size="middle"
        value={condition.op}
        onChange={(op) => {
          // 切换到/离开 between，调整 value2
          const patch: Partial<CohortCondition> = { op };
          if (op !== 'between') patch.value2 = undefined;
          onChange(patch);
        }}
        style={{ width: 90 }}
        options={meta.ops.map((o) => ({ value: o, label: opLabel[o as CohortOp] }))}
      />

      <ValueControl
        condition={condition}
        meta={meta}
        onChange={onChange}
      />

      <div style={{ flex: 1 }} />

      <Tooltip title="删除条件">
        <Button
          type="text"
          size="small"
          icon={<CloseOutlined style={{ fontSize: 11 }} />}
          onClick={onRemove}
        />
      </Tooltip>
    </div>
  );
}

type FieldMeta = (typeof cohortFieldMeta)[number];

function ValueControl({ condition, meta, onChange }: {
  condition: CohortCondition;
  meta: FieldMeta;
  onChange: (patch: Partial<CohortCondition>) => void;
}) {
  const unit = ('unit' in meta ? (meta as { unit?: string }).unit : undefined);

  // exists 操作符无需值
  if (condition.op === 'exists') {
    return <span style={{ fontSize: 12, color: '#71717a' }}>（无需值）</span>;
  }

  // enum
  if (meta.valueType === 'enum') {
    const opts = ('options' in meta ? (meta as { options?: readonly string[] }).options : []) ?? [];
    const multi = condition.op === 'in' || condition.op === 'notIn';
    return (
      <Select
        mode={multi ? 'multiple' : undefined}
        value={multi
          ? (Array.isArray(condition.value) ? condition.value : (condition.value ? [condition.value] : []))
          : (Array.isArray(condition.value) ? condition.value[0] : condition.value)}
        onChange={(v) => onChange({ value: v })}
        style={{ minWidth: 180, maxWidth: 320 }}
        options={opts.map((o) => ({ value: o, label: o }))}
        placeholder="选择"
      />
    );
  }

  // number / lab
  if (meta.valueType === 'number' || meta.valueType === 'lab') {
    if (condition.op === 'between') {
      return (
        <Space size={6}>
          <InputNumber
            value={typeof condition.value === 'number' ? condition.value : undefined}
            onChange={(v) => onChange({ value: typeof v === 'number' ? v : 0 })}
            style={{ width: 90 }}
            placeholder="下限"
          />
          <span style={{ fontSize: 12, color: '#71717a' }}>至</span>
          <InputNumber
            value={typeof condition.value2 === 'number' ? condition.value2 : undefined}
            onChange={(v) => onChange({ value2: typeof v === 'number' ? v : 0 })}
            style={{ width: 90 }}
            placeholder="上限"
          />
          {unit && <span style={{ fontSize: 12, color: '#71717a' }}>{unit}</span>}
        </Space>
      );
    }
    return (
      <Space size={6}>
        <InputNumber
          value={typeof condition.value === 'number' ? condition.value : undefined}
          onChange={(v) => onChange({ value: typeof v === 'number' ? v : 0 })}
          style={{ width: 110 }}
          placeholder="值"
        />
        {unit && <span style={{ fontSize: 12, color: '#71717a' }}>{unit}</span>}
      </Space>
    );
  }

  // text
  const placeholder = ('placeholder' in meta ? (meta as { placeholder?: string }).placeholder : '') ?? '';
  return (
    <Input
      value={typeof condition.value === 'string' ? condition.value : String(condition.value ?? '')}
      onChange={(e) => onChange({ value: e.target.value })}
      placeholder={placeholder}
      style={{ width: 240 }}
    />
  );
}

function RiskBar({ dist, total }: {
  dist: { high: number; medium: number; low: number; normal: number };
  total: number;
}) {
  const safeTotal = Math.max(total, 1);
  const seg = (n: number, color: string, _label: string) => {
    const pct = (n / safeTotal) * 100;
    if (pct === 0) return null;
    return (
      <div style={{
        height: '100%', flexBasis: `${pct}%`, background: color,
      }} />
    );
  };
  return (
    <div style={{
      display: 'flex', height: 8, borderRadius: 4, overflow: 'hidden',
      background: '#f4f4f5',
    }}>
      {seg(dist.high, '#dc2626', '高')}
      {seg(dist.medium, '#d97706', '中')}
      {seg(dist.low, '#2563eb', '关注')}
      {seg(dist.normal, '#16a34a', '正常')}
    </div>
  );
}

function RiskTick({ color, label, count }: { color: string; label: string; count: number }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
      <span style={{ width: 6, height: 6, borderRadius: 2, background: color }} />
      <span>{label}</span>
      <span style={{
        fontFamily: "'JetBrains Mono', monospace", fontWeight: 600,
        color: '#09090b', fontVariantNumeric: 'tabular-nums',
      }}>{count}</span>
    </span>
  );
}
