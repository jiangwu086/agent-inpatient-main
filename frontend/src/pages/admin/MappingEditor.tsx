// Mapping 编辑器 (/admin/mappings/new | /admin/mappings/:id/edit)
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Space, Input, Select, Radio, message } from 'antd';
import {
  ArrowLeftOutlined, SaveOutlined, ThunderboltOutlined, PlusOutlined,
  CheckCircleOutlined,
} from '@ant-design/icons';
import { useHideChromeOnMount } from '@/stores/ui';
import { mappingRules, connectorsFull } from '@/mock';
import { Surface, StatusPill } from '@/components/ui';
import type { MappingRuleItem, MappingFieldRule, MappingRuleType } from '@/types';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const typeMeta: Record<MappingRuleType, { label: string; color: string; desc: string }> = {
  direct:      { label: '直连',     color: '#2563eb', desc: '原样拷贝，仅做类型适配' },
  value_map:   { label: '值映射',   color: '#0891b2', desc: '枚举值翻译，1→male, 2→female' },
  dictionary:  { label: '字典查找', color: '#0891b2', desc: '通过字典对齐到标准编码（药品/ICD/LOINC）' },
  expression:  { label: '表达式',   color: '#7c3aed', desc: 'DSL 表达式：sha256/concat/dateAdd 等' },
  llm_extract: { label: 'LLM 抽取', color: '#dc2626', desc: '从非结构化文本中抽取，用 prompt 控制' },
  constant:    { label: '常量',     color: '#71717a', desc: '固定值' },
};

export default function MappingEditor() {
  useHideChromeOnMount();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isNew = !id;

  const initial: MappingRuleItem = useMemo(() => {
    if (isNew) return mappingRules[0]; // placeholder for new
    return mappingRules.find((m) => String(m.id) === id) ?? mappingRules[0];
  }, [id, isNew]);

  const [fields, setFields] = useState<MappingFieldRule[]>(initial.fields ?? []);
  const [selectedId, setSelectedId] = useState<string | null>(fields[0]?.id ?? null);
  const [sampleInput, setSampleInput] = useState<string>(initial.sampleInput ?? '{\n  "PAT_ID": "P00012345"\n}');
  const [sampleOutput, setSampleOutput] = useState<string>(initial.sampleOutput ?? '{}');

  const selected = fields.find((f) => f.id === selectedId);

  const updateSelected = (patch: Partial<MappingFieldRule>) => {
    if (!selected) return;
    setFields((prev) => prev.map((f) => f.id === selected.id ? { ...f, ...patch } : f));
  };

  const addField = () => {
    const newF: MappingFieldRule = {
      id: `f-${Date.now()}`,
      sourceField: 'NEW_FIELD', sourceType: 'VARCHAR',
      sample: '',
      targetField: 'patient.new_field', targetType: 'string',
      type: 'direct', coverage: 0,
    };
    setFields((prev) => [...prev, newF]);
    setSelectedId(newF.id);
  };

  return (
    <div style={{ margin: -24, height: '100vh', display: 'flex', flexDirection: 'column', background: '#ffffff' }}>
      {/* Banner */}
      <div style={{ flexShrink: 0, padding: '10px 20px 12px', background: '#ffffff', boxShadow: '0 1px 0 rgba(15,23,42,0.04)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <Space size={12} style={{ minWidth: 0 }}>
            <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate(isNew ? '/admin/mappings' : `/admin/mappings/${id}`)} />
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#2563eb', marginBottom: 2 }}>
                Mapping {isNew ? '新建' : '编辑'}
              </div>
              <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
                {isNew ? '新建 Mapping' : (
                  <>
                    <code style={{ fontFamily: MONO, fontSize: 14, color: '#0f172a' }}>{initial.code}</code>
                    <span style={{ fontFamily: MONO, fontSize: 12, color: '#94a3b8', fontWeight: 400 }}>v{initial.version + 1}</span>
                  </>
                )}
                <StatusPill tone="warning" dot>编辑中（draft）</StatusPill>
              </h2>
              {!isNew && <div style={{ fontSize: 11, color: '#71717a', marginTop: 2 }}>
                {initial.connectorName} · 目标资源 {initial.resourceLabel} · 字段 {fields.length}
              </div>}
            </div>
          </Space>
          <Space size={6}>
            <Button size="small" icon={<ThunderboltOutlined />}
              onClick={() => { setSampleOutput(initial.sampleOutput ?? sampleOutput); message.success('实时预览已刷新'); }}
            >预览</Button>
            <Button size="small">保存草稿</Button>
            <Button size="small" type="primary" icon={<SaveOutlined />}
              onClick={() => { message.success(isNew ? 'Mapping 已创建（mock）' : 'Mapping 已保存（mock）'); navigate(isNew ? '/admin/mappings' : `/admin/mappings/${id}`); }}>
              发布 v{(initial.version ?? 0) + 1}
            </Button>
          </Space>
        </div>
      </div>

      {/* 3-pane */}
      <div style={{ flex: 1, overflow: 'auto', display: 'flex', flexWrap: 'wrap', gap: 1, background: '#e5e7eb' }}>
        {/* 左：源字段 */}
        <div style={{ background: '#ffffff', overflowY: 'auto', flex: '1 1 320px', minWidth: 0 }}>
          <div style={{ padding: '10px 12px', borderBottom: '1px solid rgba(9,9,11,0.04)', position: 'sticky', top: 0, background: '#ffffff', zIndex: 1 }}>
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 8 }}>
              源字段 ({fields.length})
            </div>
            <Button size="small" type="dashed" icon={<PlusOutlined />} block onClick={addField}>添加字段</Button>
          </div>
          {fields.map((f) => (
            <div
              key={f.id}
              onClick={() => setSelectedId(f.id)}
              style={{
                padding: '8px 12px', borderBottom: '1px solid rgba(9,9,11,0.03)', cursor: 'pointer',
                background: selectedId === f.id ? '#eff6ff' : 'transparent',
                borderLeft: selectedId === f.id ? '3px solid #2563eb' : '3px solid transparent',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <code style={{ fontFamily: MONO, fontSize: 12, fontWeight: 500, color: '#0f172a' }}>{f.sourceField}</code>
                <span style={{
                  padding: '0 4px', borderRadius: 2, fontSize: 9, fontFamily: MONO, fontWeight: 600,
                  background: `${typeMeta[f.type].color}11`, color: typeMeta[f.type].color,
                }}>{typeMeta[f.type].label}</span>
              </div>
              <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 2, fontFamily: MONO }}>{f.sourceType}</div>
              <div style={{ fontSize: 11, color: '#475569', marginTop: 3 }}>
                <span style={{ color: '#2563eb', marginRight: 4 }}>→</span>
                <code style={{ fontFamily: MONO }}>{f.targetField}</code>
              </div>
            </div>
          ))}
          {fields.length === 0 && (
            <div style={{ padding: 30, textAlign: 'center', color: '#a1a1aa', fontSize: 12 }}>
              暂无字段，点击「添加字段」
            </div>
          )}
        </div>

        {/* 中：规则编辑 */}
        <div style={{ background: '#f8fafc', overflowY: 'auto', padding: 16, flex: '2 1 480px', minWidth: 0 }}>
          {!selected ? (
            <div style={{ padding: 40, textAlign: 'center', color: '#a1a1aa', fontSize: 13 }}>
              请在左侧选择一个字段
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <Surface padding={14}>
                <SectionHeader title="源字段 ↔ 目标字段" />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 30px 1fr', gap: 8, alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: 10, color: '#94a3b8', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 4 }}>源字段</div>
                    <Input value={selected.sourceField} onChange={(e) => updateSelected({ sourceField: e.target.value })} style={{ fontFamily: MONO }} />
                    <Input value={selected.sourceType} onChange={(e) => updateSelected({ sourceType: e.target.value })} style={{ fontFamily: MONO, marginTop: 6 }} placeholder="VARCHAR / CLOB / ..." />
                    <Input value={selected.sample ?? ''} onChange={(e) => updateSelected({ sample: e.target.value })} style={{ marginTop: 6 }} placeholder="样例值（用于实时预览）" />
                  </div>
                  <div style={{ textAlign: 'center', color: '#2563eb', fontSize: 18 }}>→</div>
                  <div>
                    <div style={{ fontSize: 10, color: '#94a3b8', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 4 }}>目标字段</div>
                    <Input value={selected.targetField} onChange={(e) => updateSelected({ targetField: e.target.value })} style={{ fontFamily: MONO }} />
                    <Input value={selected.targetType} onChange={(e) => updateSelected({ targetType: e.target.value })} style={{ fontFamily: MONO, marginTop: 6 }} placeholder="string / int / enum / array / object" />
                    <div style={{ marginTop: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <input type="checkbox" checked={!!selected.required} onChange={(e) => updateSelected({ required: e.target.checked })} />
                      <span style={{ fontSize: 12, color: '#475569' }}>必填字段</span>
                    </div>
                  </div>
                </div>
              </Surface>

              <Surface padding={14}>
                <SectionHeader title="映射类型" subtitle="选择不同类型，下方会显示对应的配置表单" />
                <Radio.Group value={selected.type} onChange={(e) => updateSelected({ type: e.target.value })} style={{ width: '100%' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
                    {(Object.keys(typeMeta) as MappingRuleType[]).map((t) => {
                      const meta = typeMeta[t];
                      const isActive = selected.type === t;
                      return (
                        <label key={t} style={{
                          padding: '8px 10px', borderRadius: 6, cursor: 'pointer',
                          border: isActive ? `1.5px solid ${meta.color}` : '1px solid rgba(9,9,11,0.08)',
                          background: isActive ? `${meta.color}08` : '#ffffff',
                          display: 'block',
                        }}>
                          <input type="radio" value={t} checked={isActive} onChange={() => updateSelected({ type: t })} style={{ display: 'none' }} />
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span style={{ width: 6, height: 6, borderRadius: '50%', background: meta.color }} />
                            <span style={{ fontWeight: 600, fontSize: 12, color: isActive ? meta.color : '#0f172a' }}>{meta.label}</span>
                          </div>
                          <div style={{ fontSize: 10, color: '#71717a', marginTop: 4, lineHeight: 1.5 }}>{meta.desc}</div>
                        </label>
                      );
                    })}
                  </div>
                </Radio.Group>
              </Surface>

              <Surface padding={14}>
                <SectionHeader title={`${typeMeta[selected.type].label} · 转换配置`} />
                {selected.type === 'direct' && (
                  <div style={{ fontSize: 12, color: '#71717a' }}>
                    直连：原值拷贝到目标字段，仅做类型适配。无额外配置。
                  </div>
                )}
                {selected.type === 'value_map' && (
                  <div>
                    <div style={{ fontSize: 11, color: '#71717a', marginBottom: 6 }}>枚举值映射 JSON：</div>
                    <Input.TextArea
                      rows={5}
                      value={selected.transformation ?? '{"1":"male","2":"female","9":"unknown"}'}
                      onChange={(e) => updateSelected({ transformation: e.target.value })}
                      style={{ fontFamily: MONO, fontSize: 11 }}
                    />
                    <div style={{ marginTop: 8 }}>
                      <span style={{ fontSize: 11, color: '#71717a' }}>默认值：</span>
                      <Input
                        value={selected.defaultValue ?? ''}
                        onChange={(e) => updateSelected({ defaultValue: e.target.value })}
                        style={{ width: 180, fontFamily: MONO, marginLeft: 8 }}
                        placeholder="unknown"
                      />
                    </div>
                  </div>
                )}
                {selected.type === 'dictionary' && (
                  <div>
                    <div style={{ fontSize: 11, color: '#71717a', marginBottom: 6 }}>字典编码（dictCode）：</div>
                    <Select
                      value={selected.transformation ?? ''}
                      onChange={(v) => updateSelected({ transformation: v })}
                      style={{ width: '100%' }}
                      options={[
                        { value: 'drug_xy_to_atc', label: 'drug_xy_to_atc · 院内药品 → ATC' },
                        { value: 'dept_standard_xy', label: 'dept_standard_xy · 院内科室 → 国家标准' },
                        { value: 'ethnicity_gb3304', label: 'ethnicity_gb3304 · 民族 GB3304' },
                        { value: 'insurance_type_xy', label: 'insurance_type_xy · 医保类型' },
                        { value: 'icd10_xy_standard', label: 'icd10_xy_standard · ICD-10 对齐' },
                        { value: 'loinc_xy_standard', label: 'loinc_xy_standard · LOINC 对齐' },
                      ]}
                    />
                    <div style={{ marginTop: 8, fontSize: 11, color: '#71717a' }}>
                      未找到对齐时使用：
                      <Radio.Group
                        size="small"
                        value="passthrough"
                        style={{ marginLeft: 8 }}
                      >
                        <Radio value="passthrough">保留原值</Radio>
                        <Radio value="default">用默认值</Radio>
                        <Radio value="fail">失败</Radio>
                      </Radio.Group>
                    </div>
                  </div>
                )}
                {selected.type === 'expression' && (
                  <div>
                    <div style={{ fontSize: 11, color: '#71717a', marginBottom: 6 }}>DSL 表达式（支持 sha256 / md5 / concat / dateAdd / parseInt 等）：</div>
                    <Input.TextArea
                      rows={4}
                      value={selected.transformation ?? 'sha256(value)'}
                      onChange={(e) => updateSelected({ transformation: e.target.value })}
                      style={{ fontFamily: MONO, fontSize: 12 }}
                    />
                    <div style={{ marginTop: 8, fontSize: 11, color: '#94a3b8' }}>
                      可用变量：<code style={{ fontFamily: MONO, color: '#2563eb' }}>value</code>（源值）、<code style={{ fontFamily: MONO, color: '#2563eb' }}>$record</code>（整条原始记录）、<code style={{ fontFamily: MONO, color: '#2563eb' }}>$now</code>
                    </div>
                  </div>
                )}
                {selected.type === 'llm_extract' && (
                  <div>
                    <div style={{ fontSize: 11, color: '#71717a', marginBottom: 6 }}>LLM 抽取 Prompt（引用 prompt 配置版本）：</div>
                    <Input.TextArea
                      rows={4}
                      value={selected.transformation ?? 'prompt: extract_allergies_v3'}
                      onChange={(e) => updateSelected({ transformation: e.target.value })}
                      style={{ fontFamily: MONO, fontSize: 12 }}
                    />
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginTop: 8 }}>
                      <div>
                        <div style={{ fontSize: 11, color: '#71717a' }}>模型</div>
                        <Select size="small" defaultValue="qwen2.5-7b" style={{ width: '100%' }} options={[
                          { value: 'qwen2.5-7b', label: 'Qwen2.5-7B' },
                          { value: 'qwen2.5-14b', label: 'Qwen2.5-14B' },
                        ]} />
                      </div>
                      <div>
                        <div style={{ fontSize: 11, color: '#71717a' }}>超时</div>
                        <Input size="small" defaultValue="30s" style={{ fontFamily: MONO }} />
                      </div>
                      <div>
                        <div style={{ fontSize: 11, color: '#71717a' }}>置信度阈值</div>
                        <Input size="small" defaultValue="0.7" style={{ fontFamily: MONO }} />
                      </div>
                    </div>
                  </div>
                )}
                {selected.type === 'constant' && (
                  <div>
                    <div style={{ fontSize: 11, color: '#71717a', marginBottom: 6 }}>固定值：</div>
                    <Input value={selected.defaultValue ?? ''} onChange={(e) => updateSelected({ defaultValue: e.target.value })} style={{ fontFamily: MONO }} />
                  </div>
                )}
              </Surface>

              <Surface padding={14}>
                <SectionHeader title="备注" />
                <Input.TextArea rows={2} value={selected.note ?? ''} onChange={(e) => updateSelected({ note: e.target.value })} placeholder="为这个字段映射写一点说明..." />
              </Surface>
            </div>
          )}
        </div>

        {/* 右：实时预览 */}
        <div style={{ background: '#ffffff', overflowY: 'auto', display: 'flex', flexDirection: 'column', flex: '1 1 380px', minWidth: 0 }}>
          <div style={{ padding: '10px 12px', borderBottom: '1px solid rgba(9,9,11,0.04)', position: 'sticky', top: 0, background: '#ffffff', zIndex: 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>
                实时预览
              </div>
              <span style={{ fontSize: 11, color: '#16a34a', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <CheckCircleOutlined /> schema OK
              </span>
            </div>
            <div style={{ fontSize: 11, color: '#94a3b8' }}>
              修改左侧字段时，输出会按当前 mapping 重新计算
            </div>
          </div>

          <div style={{ padding: 12 }}>
            <div style={{ fontSize: 10, color: '#94a3b8', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 6 }}>
              输入 · 源记录
            </div>
            <textarea
              value={sampleInput}
              onChange={(e) => setSampleInput(e.target.value)}
              style={{
                width: '100%', minHeight: 140, padding: 10,
                background: '#0f172a', color: '#e2e8f0', border: 'none', borderRadius: 6,
                fontFamily: MONO, fontSize: 11, lineHeight: 1.55, resize: 'vertical', outline: 'none',
              }}
            />

            <div style={{ fontSize: 10, color: '#94a3b8', letterSpacing: '0.06em', textTransform: 'uppercase', margin: '12px 0 6px' }}>
              输出 · CDR 资源
            </div>
            <pre style={{
              width: '100%', minHeight: 200, margin: 0, padding: 10,
              background: '#0f172a', color: '#e2e8f0', borderRadius: 6,
              fontFamily: MONO, fontSize: 11, lineHeight: 1.55,
              overflow: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-word',
            }}>{sampleOutput}</pre>

            <Button block size="small" style={{ marginTop: 10 }} icon={<ThunderboltOutlined />}
              onClick={() => { message.success('已重新计算（mock）'); }}>
              重新计算
            </Button>
          </div>

          <div style={{ padding: 12, borderTop: '1px solid rgba(9,9,11,0.04)' }}>
            <div style={{ fontSize: 10, color: '#94a3b8', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 8 }}>
              基础信息
            </div>
            <KV k="目标 connector" v={connectorsFull.find((c) => c.id === initial.connectorId)?.name ?? '—'} />
            <KV k="目标资源" v={initial.resourceLabel} />
            <KV k="资源类型" v={initial.resourceType} mono />
            <KV k="当前版本" v={`v${initial.version}`} mono />
            <KV k="字段数" v={String(fields.length)} mono />
          </div>
        </div>
      </div>
    </div>
  );
}

function SectionHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <h3 style={{ margin: 0, fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>{title}</h3>
      {subtitle && <div style={{ marginTop: 2, color: '#3f3f46', fontSize: 12 }}>{subtitle}</div>}
    </div>
  );
}

function KV({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '5px 0', borderBottom: '1px solid rgba(9,9,11,0.04)', gap: 12 }}>
      <span style={{ fontSize: 11, color: '#71717a' }}>{k}</span>
      <span style={{
        fontSize: 12, color: '#09090b', fontWeight: 500, textAlign: 'right', wordBreak: 'break-all',
        ...(mono ? { fontFamily: MONO } : {}),
      }}>{v}</span>
    </div>
  );
}
