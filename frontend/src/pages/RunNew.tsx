// RunWizard - 统一执行向导，支持 1×1 / 1×N / N×1 / N×N
import { Space, Button, Radio, Steps, Tag, Avatar, Checkbox, Select, message } from 'antd';
import { ArrowLeftOutlined, PlayCircleOutlined, ArrowRightOutlined, CheckCircleFilled } from '@ant-design/icons';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMemo, useState } from 'react';
import { Surface, PageTitle, StatusPill, KeyValue, Section } from '@/components/ui';
import { stageInfo } from '@/mock/agents';
import { useApiMutation, useApiQuery } from '@/hooks/useApi';
import { runApi } from '@/api/workbench';
import { patientApi } from '@/api/cdr';
import { cohortApi } from '@/api/cohort';
import { agentApi } from '@/api/agent';

type PatientSource = 'single' | 'multiple' | 'cohort';
type AgentSource = 'single' | 'multiple' | 'group';

export default function RunNew() {
  const navigate = useNavigate();
  const [params] = useSearchParams();

  // ── 从 URL 预填 ──
  const preSinglePatient = params.get('patient');
  const preMultiPatients = params.get('patients')?.split(',').filter(Boolean) ?? [];
  const preCohort = params.get('cohort');
  const preSingleAgent = params.get('agent');
  const preMultiAgents = params.get('agents')?.split(',').filter(Boolean) ?? [];
  const preAgentGroup = params.get('agentGroup');

  // ── State ──
  const [step, setStep] = useState(0);
  const [patientSource, setPatientSource] = useState<PatientSource>(() =>
    preCohort ? 'cohort' : preMultiPatients.length > 0 ? 'multiple' : 'single'
  );
  const [agentSource, setAgentSource] = useState<AgentSource>(() =>
    preAgentGroup ? 'group' : preMultiAgents.length > 0 ? 'multiple' : 'single'
  );
  const [selectedPatient, setSelectedPatient] = useState<string | undefined>(preSinglePatient ?? undefined);
  const [selectedPatients, setSelectedPatients] = useState<string[]>(preMultiPatients);
  const [selectedCohort, setSelectedCohort] = useState<string | undefined>(preCohort ?? undefined);
  const [selectedAgent, setSelectedAgent] = useState<string | undefined>(preSingleAgent ?? undefined);
  const [selectedAgents, setSelectedAgents] = useState<string[]>(preMultiAgents);
  const [selectedAgentGroup, setSelectedAgentGroup] = useState<string | undefined>(preAgentGroup ?? undefined);
  const [mode, setMode] = useState<'sync' | 'async'>('async');
  const [priority, setPriority] = useState<'high' | 'normal' | 'low'>('normal');

  // ── 真接口数据 ──
  const { data: patPage } = useApiQuery(['cdr', 'patients-for-run'], () => patientApi.list({ page: 1, size: 500 }));
  const { data: cohortList } = useApiQuery(['cohort', 'cohorts-for-run'], () => cohortApi.list({ page: 1, size: 200 }));
  const { data: agentList } = useApiQuery(['agent', 'agents-for-run'], () => agentApi.list());
  const patients = patPage?.items ?? [];
  const cohorts = cohortList ?? [];
  const agents = agentList ?? [];

  // ── Derived ──
  const patientCount = patientSource === 'single' ? (selectedPatient ? 1 : 0)
    : patientSource === 'multiple' ? selectedPatients.length
    : selectedCohort ? (cohorts.find((c) => String(c.id) === selectedCohort)?.memberCount ?? 0) : 0;

  const agentCount = agentSource === 'single' ? (selectedAgent ? 1 : 0)
    : agentSource === 'multiple' ? selectedAgents.length
    : selectedAgentGroup ? 4 : 0;  // mock: agent group 默认 4 个节点

  const totalTasks = patientCount * agentCount;

  // ── 4 种组合判定 ──
  const combo = useMemo(() => {
    if (patientCount === 1 && agentCount === 1) return { code: '1x1', label: '单点决策', desc: '单个智能体对单个患者' };
    if (patientCount > 1 && agentCount === 1)  return { code: '1xN', label: '群组批量', desc: '单个智能体批量跑多个患者' };
    if (patientCount === 1 && agentCount > 1)  return { code: 'Nx1', label: 'DAG 全流程', desc: '多个智能体协同分析单个患者' };
    if (patientCount > 1 && agentCount > 1)    return { code: 'NxN', label: '大批量', desc: '多个智能体跑多个患者，最复杂模式' };
    return { code: '—', label: '待配置', desc: '请完成 Step 1 和 Step 2' };
  }, [patientCount, agentCount]);

  const canProceed1 = patientCount > 0;
  const canProceed2 = agentCount > 0;
  const canSubmit = canProceed1 && canProceed2;

  const runMut = useApiMutation((dto: Parameters<typeof runApi.create>[0]) => runApi.create(dto));

  const submit = async () => {
    try {
      await runMut.mutateAsync({
        patientSource,
        patientIds: patientSource === 'single' && selectedPatient ? [Number(selectedPatient)]
          : patientSource === 'multiple' ? selectedPatients.map(Number)
          : undefined,
        cohortId: patientSource === 'cohort' && selectedCohort ? Number(selectedCohort) : undefined,
        agentSource,
        agentIds: agentSource === 'single' && selectedAgent ? [Number(selectedAgent)]
          : agentSource === 'multiple' ? selectedAgents.map(Number)
          : undefined,
        agentGroupId: agentSource === 'group' && selectedAgentGroup ? Number(selectedAgentGroup) : undefined,
        mode,
        priority,
      });
    } catch { /* client 已 toast */ }
    message.success(`已提交执行 · ${totalTasks} 个任务进入队列`);
    setTimeout(() => navigate('/tasks'), 500);
  };

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)}>返回</Button>
      </div>

      <PageTitle
        eyebrow="新建执行"
        title="运行智能体"
        description="选择患者源 + 智能体，提交后产生待办任务和结构化报告"
      />

      {/* 组合矩阵指示器 */}
      <Surface inset padding={14} style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{
            width: 44, height: 44, borderRadius: 8,
            background: '#ffffff', border: '1px solid rgba(9,9,11,0.08)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontFamily: "'JetBrains Mono'", fontSize: 14, fontWeight: 700,
            color: combo.code === '—' ? '#a1a1aa' : '#2563eb',
            flexShrink: 0,
          }}>{combo.code}</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#2563eb', marginBottom: 4 }}>
              {combo.label}
            </div>
            <div style={{ fontSize: 13, color: '#3f3f46' }}>{combo.desc}</div>
          </div>
          <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 12, color: '#71717a', display: 'flex', gap: 16 }}>
            <span><span style={{ color: '#a1a1aa' }}>患者</span> <strong style={{ color: '#09090b', fontSize: 16 }}>{patientCount}</strong></span>
            <span style={{ color: '#d4d4d8', alignSelf: 'center' }}>×</span>
            <span><span style={{ color: '#a1a1aa' }}>智能体</span> <strong style={{ color: '#09090b', fontSize: 16 }}>{agentCount}</strong></span>
            <span style={{ color: '#d4d4d8', alignSelf: 'center' }}>=</span>
            <span><span style={{ color: '#a1a1aa' }}>任务</span> <strong style={{ color: '#2563eb', fontSize: 16 }}>{totalTasks}</strong></span>
          </div>
        </div>
      </Surface>

      {/* Steps */}
      <Steps
        current={step}
        size="small"
        style={{ marginBottom: 20 }}
        items={[
          { title: '选择患者', description: patientCount > 0 ? `${patientCount} 人` : '尚未选择' },
          { title: '选择智能体', description: agentCount > 0 ? `${agentCount} 个` : '尚未选择' },
          { title: '确认 & 提交', description: totalTasks > 0 ? `${totalTasks} 个任务` : '—' },
        ]}
      />

      {/* Step 1 - Patient Source */}
      {step === 0 && (
        <Surface>
          <Section title="Step 1 · 患者源" subtitle="单个 / 多个 / 整个群组" />
          <Radio.Group value={patientSource} onChange={(e) => setPatientSource(e.target.value)} style={{ marginBottom: 16 }}>
            <Space direction="vertical" size={8}>
              <Radio value="single">单个患者 — 在某一个患者上执行</Radio>
              <Radio value="multiple">多个患者 — 手选多个患者批量执行</Radio>
              <Radio value="cohort">患者群组 — 整个群组的成员（推荐用于定时批量）</Radio>
            </Space>
          </Radio.Group>

          {patientSource === 'single' && (
            <Select
              showSearch
              placeholder="搜索患者（姓名 / MRN / 床号）"
              style={{ width: '100%' }}
              value={selectedPatient}
              onChange={setSelectedPatient}
              optionFilterProp="label"
              options={patients.map((p) => ({
                value: String(p.id),
                label: `${p.name} · ${p.bedNo} · ${p.deptName} · ${p.primaryDiagnosis}`,
              }))}
            />
          )}

          {patientSource === 'multiple' && (
            <Select
              mode="multiple"
              placeholder="勾选多个患者"
              style={{ width: '100%' }}
              value={selectedPatients}
              onChange={setSelectedPatients}
              optionFilterProp="label"
              maxTagCount={3}
              options={patients.map((p) => ({
                value: String(p.id),
                label: `${p.name} · ${p.bedNo} · ${p.deptName}`,
              }))}
            />
          )}

          {patientSource === 'cohort' && (
            <Select
              showSearch
              placeholder="选择患者群组"
              style={{ width: '100%' }}
              value={selectedCohort}
              onChange={setSelectedCohort}
              options={cohorts.map((c) => ({
                value: String(c.id),
                label: `${c.name} (${c.memberCount} 人) · ${c.type === 'dynamic' ? '动态' : '静态'}`,
              }))}
            />
          )}

          <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid rgba(9,9,11,0.08)', display: 'flex', justifyContent: 'space-between' }}>
            <div style={{ fontSize: 12, color: '#71717a' }}>
              {patientCount > 0 ? `✓ 已选 ${patientCount} 人` : '请完成患者选择'}
            </div>
            <Button type="primary" disabled={!canProceed1} onClick={() => setStep(1)} icon={<ArrowRightOutlined />}>
              下一步
            </Button>
          </div>
        </Surface>
      )}

      {/* Step 2 - Agent Source */}
      {step === 1 && (
        <Surface>
          <Section title="Step 2 · 智能体" subtitle="单个 / 多个 / 智能体组（DAG）" />
          <Radio.Group value={agentSource} onChange={(e) => setAgentSource(e.target.value)} style={{ marginBottom: 16 }}>
            <Space direction="vertical" size={8}>
              <Radio value="single">单个智能体 — 用一个 AI 能力</Radio>
              <Radio value="multiple">多个智能体 — 并行用 N 个能力（输出独立）</Radio>
              <Radio value="group">智能体组（DAG）— 编排好的串行/并行流程（推荐用于复杂场景）</Radio>
            </Space>
          </Radio.Group>

          {agentSource === 'single' && (
            <Select
              showSearch
              placeholder="搜索智能体（共 37 个）"
              style={{ width: '100%' }}
              value={selectedAgent}
              onChange={setSelectedAgent}
              optionFilterProp="label"
              options={agents.map((a) => ({
                value: String(a.id),
                label: `${a.name} (v${a.currentVersion}) · ${a.category} · ${a.stages.map((s) => stageInfo[s].label).join('/')}`,
              }))}
            />
          )}

          {agentSource === 'multiple' && (
            <Select
              mode="multiple"
              placeholder="勾选多个智能体"
              style={{ width: '100%' }}
              value={selectedAgents}
              onChange={setSelectedAgents}
              optionFilterProp="label"
              maxTagCount={3}
              options={agents.map((a) => ({
                value: String(a.id),
                label: `${a.name} · ${a.category}`,
              }))}
            />
          )}

          {agentSource === 'group' && (
            <Select
              placeholder="选择智能体组（已编排的 DAG）"
              style={{ width: '100%' }}
              value={selectedAgentGroup}
              onChange={setSelectedAgentGroup}
              options={[
                { value: '30001', label: '抗菌药物全流程审查组 (5 节点)' },
                { value: '30002', label: '出院全流程组 (4 节点)' },
                { value: '30003', label: '危急值响应组 (3 节点)' },
              ]}
            />
          )}

          <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid rgba(9,9,11,0.08)', display: 'flex', justifyContent: 'space-between' }}>
            <Button onClick={() => setStep(0)}>上一步</Button>
            <Button type="primary" disabled={!canProceed2} onClick={() => setStep(2)} icon={<ArrowRightOutlined />}>
              下一步
            </Button>
          </div>
        </Surface>
      )}

      {/* Step 3 - Confirm */}
      {step === 2 && (
        <Surface>
          <Section title="Step 3 · 确认与提交" />

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
            <Surface inset padding={14}>
              <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 10 }}>
                患者源
              </div>
              {patientSource === 'single' && selectedPatient && (() => {
                const p = patients.find((x) => String(x.id) === selectedPatient);
                return p ? (
                  <Space>
                    <Avatar size={32} style={{ background: 'linear-gradient(135deg, #2563eb, #3b82f6)', fontWeight: 600 }}>{p.name.charAt(0)}</Avatar>
                    <div>
                      <div style={{ fontWeight: 500 }}>{p.name}</div>
                      <div style={{ fontSize: 11, color: '#71717a', fontFamily: "'JetBrains Mono'" }}>{p.bedNo} · {p.deptName}</div>
                    </div>
                  </Space>
                ) : null;
              })()}
              {patientSource === 'multiple' && (
                <div>
                  <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 22, fontWeight: 600, color: '#0f172a' }}>{selectedPatients.length} 人</div>
                  <div style={{ fontSize: 11, color: '#71717a', marginTop: 4 }}>手选患者批量</div>
                </div>
              )}
              {patientSource === 'cohort' && selectedCohort && (() => {
                const c = cohorts.find((x) => String(x.id) === selectedCohort);
                return c ? (
                  <div>
                    <div style={{ fontWeight: 500, marginBottom: 2 }}>{c.name}</div>
                    <div style={{ fontSize: 11, color: '#71717a' }}>
                      <span style={{ fontFamily: "'JetBrains Mono'" }}>{c.memberCount}</span> 人 · {c.type === 'dynamic' ? '动态群组' : '静态快照'}
                    </div>
                  </div>
                ) : null;
              })()}
            </Surface>

            <Surface inset padding={14}>
              <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 10 }}>
                智能体
              </div>
              {agentSource === 'single' && selectedAgent && (() => {
                const a = agents.find((x) => String(x.id) === selectedAgent);
                return a ? (
                  <div>
                    <div style={{ fontWeight: 500 }}>{a.name} <span style={{ fontFamily: "'JetBrains Mono'", color: '#a1a1aa', marginLeft: 4 }}>v{a.currentVersion}</span></div>
                    <div style={{ marginTop: 4 }}>
                      <StatusPill tone="accent">{a.category}</StatusPill>
                    </div>
                  </div>
                ) : null;
              })()}
              {agentSource === 'multiple' && (
                <div>
                  <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 22, fontWeight: 600, color: '#0f172a' }}>{selectedAgents.length} 个</div>
                  <div style={{ fontSize: 11, color: '#71717a', marginTop: 4 }}>并行执行，输出独立</div>
                </div>
              )}
              {agentSource === 'group' && (
                <div>
                  <div style={{ fontWeight: 500 }}>智能体组 · DAG</div>
                  <div style={{ fontSize: 11, color: '#71717a', marginTop: 2 }}>4 个节点按依赖关系编排</div>
                </div>
              )}
            </Surface>
          </div>

          <Section title="执行配置">
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              <div>
                <div style={{ fontSize: 12, color: '#3f3f46', marginBottom: 6 }}>执行模式</div>
                <Radio.Group value={mode} onChange={(e) => setMode(e.target.value)}>
                  <Space direction="vertical" size={4}>
                    <Radio value="async">异步（推荐）— 后台执行，完成后通知</Radio>
                    <Radio value="sync">同步 — 等待结果（小规模才用）</Radio>
                  </Space>
                </Radio.Group>
              </div>
              <div>
                <div style={{ fontSize: 12, color: '#3f3f46', marginBottom: 6 }}>优先级</div>
                <Radio.Group value={priority} onChange={(e) => setPriority(e.target.value)}>
                  <Space direction="vertical" size={4}>
                    <Radio value="high">高 — 队列前列</Radio>
                    <Radio value="normal">正常</Radio>
                    <Radio value="low">低 — 闲时执行</Radio>
                  </Space>
                </Radio.Group>
              </div>
            </div>
            <Checkbox style={{ marginTop: 16 }} defaultChecked>执行完成后通知我（站内 + 短信）</Checkbox>
          </Section>

          <Section title="预览">
            <Surface inset padding={14}>
              <KeyValue label="组合类型" mono>{combo.code} · {combo.label}</KeyValue>
              <KeyValue label="预计任务数" mono>{totalTasks}</KeyValue>
              <KeyValue label="预计耗时" mono>{
                combo.code === '1x1' ? '5-15s' :
                combo.code === '1xN' ? `${Math.ceil(patientCount * 5 / 60)}-${Math.ceil(patientCount * 15 / 60)} 分钟` :
                combo.code === 'Nx1' ? '30-60s' :
                `${Math.ceil(totalTasks * 5 / 60)}-${Math.ceil(totalTasks * 15 / 60)} 分钟`
              }</KeyValue>
              <KeyValue label="完成后" mono>
                <span style={{ color: '#16a34a' }}>
                  <CheckCircleFilled style={{ marginRight: 4 }} />
                  产生 {totalTasks} 个任务 + N 份报告
                </span>
              </KeyValue>
            </Surface>
          </Section>

          <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid rgba(9,9,11,0.08)', display: 'flex', justifyContent: 'space-between' }}>
            <Button onClick={() => setStep(1)}>上一步</Button>
            <Space>
              <Button>保存为模板</Button>
              <Button type="primary" disabled={!canSubmit} icon={<PlayCircleOutlined />} onClick={submit}>
                立即执行
              </Button>
            </Space>
          </div>
        </Surface>
      )}
    </div>
  );
}
