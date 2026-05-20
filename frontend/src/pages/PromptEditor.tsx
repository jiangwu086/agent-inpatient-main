// Prompt 模板编辑器 / 新建器 (/prompts/new + /prompts/:id/edit)
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Input, Select, Space, Modal, message, Tooltip } from 'antd';
import {
  ArrowLeftOutlined, SaveOutlined, RocketOutlined, PlayCircleOutlined,
  FileTextOutlined,
} from '@ant-design/icons';
import { useHideChromeOnMount } from '@/stores/ui';
import { promptTemplates as mockTemplates } from '@/mock/prompts';
import { Surface, StatusPill } from '@/components/ui';
import { useApiQuery, useApiMutation } from '@/hooks/useApi';
import { promptApi } from '@/api/prompt';
import type { PromptTemplateItem, PromptVersion } from '@/types';

const { TextArea } = Input;

const categoryOptions = ['审方', '查房', '教育', '安全', '监护'];

interface Draft {
  code: string;
  name: string;
  category: string;
  description: string;
  systemPrompt: string;
  promptTemplate: string;
  outputSchema: string;
  changelog: string;
}

const emptyDraft: Draft = {
  code: '',
  name: '',
  category: '审方',
  description: '',
  systemPrompt: '',
  promptTemplate: '',
  outputSchema: `{
  "type": "object",
  "properties": {
    "result": { "type": "string" }
  },
  "required": ["result"]
}`,
  changelog: '',
};

function tplToDraft(t: PromptTemplateItem, v: PromptVersion): Draft {
  return {
    code: t.code,
    name: t.name,
    category: t.category,
    description: t.description ?? '',
    systemPrompt: v.systemPrompt ?? '',
    promptTemplate: v.content,
    outputSchema: emptyDraft.outputSchema,
    changelog: '',
  };
}

// 占位符高亮渲染（用于右侧预览）
function PromptWithHighlight({
  value, fill,
}: { value: string; fill?: Record<string, string> }) {
  const parts = value.split(/(\{\{[^{}]+\}\})/g);
  return (
    <pre style={{
      margin: 0, padding: 14,
      background: '#0f172a', color: '#e2e8f0',
      fontFamily: "'JetBrains Mono', monospace", fontSize: 12, lineHeight: 1.65,
      borderRadius: 8,
      maxHeight: 560, overflow: 'auto',
      whiteSpace: 'pre-wrap', wordBreak: 'break-word',
    }}>
      {parts.map((p, i) => {
        const match = p.match(/^\{\{([^{}]+)\}\}$/);
        if (match) {
          const key = match[1].trim().split('.')[0];
          const filled = fill?.[key];
          if (filled !== undefined) {
            return (
              <span key={i} style={{
                background: 'rgba(34, 197, 94, 0.22)',
                color: '#86efac', fontWeight: 600,
                padding: '0 4px', borderRadius: 3,
              }}>{filled}</span>
            );
          }
          return (
            <span key={i} style={{
              background: 'rgba(251, 191, 36, 0.22)',
              color: '#fbbf24', fontWeight: 600,
              padding: '0 4px', borderRadius: 3,
            }}>{p}</span>
          );
        }
        return <span key={i}>{p}</span>;
      })}
    </pre>
  );
}

export default function PromptEditor() {
  useHideChromeOnMount();
  const navigate = useNavigate();
  const { id } = useParams<{ id?: string }>();
  const isEdit = !!id && id !== 'new';

  const numericId = isEdit ? Number(id) : NaN;
  const { data: tplData } = useApiQuery(
    ['prompt', numericId],
    () => promptApi.get(numericId),
    { enabled: isEdit && !Number.isNaN(numericId) },
  );
  const baseTpl = useMemo(
    () => tplData ?? (isEdit ? mockTemplates.find((t) => String(t.id) === id) : undefined),
    [tplData, id, isEdit],
  );
  const saveMut = useApiMutation((vars: { id?: number; data: Parameters<typeof promptApi.create>[0] }) =>
    vars.id ? promptApi.update(vars.id, vars.data) : promptApi.create(vars.data),
  );
  const versionMut = useApiMutation((vars: { id: number; data: Parameters<typeof promptApi.createVersion>[1] }) =>
    promptApi.createVersion(vars.id, vars.data),
  );
  void versionMut;
  const baseVer = useMemo(
    () => baseTpl ? (baseTpl.versions.find((v) => v.status === 'active') ?? baseTpl.versions[0]) : undefined,
    [baseTpl],
  );

  const [draft, setDraft] = useState<Draft>(
    baseTpl && baseVer ? tplToDraft(baseTpl, baseVer) : emptyDraft,
  );
  const [testOpen, setTestOpen] = useState(false);
  const [testRunning, setTestRunning] = useState(false);
  const [testOutput, setTestOutput] = useState('');

  const update = <K extends keyof Draft>(k: K, v: Draft[K]) =>
    setDraft((d) => ({ ...d, [k]: v }));

  // 占位符提取
  const placeholders = useMemo(() => {
    const re = /\{\{([^{}]+)\}\}/g;
    const set = new Set<string>();
    const all = `${draft.systemPrompt}\n${draft.promptTemplate}`;
    let m;
    while ((m = re.exec(all)) !== null) set.add(m[1].trim());
    return Array.from(set);
  }, [draft.systemPrompt, draft.promptTemplate]);

  // 用第一条 testCase 的 input 作为预览填充
  const firstCaseFill = useMemo<Record<string, string> | undefined>(() => {
    if (!baseTpl?.testCases || baseTpl.testCases.length === 0) return undefined;
    const inp = baseTpl.testCases[0].input;
    return Object.fromEntries(
      Object.entries(inp).map(([k, v]) => [k, String(v)]),
    );
  }, [baseTpl]);

  const buildPayload = () => ({
    code: draft.code,
    name: draft.name,
    category: draft.category,
    description: draft.description,
    systemPrompt: draft.systemPrompt,
    content: draft.promptTemplate,
    outputSchema: draft.outputSchema,
    changelog: draft.changelog,
  });

  const handleSaveDraft = () => {
    if (!draft.name.trim()) { message.warning('请填写模板名称'); return; }
    if (!draft.code.trim()) { message.warning('请填写模板编码'); return; }
    saveMut.mutate(
      { id: isEdit && !Number.isNaN(numericId) ? numericId : undefined, data: buildPayload() },
      {
        onSuccess: () => message.success(isEdit ? '已保存为新草稿版本' : '草稿已保存'),
        onError: () => message.error('保存失败'),
      },
    );
  };

  const handlePublish = () => {
    if (!draft.name.trim()) { message.warning('请填写模板名称'); return; }
    if (!draft.code.trim()) { message.warning('请填写模板编码'); return; }
    if (!draft.promptTemplate.trim()) { message.warning('请填写 User Prompt 模板'); return; }
    Modal.confirm({
      title: '确认发布？',
      content: isEdit
        ? '发布后将创建新版本，旧版本会被归档。'
        : '将创建模板并以新版本发布。',
      okText: '发布', cancelText: '取消',
      onOk: () => {
        saveMut.mutate(
          { id: isEdit && !Number.isNaN(numericId) ? numericId : undefined, data: buildPayload() },
          {
            onSuccess: (saved) => {
              message.success(isEdit ? '已发布新版本' : 'Prompt 模板已创建并发布');
              navigate(saved?.id ? `/prompts/${saved.id}` : (isEdit ? `/prompts/${id}` : '/prompts'));
            },
            onError: () => message.error('发布失败'),
          },
        );
      },
    });
  };

  const handleRunTest = () => {
    setTestRunning(true);
    setTestOpen(true);
    setTestOutput('');
    setTimeout(() => {
      setTestRunning(false);
      setTestOutput(JSON.stringify({
        result: 'pass',
        riskLevel: 'medium',
        reasons: ['mock：基于当前草稿模板的模拟输出'],
        suggestions: ['建议 1：可疑点 X', '建议 2：参考 Y'],
        placeholders_used: placeholders,
      }, null, 2));
    }, 900);
  };

  return (
    <div style={{
      margin: -24, height: '100vh',
      display: 'flex', flexDirection: 'column',
      background: '#ffffff',
    }}>
      {/* Banner */}
      <div style={{
        flexShrink: 0, padding: '10px 20px 12px',
        background: '#ffffff',
        boxShadow: '0 1px 0 rgba(15,23,42,0.04)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <Space size={12} style={{ minWidth: 0 }}>
            <Button type="text" icon={<ArrowLeftOutlined />}
              onClick={() => navigate(isEdit ? `/prompts/${id}` : '/prompts')} />
            <div style={{
              width: 36, height: 36, borderRadius: 8, flexShrink: 0,
              background: '#eff6ff', color: '#2563eb',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18,
            }}>
              <FileTextOutlined />
            </div>
            <div style={{ lineHeight: 1.3, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }}>
                  {isEdit ? `编辑 ${baseTpl?.name ?? ''}` : '新建 Prompt 模板'}
                </h2>
                {isEdit && baseVer && (
                  <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12, color: '#94a3b8' }}>
                    基于 v{baseVer.version}
                  </span>
                )}
                <StatusPill tone="neutral">{isEdit ? '新版本草稿' : '新建草稿'}</StatusPill>
              </div>
              <div style={{ fontSize: 11, color: '#71717a', marginTop: 2 }}>
                {placeholders.length} 个占位符 · {draft.promptTemplate.length} 字符
              </div>
            </div>
          </Space>
          <Space size={6}>
            <Button size="small" onClick={() => navigate(isEdit ? `/prompts/${id}` : '/prompts')}>取消</Button>
            <Button size="small" icon={<SaveOutlined />} onClick={handleSaveDraft}>保存草稿</Button>
            <Button size="small" type="primary" icon={<RocketOutlined />} onClick={handlePublish}>发布</Button>
          </Space>
        </div>
      </div>

      {/* 双栏 */}
      <div style={{
        flex: 1, overflow: 'hidden',
        display: 'grid', gridTemplateColumns: '60% 40%',
        background: '#f8fafc',
      }}>
        {/* 左：编辑区 */}
        <div style={{ overflowY: 'auto', padding: 16, borderRight: '1px solid rgba(15,23,42,0.06)' }}>
          {/* 基本信息 */}
          <Surface padding={14} style={{ marginBottom: 12 }}>
            <SectionTitle>基本信息</SectionTitle>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 10 }}>
              <Field label="编码 (code)">
                <Input
                  value={draft.code} onChange={(e) => update('code', e.target.value)}
                  placeholder="如 antimicrobial_review"
                  style={{ fontFamily: "'JetBrains Mono'" }}
                  disabled={isEdit}
                />
              </Field>
              <Field label="名称">
                <Input value={draft.name} onChange={(e) => update('name', e.target.value)} placeholder="模板名称" />
              </Field>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 12 }}>
              <Field label="分类">
                <Select
                  value={draft.category} onChange={(v) => update('category', v)}
                  options={categoryOptions.map((c) => ({ value: c, label: c }))}
                  style={{ width: '100%' }}
                />
              </Field>
              <Field label="描述">
                <Input value={draft.description} onChange={(e) => update('description', e.target.value)} placeholder="一句话说明该模板的用途" />
              </Field>
            </div>
          </Surface>

          {/* System Prompt */}
          <Surface padding={14} style={{ marginBottom: 12 }}>
            <SectionTitle>System Prompt</SectionTitle>
            <TextArea
              value={draft.systemPrompt}
              onChange={(e) => update('systemPrompt', e.target.value)}
              rows={6}
              placeholder="角色定义 / 输出约束"
              style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, lineHeight: 1.6 }}
            />
          </Surface>

          {/* User Prompt 模板 */}
          <Surface padding={14} style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 6 }}>
              <SectionTitle subtitle={`使用 {{xxx}} 标记占位符`}>User Prompt 模板</SectionTitle>
              <span style={{ fontSize: 11, color: '#94a3b8' }}>
                提取占位符 <strong style={{ fontFamily: "'JetBrains Mono'", color: '#0f172a' }}>{placeholders.length}</strong> 个
              </span>
            </div>
            <TextArea
              value={draft.promptTemplate}
              onChange={(e) => update('promptTemplate', e.target.value)}
              rows={16}
              placeholder="如：请审查以下医嘱：药品 {{drug}}，剂量 {{dose}}……"
              style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, lineHeight: 1.6 }}
            />
            <div style={{ marginTop: 10, display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              {placeholders.length === 0 && (
                <span style={{ fontSize: 11, color: '#cbd5e1' }}>暂未检测到占位符</span>
              )}
              {placeholders.map((p) => (
                <span key={p} style={{
                  fontFamily: "'JetBrains Mono'", fontSize: 11, fontWeight: 500,
                  color: '#92400e', background: 'rgba(251, 191, 36, 0.18)',
                  padding: '1px 6px', borderRadius: 3,
                  border: '1px solid rgba(251, 191, 36, 0.35)',
                }}>{`{{${p}}}`}</span>
              ))}
            </div>
          </Surface>

          {/* 输出 Schema */}
          <Surface padding={14} style={{ marginBottom: 12 }}>
            <SectionTitle subtitle="LLM 输出的 JSON 结构约束">输出 Schema</SectionTitle>
            <TextArea
              value={draft.outputSchema}
              onChange={(e) => update('outputSchema', e.target.value)}
              rows={8}
              placeholder='{ "type": "object", "properties": { ... } }'
              style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, lineHeight: 1.6 }}
            />
          </Surface>

          {/* changelog */}
          <Surface padding={14} style={{ marginBottom: 12 }}>
            <SectionTitle subtitle="发布时记录本次变更内容">Changelog</SectionTitle>
            <TextArea
              value={draft.changelog}
              onChange={(e) => update('changelog', e.target.value)}
              rows={3}
              placeholder="如：增加 TDM 触发条件 / 加入 Sanford 2024 剂量推荐"
            />
          </Surface>
        </div>

        {/* 右：实时预览 */}
        <div style={{ overflowY: 'auto', padding: 16, background: '#f8fafc' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 10 }}>
            <SectionTitle subtitle="使用首条测试用例的输入填充占位符">实时预览</SectionTitle>
            <Tooltip title="使用当前模板 + 测试输入运行一次（mock）">
              <Button size="small" type="primary" ghost icon={<PlayCircleOutlined />}
                onClick={handleRunTest}>运行测试</Button>
            </Tooltip>
          </div>

          {/* 用例填充信息 */}
          <Surface padding={10} style={{ marginBottom: 10, background: '#fafaf9' }} inset>
            <div style={{ fontSize: 11, color: '#64748b', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 6 }}>
              使用填充数据
            </div>
            {firstCaseFill ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {Object.entries(firstCaseFill).map(([k, v]) => (
                  <div key={k} style={{ display: 'flex', gap: 8, fontSize: 12 }}>
                    <code style={{
                      fontFamily: "'JetBrains Mono'", fontSize: 11,
                      color: '#92400e', background: 'rgba(251, 191, 36, 0.18)',
                      padding: '0 4px', borderRadius: 3,
                    }}>{`{{${k}}}`}</code>
                    <span style={{ color: '#0f172a' }}>{String(v)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ fontSize: 11, color: '#94a3b8' }}>该模板暂无测试用例，未填充的占位符将保持原样高亮显示</div>
            )}
          </Surface>

          {/* System 预览 */}
          <div style={{ fontSize: 11, color: '#64748b', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 6 }}>
            System Prompt
          </div>
          <PromptWithHighlight value={draft.systemPrompt || '（未配置）'} fill={firstCaseFill} />

          <div style={{ height: 10 }} />

          {/* User 预览 */}
          <div style={{ fontSize: 11, color: '#64748b', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 6 }}>
            User Prompt
          </div>
          <PromptWithHighlight value={draft.promptTemplate || '（未填写）'} fill={firstCaseFill} />

          <div style={{ marginTop: 12, fontSize: 11, color: '#94a3b8' }}>
            <span style={{
              display: 'inline-block', width: 10, height: 10, borderRadius: 2,
              background: 'rgba(34, 197, 94, 0.4)', marginRight: 4, verticalAlign: 'middle',
            }} />
            已填充
            <span style={{ margin: '0 8px', color: '#cbd5e1' }}>·</span>
            <span style={{
              display: 'inline-block', width: 10, height: 10, borderRadius: 2,
              background: 'rgba(251, 191, 36, 0.4)', marginRight: 4, verticalAlign: 'middle',
            }} />
            未填充占位符
          </div>
        </div>
      </div>

      {/* 测试输出 Modal */}
      <Modal
        open={testOpen}
        title="运行测试（mock LLM 输出）"
        onCancel={() => setTestOpen(false)}
        footer={<Button onClick={() => setTestOpen(false)}>关闭</Button>}
        width={640}
      >
        {testRunning && <div style={{ padding: 20, textAlign: 'center', color: '#64748b' }}>正在调用 LLM…</div>}
        {!testRunning && testOutput && (
          <pre style={{
            margin: 0, padding: 14,
            background: '#0f172a', color: '#e2e8f0',
            fontFamily: "'JetBrains Mono', monospace", fontSize: 12, lineHeight: 1.6,
            borderRadius: 6, maxHeight: 440, overflow: 'auto',
          }}>{testOutput}</pre>
        )}
      </Modal>
    </div>
  );
}

// ─── 小组件 ───────────────────────────────────────────
function SectionTitle({ children, subtitle }: { children: React.ReactNode; subtitle?: string }) {
  return (
    <div style={{ marginBottom: 8 }}>
      <h3 style={{ margin: 0, fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>{children}</h3>
      {subtitle && <div style={{ marginTop: 2, color: '#3f3f46', fontSize: 12 }}>{subtitle}</div>}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div style={{ fontSize: 11, color: '#64748b', marginBottom: 4 }}>{label}</div>
      {children}
    </div>
  );
}
