import { useMemo, useState, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useHideChromeOnMount } from '@/stores/ui';
import {
  Button, Input, InputNumber, Radio, Select, Space, message,
} from 'antd';
import {
  ArrowLeftOutlined, CloseOutlined, InboxOutlined,
  FilePdfOutlined, FileWordOutlined, FileTextOutlined,
  FileMarkdownOutlined, PlusOutlined,
} from '@ant-design/icons';
import { Surface } from '@/components/ui';
import { useApiQuery } from '@/hooks/useApi';
import { knowledgeApi } from '@/api/knowledge';
import type { KnowledgeBaseItem } from '@/types';

const { TextArea } = Input;

const visibilityOptions = [
  { value: 'private',    label: '私有（仅我可见）' },
  { value: 'department', label: '科室共享' },
  { value: 'public',     label: '全院公开' },
] as const;

const embedModels = [
  { value: 'bge-m3',            label: 'bge-m3',            dim: 1024, desc: '中文优化 · 多语言 · 默认推荐' },
  { value: 'text-embedding-3',  label: 'text-embedding-3',  dim: 1536, desc: 'OpenAI · 通用质量高（需联网）' },
  { value: 'm3e-base',          label: 'm3e-base',          dim: 768,  desc: '轻量 · 中文 · 资源占用低' },
] as const;

const chunkStrategies = [
  { value: 'semantic',  label: '语义分块', desc: '按语义边界切分（推荐）' },
  { value: 'paragraph', label: '段落分块', desc: '按自然段落切分' },
  { value: 'fixed',     label: '固定长度', desc: '按 token 数固定切分' },
] as const;

const categoryOptions = ['抗菌药', '心血管', 'TDM', '中药', '药品库', '内分泌', '神经', '肿瘤', '其他'];

interface PendingFile {
  id: string;
  name: string;
  size: number;
  type: 'pdf' | 'docx' | 'txt' | 'md' | 'html';
}

const fileIconOf = (t: PendingFile['type']) => {
  if (t === 'pdf')  return <FilePdfOutlined  style={{ color: '#dc2626' }} />;
  if (t === 'docx') return <FileWordOutlined style={{ color: '#2563eb' }} />;
  if (t === 'md')   return <FileMarkdownOutlined style={{ color: '#0891b2' }} />;
  return <FileTextOutlined style={{ color: '#64748b' }} />;
};

const fmtSize = (kb: number) => {
  if (kb > 1024) return (kb / 1024).toFixed(1) + ' MB';
  return kb + ' KB';
};

let _seq = 1000;
const uid = () => `f${++_seq}`;

export default function KnowledgeEditor() {
  useHideChromeOnMount();
  const navigate = useNavigate();
  const { id } = useParams<{ id?: string }>();
  const isEdit = !!id && id !== 'new';

  const { data: initialData } = useApiQuery(
    ['knowledge', id],
    () => knowledgeApi.detail(Number(id!)),
    { enabled: isEdit },
  );
  const initial: KnowledgeBaseItem | undefined = initialData as KnowledgeBaseItem | undefined;

  const [code, setCode] = useState(initial?.code ?? '');
  const [name, setName] = useState(initial?.name ?? '');
  const [category, setCategory] = useState(initial?.category ?? '抗菌药');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [visibility, setVisibility] = useState<'private' | 'department' | 'public'>(initial?.visibility ?? 'department');
  const [embedModel, setEmbedModel] = useState<string>(initial?.embedModel ?? 'bge-m3');
  const [strategy, setStrategy] = useState<string>('semantic');
  const [chunkSize, setChunkSize] = useState<number>(512);
  const [overlap, setOverlap] = useState<number>(50);
  const [files, setFiles] = useState<PendingFile[]>([]);
  const [tags, setTags] = useState<string[]>(initial ? ['指南', '官方'] : []);
  const [tagInput, setTagInput] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const addTag = () => {
    const t = tagInput.trim();
    if (!t || tags.includes(t)) { setTagInput(''); return; }
    setTags([...tags, t]);
    setTagInput('');
  };

  const removeTag = (t: string) => setTags(tags.filter((x) => x !== t));

  const handleFilesSelected = (selectedFiles: FileList | File[]) => {
    const nextFiles = Array.from(selectedFiles).map((file) => {
      const ext = file.name.split('.').pop()?.toLowerCase() as PendingFile['type'] | undefined;
      const type: PendingFile['type'] = ext && ['pdf', 'docx', 'md', 'txt', 'html'].includes(ext) ? ext : 'txt';
      return {
        id: uid(),
        name: file.name,
        size: Math.ceil(file.size / 1024),
        type,
      };
    });
    if (nextFiles.length === 0) return;
    setFiles([
      ...files,
      ...nextFiles,
    ]);
  };

  const removeFile = (fid: string) => setFiles(files.filter((f) => f.id !== fid));

  const handleSave = async () => {
    if (!name.trim()) { message.warning('请填写知识库名称'); return; }
    if (!code.trim()) { message.warning('请填写编码'); return; }
    try {
      const payload = { code, name, category, description, visibility };
      const saved = isEdit && initial
        ? await knowledgeApi.update(initial.id, payload)
        : await knowledgeApi.create(payload);
      message.success(isEdit ? '保存成功' : '创建成功');
      navigate(`/knowledge/${saved.id}`);
    } catch (e: any) {
      message.error(e?.message ?? '保存失败');
    }
  };

  return (
    <div style={{
      margin: -24, height: '100vh',
      display: 'flex', flexDirection: 'column',
      background: '#ffffff',
    }}>
      {/* Top Bar */}
      <div style={{
        flexShrink: 0, height: 52, padding: '0 20px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16,
        background: '#ffffff',
        boxShadow: '0 1px 0 rgba(15,23,42,0.04)',
      }}>
        <Space size={10}>
          <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/knowledge')} />
          <div style={{ lineHeight: 1.3 }}>
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>
              {isEdit ? '编辑知识库' : '新建知识库'}
            </div>
            <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }}>
              {isEdit ? (initial?.name ?? '知识库') : (name.trim() ? name : '未命名知识库')}
            </h2>
          </div>
        </Space>
        <Space size={6}>
          <Button onClick={() => navigate(initial ? `/knowledge/${initial.id}` : '/knowledge')}>取消</Button>
          <Button type="primary" onClick={handleSave}>保存</Button>
        </Space>
      </div>

      {/* Body */}
      <div style={{ flex: 1, overflow: 'auto', background: '#fafafa', padding: '20px 24px' }}>
        <div style={{ maxWidth: 900, margin: '0 auto' }}>

          {/* 基本信息 */}
          <SectionBox title="基本信息" subtitle="知识库的元数据">
            <Field label="编码" required>
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="如 antimicrobial_guide"
                style={{ maxWidth: 320, fontFamily: "'JetBrains Mono'" }}
                disabled={isEdit}
              />
            </Field>
            <Field label="名称" required>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="如：抗菌药物指南库"
                style={{ maxWidth: 480 }}
              />
            </Field>
            <Field label="分类" required>
              <Select
                value={category}
                onChange={setCategory}
                style={{ width: 200 }}
                options={categoryOptions.map((c) => ({ value: c, label: c }))}
              />
            </Field>
            <Field label="描述">
              <TextArea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                placeholder="说明此知识库内容来源、适用场景"
                style={{ maxWidth: 680 }}
              />
            </Field>
            <Field label="可见性">
              <Radio.Group value={visibility} onChange={(e) => setVisibility(e.target.value)}>
                {visibilityOptions.map((o) => (
                  <Radio key={o.value} value={o.value}>{o.label}</Radio>
                ))}
              </Radio.Group>
            </Field>
          </SectionBox>

          {/* 嵌入配置 */}
          <SectionBox title="嵌入配置" subtitle="向量化模型与切片策略（创建后部分不可更改）">
            <Field label="嵌入模型">
              <Radio.Group
                value={embedModel}
                onChange={(e) => setEmbedModel(e.target.value)}
                disabled={isEdit}
                style={{ display: 'flex', flexDirection: 'column', gap: 6 }}
              >
                {embedModels.map((m) => (
                  <Radio key={m.value} value={m.value} style={{ alignItems: 'flex-start' }}>
                    <div>
                      <span style={{ fontFamily: "'JetBrains Mono'", fontWeight: 500 }}>{m.label}</span>
                      <span style={{ color: '#94a3b8', fontSize: 11, marginLeft: 8 }}>{m.dim} 维</span>
                      <div style={{ fontSize: 11, color: '#71717a', marginTop: 1 }}>{m.desc}</div>
                    </div>
                  </Radio>
                ))}
              </Radio.Group>
            </Field>

            <Field label="切片策略">
              <Radio.Group
                value={strategy}
                onChange={(e) => setStrategy(e.target.value)}
                disabled={isEdit}
                style={{ display: 'flex', flexDirection: 'column', gap: 6 }}
              >
                {chunkStrategies.map((s) => (
                  <Radio key={s.value} value={s.value} style={{ alignItems: 'flex-start' }}>
                    <div>
                      <span style={{ fontWeight: 500 }}>{s.label}</span>
                      <div style={{ fontSize: 11, color: '#71717a', marginTop: 1 }}>{s.desc}</div>
                    </div>
                  </Radio>
                ))}
              </Radio.Group>
            </Field>

            <div style={{ display: 'flex', gap: 16 }}>
              <Field label="Chunk Size（token）">
                <InputNumber
                  value={chunkSize}
                  onChange={(v) => setChunkSize(v ?? 512)}
                  min={64} max={2048} step={64}
                  style={{ width: 140 }}
                  disabled={isEdit}
                />
              </Field>
              <Field label="重叠（token）">
                <InputNumber
                  value={overlap}
                  onChange={(v) => setOverlap(v ?? 50)}
                  min={0} max={500} step={10}
                  style={{ width: 140 }}
                  disabled={isEdit}
                />
              </Field>
            </div>
          </SectionBox>

          {/* 初始文档 */}
          <SectionBox title="初始文档" subtitle="创建后可继续上传更多文档">
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                handleFilesSelected(e.dataTransfer.files);
              }}
              onClick={() => fileInputRef.current?.click()}
              style={{
                border: `2px dashed ${dragOver ? '#2563eb' : 'rgba(9,9,11,0.12)'}`,
                background: dragOver ? '#eff6ff' : '#fafaf9',
                borderRadius: 8,
                padding: '32px 16px',
                textAlign: 'center',
                cursor: 'pointer',
                transition: 'all 140ms cubic-bezier(0.2,0.8,0.2,1)',
              }}
            >
              <InboxOutlined style={{ fontSize: 36, color: dragOver ? '#2563eb' : '#94a3b8', marginBottom: 8 }} />
              <div style={{ fontSize: 14, fontWeight: 500, color: '#0f172a', marginBottom: 4 }}>
                拖拽文件到此处，或点击选择文件
              </div>
              <div style={{ fontSize: 12, color: '#94a3b8' }}>
                支持 PDF / DOCX / TXT / MD / HTML · 单文件最大 50 MB
              </div>
              <input
                ref={fileInputRef} type="file" multiple style={{ display: 'none' }}
                onChange={(e) => handleFilesSelected(e.target.files ?? [])}
              />
            </div>

            {files.length > 0 && (
              <div style={{ marginTop: 12 }}>
                <div style={{
                  fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
                  textTransform: 'uppercase', color: '#71717a', marginBottom: 8,
                  display: 'flex', justifyContent: 'space-between',
                }}>
                  <span>待处理文件 ({files.length})</span>
                  <span style={{
                    fontFamily: "'JetBrains Mono'", color: '#94a3b8', fontWeight: 500,
                    textTransform: 'none', letterSpacing: 0,
                  }}>
                    总大小 {fmtSize(files.reduce((s, f) => s + f.size, 0))}
                  </span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {files.map((f) => (
                    <div key={f.id} style={{
                      display: 'flex', alignItems: 'center', gap: 10,
                      padding: '8px 12px',
                      background: '#ffffff',
                      border: '1px solid rgba(9,9,11,0.08)',
                      borderRadius: 6,
                    }}>
                      <span style={{ fontSize: 16 }}>{fileIconOf(f.type)}</span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{
                          fontSize: 13, color: '#0f172a', fontWeight: 500,
                          whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                        }}>{f.name}</div>
                        <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 1 }}>
                          <span style={{ fontFamily: "'JetBrains Mono'", textTransform: 'uppercase' }}>{f.type}</span>
                          <span style={{ margin: '0 6px', color: '#cbd5e1' }}>·</span>
                          <span style={{ fontFamily: "'JetBrains Mono'" }}>{fmtSize(f.size)}</span>
                        </div>
                      </div>
                      <Button type="text" size="small" icon={<CloseOutlined />} onClick={(e) => { e.stopPropagation(); removeFile(f.id); }} />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </SectionBox>

          {/* 标签 */}
          <SectionBox title="标签" subtitle="便于搜索与筛选">
            <Field label="标签">
              <Space size={6} wrap style={{ marginBottom: 8 }}>
                {tags.map((t) => (
                  <span key={t} style={{
                    display: 'inline-flex', alignItems: 'center', gap: 4,
                    padding: '3px 6px 3px 10px',
                    background: '#eff6ff', color: '#2563eb',
                    border: '1px solid rgba(37,99,235,0.18)',
                    borderRadius: 4, fontSize: 12, fontWeight: 500,
                  }}>
                    {t}
                    <button onClick={() => removeTag(t)} style={{
                      border: 0, background: 'transparent',
                      cursor: 'pointer', color: '#2563eb', padding: '0 2px',
                      display: 'inline-flex', alignItems: 'center',
                    }}>
                      <CloseOutlined style={{ fontSize: 10 }} />
                    </button>
                  </span>
                ))}
                {tags.length === 0 && (
                  <span style={{ fontSize: 12, color: '#a1a1aa' }}>暂无标签</span>
                )}
              </Space>
              <Space size={6}>
                <Input
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onPressEnter={addTag}
                  placeholder="输入标签后回车"
                  style={{ width: 240 }}
                />
                <Button icon={<PlusOutlined />} onClick={addTag}>添加</Button>
              </Space>
            </Field>
          </SectionBox>
        </div>
      </div>
    </div>
  );
}

function SectionBox({ title, subtitle, children }: {
  title: string;
  subtitle?: string;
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
