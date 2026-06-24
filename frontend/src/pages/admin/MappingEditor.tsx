// Mapping 编辑器 (/admin/mappings/new | /admin/mappings/:id/edit)
import { useMemo, useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Space, Input, Select, Radio, Modal, Collapse, message } from 'antd';
import {
  ArrowLeftOutlined, SaveOutlined, ThunderboltOutlined, PlusOutlined,
  CheckCircleOutlined,
} from '@ant-design/icons';
import { useHideChromeOnMount } from '@/stores/ui';
import { Surface, StatusPill } from '@/components/ui';
import { useApiQuery } from '@/hooks/useApi';
import { mappingApi, connectorApi } from '@/api/connector';
import type { MappingRuleItem, MappingFieldRule, MappingRuleType, ConnectorItem } from '@/types';

const NEW_MAPPING_DRAFT: MappingRuleItem = {
  id: 0, code: '', connectorId: 0, connectorName: '', resourceType: 'patient',
  resourceLabel: '', status: 'draft', version: 0, coverage: 0, llmFieldCount: 0,
  totalFields: 0, mappedFields: 0, fields: [], sampleInput: '', sampleOutput: '',
  lastModifiedAt: new Date().toISOString(), lastModifiedBy: '', createdAt: new Date().toISOString(),
} as unknown as MappingRuleItem;

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const typeMeta: Record<MappingRuleType, { label: string; color: string; desc: string }> = {
  direct:      { label: '直连',     color: '#2563eb', desc: '原样拷贝，仅做类型适配' },
  value_map:   { label: '值映射',   color: '#0891b2', desc: '枚举值翻译，1→male, 2→female' },
  dictionary:  { label: '字典查找', color: '#0891b2', desc: '通过字典对齐到标准编码（药品/ICD/LOINC）' },
  expression:  { label: '表达式',   color: '#7c3aed', desc: 'DSL：sha256/lower/upper/date_format/regex_extract/coalesce/concat/substring/replace/parse_int/parse_decimal' },
  llm_extract: { label: 'LLM 抽取', color: '#dc2626', desc: '从非结构化文本抽取，调 ai-engine /v1/extract' },
  constant:    { label: '常量',     color: '#71717a', desc: '固定值' },
  filter:      { label: '过滤',     color: '#ea580c', desc: '本行级开关：条件不满足则跳过整行（不产出 CDR）' },
};

const EXPRESSION_PRESETS: { label: string; code: string }[] = [
  { label: '哈希',         code: 'sha256(.)' },
  { label: '转小写',       code: 'lower(.)' },
  { label: '日期重格式',   code: "date_format(.,'yyyy-MM-dd')" },
  { label: '正则提取',     code: "regex_extract(.,'(\\\\d+)')" },
  { label: '空值兜底',     code: "coalesce(.,'unknown')" },
  { label: '字符串拼接',   code: "concat('PAT-',.)" },
  { label: '截取',         code: 'substring(.,0,8)' },
  { label: '替换',         code: "replace(.,' ','')" },
];

const FILTER_PRESETS: { label: string; code: string }[] = [
  { label: '不为空',       code: '{"op":"notnull"}' },
  { label: '等于',         code: '{"op":"eq","value":"active"}' },
  { label: '不等于',       code: '{"op":"ne","value":"deleted"}' },
  { label: '在枚举内',     code: '{"op":"in","values":["1","2","M","F"]}' },
  { label: '正则匹配',     code: '{"op":"regex","pattern":"^[0-9]+$"}' },
  { label: '大于',         code: '{"op":"gt","value":0}' },
];

export default function MappingEditor() {
  useHideChromeOnMount();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isNew = !id;

  const { data: mappingData } = useApiQuery(['connector', 'mapping', id], () => mappingApi.get(id!), { enabled: !isNew });
  const { data: connectorPage } = useApiQuery(['connector', 'connectors'], () => connectorApi.list({ page: 1, size: 200 }));
  const connectorsFull: ConnectorItem[] = connectorPage?.items ?? [];
  const initial: MappingRuleItem = isNew ? NEW_MAPPING_DRAFT : (mappingData ?? NEW_MAPPING_DRAFT);

  const [fields, setFields] = useState<MappingFieldRule[]>(initial.fields ?? []);
  const [selectedId, setSelectedId] = useState<string | null>(fields[0]?.id ?? null);
  const DEFAULT_SAMPLE = '{\n  "PAT_ID": "P00012345",\n  "PAT_NAME": "张三",\n  "PAT_SEX_CODE": "1",\n  "PAT_BIRTH_DATE": "1960-03-15"\n}';
  const [sampleInput, setSampleInput] = useState<string>(
    (initial.sampleInput && initial.sampleInput.trim()) ? initial.sampleInput : DEFAULT_SAMPLE);
  const [sampleOutput, setSampleOutput] = useState<string>(initial.sampleOutput ?? '{}');
  const [previewError, setPreviewError] = useState<string | null>(null);

  // 基础信息（新建态必填；编辑态从 initial 反填）
  const [meta, setMeta] = useState<{ code: string; description: string; connectorId?: number; resourceType: string }>({
    code: initial.code ?? '',
    description: (initial as any).description ?? '',
    connectorId: initial.connectorId || undefined,
    resourceType: initial.resourceType || 'patient',
  });
  const [sniffOpen, setSniffOpen] = useState(false);
  const [sniffText, setSniffText] = useState('');

  // 实时计算：根据 fields 配置把 sampleInput 转成 CDR 输出
  const recompute = () => {
    try {
      const src = JSON.parse(sampleInput);
      const out: Record<string, unknown> = {};
      for (const f of fields) {
        const sourceVal = (src as Record<string, unknown>)[f.sourceField];
        let val: unknown;
        switch (f.type) {
          case 'direct':
            val = sourceVal ?? f.defaultValue ?? null;
            break;
          case 'value_map': {
            // transformation 形如 '{"1":"male","2":"female","9":"unknown"}'
            let map: Record<string, unknown> = {};
            try { map = f.transformation ? JSON.parse(f.transformation) : {}; } catch { /* ignore parse error */ }
            const key = sourceVal == null ? '' : String(sourceVal);
            val = (key in map) ? map[key] : (sourceVal ?? f.defaultValue ?? null);
            break;
          }
          case 'constant':
            val = f.transformation ?? f.defaultValue ?? null;
            break;
          case 'expression':
            val = `[expression: ${f.transformation ?? ''}]`;
            break;
          case 'dictionary':
            val = `[字典 ${f.transformation ?? '?'}: 查到的标准码（需后端）]`;
            break;
          case 'llm_extract':
            val = `[LLM 抽取（prompt：${(f.transformation ?? '').slice(0, 40)}... 需 ai-engine）]`;
            break;
          case 'filter': {
            // 客户端预览：只标注是否会跳过本行
            try {
              const cfg = JSON.parse(f.transformation ?? '{}');
              const v = sourceVal == null ? '' : String(sourceVal);
              let pass = true;
              switch (cfg.op) {
                case 'notnull': pass = !!v; break;
                case 'isnull':  pass = !v; break;
                case 'eq':      pass = v === String(cfg.value ?? ''); break;
                case 'ne':      pass = v !== String(cfg.value ?? ''); break;
                case 'in':      pass = Array.isArray(cfg.values) && cfg.values.map(String).includes(v); break;
                case 'regex':   pass = new RegExp(cfg.pattern ?? '').test(v); break;
                case 'gt':      pass = Number(v) > Number(cfg.value ?? 0); break;
                case 'lt':      pass = Number(v) < Number(cfg.value ?? 0); break;
                case 'gte':     pass = Number(v) >= Number(cfg.value ?? 0); break;
                case 'lte':     pass = Number(v) <= Number(cfg.value ?? 0); break;
              }
              if (!pass) {
                setSampleOutput(JSON.stringify({ __skipped: true, reason: `filter on ${f.sourceField}` }, null, 2));
                return;
              }
            } catch { /* ignore */ }
            continue;   // filter 规则本身不产出字段
          }
          default:
            val = sourceVal;
        }
        // 写入 targetField，支持 a.b.c 嵌套
        const parts = (f.targetField ?? '').split('.').filter(Boolean);
        if (parts.length === 0) continue;
        let cur: Record<string, unknown> = out;
        for (let i = 0; i < parts.length - 1; i++) {
          if (typeof cur[parts[i]] !== 'object' || cur[parts[i]] == null) cur[parts[i]] = {};
          cur = cur[parts[i]] as Record<string, unknown>;
        }
        cur[parts[parts.length - 1]] = val;
      }
      setSampleOutput(JSON.stringify(out, null, 2));
      setPreviewError(null);
    } catch (e: any) {
      setPreviewError(e?.message ?? '解析失败');
    }
  };

  // sampleInput / fields 变化时自动重算
  useEffect(() => { recompute(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [sampleInput, fields]);

  const selected = fields.find((f) => f.id === selectedId);

  const updateSelected = (patch: Partial<MappingFieldRule>) => {
    if (!selected) return;
    setFields((prev) => prev.map((f) => f.id === selected.id ? { ...f, ...patch } : f));
  };

  /** 从一段样例 JSON 嗅探出所有顶层（含一层嵌套）字段，生成 direct 规则草稿 */
  const sniffFieldsFromJson = (text: string) => {
    let parsed: unknown;
    try { parsed = JSON.parse(text); } catch (e: any) { message.error(`JSON 解析失败：${e?.message}`); return; }
    // 数组 → 取第一条
    if (Array.isArray(parsed) && parsed.length > 0) parsed = parsed[0];
    if (!parsed || typeof parsed !== 'object') { message.error('需要一个 JSON 对象或对象数组'); return; }

    const pairs: { source: string; target: string; sample: string; sourceType: string }[] = [];
    const visit = (obj: Record<string, unknown>, prefix = '') => {
      for (const [k, v] of Object.entries(obj)) {
        const src = prefix ? `${prefix}.${k}` : k;
        if (v && typeof v === 'object' && !Array.isArray(v)) {
          visit(v as Record<string, unknown>, src);
        } else {
          const sample = v == null ? '' : String(v);
          const sourceType = typeof v === 'number' ? 'NUMBER' : typeof v === 'boolean' ? 'BOOLEAN' : 'VARCHAR';
          pairs.push({ source: src, target: guessTarget(src, meta.resourceType), sample, sourceType });
        }
      }
    };
    visit(parsed as Record<string, unknown>);

    if (pairs.length === 0) { message.warning('未发现可嗅探的字段'); return; }
    const ts = Date.now();
    const newFields: MappingFieldRule[] = pairs.map((p, i) => ({
      id: `sniff-${ts}-${i}`,
      sourceField: p.source, sourceType: p.sourceType, sample: p.sample,
      targetField: p.target, targetType: 'string',
      type: 'direct', coverage: 0,
    } as MappingFieldRule));
    setFields((prev) => {
      // 合并：已有同 sourceField 的不覆盖，新的追加
      const existing = new Set(prev.map((f) => f.sourceField));
      return [...prev, ...newFields.filter((f) => !existing.has(f.sourceField))];
    });
    setSelectedId(newFields[0].id);
    setSampleInput(text);   // 顺便把这段 JSON 设为预览输入
    setSniffOpen(false);
    message.success(`已嗅探 ${newFields.length} 个字段（追加，不覆盖原有）`);
  };

  /** 把 HIS 字段名猜成 CDR 目标字段路径 */
  function guessTarget(src: string, resource: string): string {
    const k = src.toLowerCase().replace(/[^a-z0-9]/g, '');
    const root = resource.toLowerCase();
    const map: Record<string, string> = {
      patid: 'id', patientid: 'id', id: 'id',
      patname: 'name', patientname: 'name', name: 'name',
      patsexcode: 'gender', sex: 'gender', sexcode: 'gender', gender: 'gender',
      patbirthdate: 'birthDate', birthdate: 'birthDate', birthday: 'birthDate',
      encounterid: 'patientSourceId', visitno: 'patientSourceId',
      drugcode: 'drugCode', drugname: 'drugName',
      atccode: 'atcCode',
      observedat: 'observedAt', resultvalue: 'valueQuantity', resultunit: 'valueUnit',
    };
    const guess = map[k];
    if (guess) return `${root}.${guess}`;
    return `${root}.${src.replace(/[^a-zA-Z0-9_]/g, '_').toLowerCase()}`;
  }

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
            <Button size="small"
              onClick={async () => {
                if (!meta.code || !meta.connectorId || !meta.resourceType) {
                  message.error('请先在右栏"基础信息"填写编码 / 目标 Connector / 资源类型');
                  return;
                }
                try {
                  const payload = {
                    code: meta.code,
                    description: meta.description,
                    connectorId: meta.connectorId,
                    targetResource: meta.resourceType,
                    resourceType: meta.resourceType,
                    status: 'draft' as const,
                    fields, sampleInput, sampleOutput,
                  };
                  const saved = isNew
                    ? await mappingApi.create(payload as Partial<MappingRuleItem>)
                    : await mappingApi.update(id!, payload as Partial<MappingRuleItem>);
                  message.success('草稿已保存');
                  if (isNew && saved.id) navigate(`/admin/mappings/${saved.id}/edit`, { replace: true });
                } catch (e: any) { message.error(e?.message ?? '保存失败'); }
              }}>保存草稿</Button>
            <Button size="small" type="primary" icon={<SaveOutlined />}
              onClick={async () => {
                if (!meta.code || !meta.connectorId || !meta.resourceType) {
                  message.error('请先在右栏"基础信息"填写编码 / 目标 Connector / 资源类型');
                  return;
                }
                if (fields.length === 0) {
                  message.error('至少添加一条字段映射规则');
                  return;
                }
                try {
                  const payload = {
                    code: meta.code,
                    description: meta.description,
                    connectorId: meta.connectorId,
                    targetResource: meta.resourceType,
                    resourceType: meta.resourceType,
                    fields, sampleInput, sampleOutput,
                  };
                  const saved = isNew
                    ? await mappingApi.create(payload as Partial<MappingRuleItem>)
                    : await mappingApi.update(id!, payload as Partial<MappingRuleItem>);
                  message.success(isNew ? 'Mapping 已创建' : 'Mapping 已保存');
                  navigate(`/admin/mappings/${saved.id ?? id}`);
                } catch (e: any) { message.error(e?.message ?? '保存失败'); }
              }}>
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
            <Space size={8} wrap>
              <Button size="small" type="primary" icon={<ThunderboltOutlined />}
                onClick={() => { setSniffText(sampleInput); setSniffOpen(true); }}>
                从 JSON 嗅探
              </Button>
              <Button size="small" type="dashed" icon={<PlusOutlined />} onClick={addField}>添加一个</Button>
            </Space>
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
                    <div style={{ fontSize: 10, color: '#94a3b8', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 4 }}>源字段（HIS 接口字段名）</div>
                    <Input value={selected.sourceField} onChange={(e) => updateSelected({ sourceField: e.target.value })} style={{ fontFamily: MONO }} placeholder="PAT_ID" />
                  </div>
                  <div style={{ textAlign: 'center', color: '#2563eb', fontSize: 18 }}>→</div>
                  <div>
                    <div style={{ fontSize: 10, color: '#94a3b8', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 4 }}>目标字段（CDR 路径）</div>
                    <Input value={selected.targetField} onChange={(e) => updateSelected({ targetField: e.target.value })} style={{ fontFamily: MONO }} placeholder="patient.id" />
                  </div>
                </div>
                <Collapse ghost size="small" style={{ marginTop: 4 }}
                  items={[{
                    key: 'more',
                    label: <span style={{ fontSize: 12, color: '#64748b' }}>更多（类型 / 样例值 / 必填，可选）</span>,
                    children: (
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                        <div>
                          <div style={{ fontSize: 11, color: '#71717a', marginBottom: 4 }}>源类型（仅文档用）</div>
                          <Input value={selected.sourceType} onChange={(e) => updateSelected({ sourceType: e.target.value })}
                            style={{ fontFamily: MONO }} placeholder="VARCHAR / CLOB / NUMBER" />
                          <div style={{ fontSize: 11, color: '#71717a', margin: '8px 0 4px' }}>样例值</div>
                          <Input value={selected.sample ?? ''} onChange={(e) => updateSelected({ sample: e.target.value })}
                            placeholder="P00012345" />
                        </div>
                        <div>
                          <div style={{ fontSize: 11, color: '#71717a', marginBottom: 4 }}>目标类型</div>
                          <Input value={selected.targetType} onChange={(e) => updateSelected({ targetType: e.target.value })}
                            style={{ fontFamily: MONO }} placeholder="string / int / boolean" />
                          <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                            <input type="checkbox" checked={!!selected.required}
                              onChange={(e) => updateSelected({ required: e.target.checked })} />
                            <span style={{ fontSize: 12, color: '#475569' }}>必填字段（dry-run 时缺这个字段视为失败）</span>
                          </div>
                        </div>
                      </div>
                    ),
                  }]}
                />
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
                    <div style={{ fontSize: 11, color: '#71717a', marginBottom: 6 }}>DSL 表达式（占位符 <code style={{ fontFamily: MONO, color: '#2563eb' }}>.</code> 代表源字段值）：</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 8 }}>
                      {EXPRESSION_PRESETS.map((p) => (
                        <Button key={p.label} size="small" type="dashed"
                          onClick={() => updateSelected({ transformation: p.code })}>
                          {p.label}
                        </Button>
                      ))}
                    </div>
                    <Input.TextArea
                      rows={3}
                      value={selected.transformation ?? 'sha256(.)'}
                      onChange={(e) => updateSelected({ transformation: e.target.value })}
                      style={{ fontFamily: MONO, fontSize: 12 }}
                    />
                    <div style={{ marginTop: 8, fontSize: 11, color: '#94a3b8', lineHeight: 1.6 }}>
                      支持：<code style={{ fontFamily: MONO }}>sha256 / lower / upper / trim / parse_int / parse_decimal</code>{' '}
                      <code style={{ fontFamily: MONO }}>date_format(.,'yyyy-MM-dd')</code>{' '}
                      <code style={{ fontFamily: MONO }}>regex_extract(.,'(\d+)')</code>{' '}
                      <code style={{ fontFamily: MONO }}>coalesce(.,'unknown')</code>{' '}
                      <code style={{ fontFamily: MONO }}>concat('PAT-',.)</code>{' '}
                      <code style={{ fontFamily: MONO }}>substring(.,0,8)</code>{' '}
                      <code style={{ fontFamily: MONO }}>replace(.,' ','')</code>
                    </div>
                  </div>
                )}
                {selected.type === 'filter' && (
                  <div>
                    <div style={{ fontSize: 11, color: '#71717a', marginBottom: 6 }}>过滤条件（不满足则整行跳过，不产出 CDR；本规则不产出字段）：</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 8 }}>
                      {FILTER_PRESETS.map((p) => (
                        <Button key={p.label} size="small" type="dashed"
                          onClick={() => updateSelected({ transformation: p.code })}>
                          {p.label}
                        </Button>
                      ))}
                    </div>
                    <Input.TextArea
                      rows={3}
                      value={selected.transformation ?? '{"op":"notnull"}'}
                      onChange={(e) => updateSelected({ transformation: e.target.value })}
                      style={{ fontFamily: MONO, fontSize: 12 }}
                    />
                    <div style={{ marginTop: 8, fontSize: 11, color: '#94a3b8' }}>
                      <code style={{ fontFamily: MONO }}>op</code> 可取：<code style={{ fontFamily: MONO }}>notnull / isnull / eq / ne / in / regex / gt / lt / gte / lte</code>
                    </div>
                  </div>
                )}
                {selected.type === 'llm_extract' && (
                  <div>
                    <div style={{ fontSize: 11, color: '#71717a', marginBottom: 6 }}>
                      抽取配置（JSON）：指定目标字段 + schema，由 ai-engine 调 LLM 返回结构化结果。
                    </div>
                    <Input.TextArea
                      rows={5}
                      value={selected.transformation ?? '{\n  "field": "chiefComplaint",\n  "schema": { "chiefComplaint": "string" }\n}'}
                      onChange={(e) => updateSelected({ transformation: e.target.value })}
                      style={{ fontFamily: MONO, fontSize: 12 }}
                    />
                    <div style={{ marginTop: 8, fontSize: 11, color: '#94a3b8' }}>
                      模型 / 超时 / 阈值由 ai-engine 配置，不在 mapping 里定。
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

            {previewError && (
              <div style={{ marginTop: 8, padding: '6px 10px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 4, fontSize: 11, color: '#dc2626' }}>
                ⚠ 输入 JSON 解析失败：{previewError}
              </div>
            )}
            <Button block size="small" style={{ marginTop: 10 }} icon={<ThunderboltOutlined />} onClick={recompute}>
              重新计算
            </Button>
          </div>

          <div style={{ padding: 12, borderTop: '1px solid rgba(9,9,11,0.04)' }}>
            <div style={{ fontSize: 10, color: '#94a3b8', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 4 }}>
              基础信息 {isNew && <span style={{ color: '#dc2626', textTransform: 'none' }}>· 新建必填</span>}
            </div>
            {isNew && (
              <div style={{ fontSize: 11, color: '#71717a', lineHeight: 1.55, marginBottom: 10, padding: '6px 8px', background: '#fafaf9', borderRadius: 4 }}>
                填好这三项后才能保存草稿：决定这个 Mapping 属于"谁的数据"+"映射到 CDR 哪个表"。
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <div style={{ fontSize: 11, color: '#0f172a', fontWeight: 500, marginBottom: 2 }}>
                  Mapping 编码 <span style={{ color: '#dc2626' }}>*</span>
                </div>
                <div style={{ fontSize: 10, color: '#94a3b8', marginBottom: 4, lineHeight: 1.5 }}>
                  系统里唯一标识，建议格式 <code style={{ fontFamily: MONO }}>医院简码_资源_版本</code>，例如 <code style={{ fontFamily: MONO }}>pumch_patient_v1</code>。创建后不可改。
                </div>
                <Input size="small" value={meta.code} placeholder="pumch_patient_v1" disabled={!isNew}
                  onChange={(e) => setMeta((m) => ({ ...m, code: e.target.value }))}
                  style={{ fontFamily: MONO }} />
              </div>
              <div>
                <div style={{ fontSize: 11, color: '#0f172a', fontWeight: 500, marginBottom: 2 }}>
                  目标 Connector <span style={{ color: '#dc2626' }}>*</span>
                </div>
                <div style={{ fontSize: 10, color: '#94a3b8', marginBottom: 4, lineHeight: 1.5 }}>
                  这个 Mapping 处理的是哪个 HIS 接口/数据库的数据。下拉列表来自 "Connector 管理"，没看到要先去那边新建。
                </div>
                <Select size="small" value={meta.connectorId} placeholder="选择 connector" style={{ width: '100%' }}
                  disabled={!isNew}
                  onChange={(v) => setMeta((m) => ({ ...m, connectorId: v }))}
                  options={connectorsFull.map((c) => ({
                    value: c.id,
                    label: `${c.name} · ${c.code}`,
                  }))}
                  notFoundContent={
                    <div style={{ padding: '4px 0', fontSize: 11, color: '#94a3b8' }}>
                      还没有 connector，先去 <a href="/admin/connectors" target="_blank" rel="noreferrer">Connector 管理</a> 新建。
                    </div>
                  }
                  showSearch optionFilterProp="label" />
              </div>
              <div>
                <div style={{ fontSize: 11, color: '#0f172a', fontWeight: 500, marginBottom: 2 }}>
                  资源类型 <span style={{ color: '#dc2626' }}>*</span>
                </div>
                <div style={{ fontSize: 10, color: '#94a3b8', marginBottom: 4, lineHeight: 1.5 }}>
                  HIS 数据映射到 CDR 的哪类标准模型。一个 Mapping 只能映射一类资源，多类需要建多个 Mapping。
                </div>
                <Select size="small" value={meta.resourceType} style={{ width: '100%' }}
                  onChange={(v) => setMeta((m) => ({ ...m, resourceType: v }))}
                  options={[
                    { value: 'patient',            label: 'patient · 患者' },
                    { value: 'encounter',          label: 'encounter · 就诊' },
                    { value: 'observation',        label: 'observation · 检验/体征' },
                    { value: 'medication_request', label: 'medication_request · 医嘱/处方' },
                    { value: 'condition',          label: 'condition · 诊断' },
                    { value: 'allergy_intolerance',label: 'allergy_intolerance · 过敏' },
                  ]} />
              </div>
              <div>
                <div style={{ fontSize: 11, color: '#0f172a', fontWeight: 500, marginBottom: 4 }}>描述</div>
                <Input.TextArea size="small" rows={2} value={meta.description}
                  onChange={(e) => setMeta((m) => ({ ...m, description: e.target.value }))}
                  placeholder="给同事看的简短说明（可选）" />
              </div>
              <KV k="当前版本" v={isNew ? '草稿' : `v${initial.version}`} mono />
              <KV k="字段数"  v={String(fields.length)} mono />
            </div>
          </div>
        </div>
      </div>

      <Modal
        open={sniffOpen}
        onCancel={() => setSniffOpen(false)}
        onOk={() => sniffFieldsFromJson(sniffText)}
        title="从样例 JSON 嗅探字段"
        okText="嗅探并追加"
        width={680}
        destroyOnClose
      >
        <div style={{ fontSize: 12, color: '#475569', marginBottom: 10, lineHeight: 1.6 }}>
          粘贴 HIS 接口返回的一条完整 JSON（单对象 / 数组都行），我们扫所有字段（含一层嵌套）自动建一组 <code style={{ fontFamily: MONO }}>direct</code> 规则。<br />
          已存在同 sourceField 的不会覆盖；建好后还可逐条改成 value_map / dictionary / filter 等。
        </div>
        <Input.TextArea
          value={sniffText}
          onChange={(e) => setSniffText(e.target.value)}
          rows={14}
          placeholder='{"PAT_ID":"P00012345","PAT_NAME":"张三","PAT_SEX_CODE":"1",...}'
          style={{ fontFamily: MONO, fontSize: 12 }}
        />
      </Modal>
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
