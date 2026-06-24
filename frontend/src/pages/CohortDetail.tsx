// 群组详情页 v1
import { Button, Tabs, Table, Space, Avatar, Popconfirm, Tooltip, message, Modal, Select, Tag, Input } from 'antd';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeftOutlined, ApartmentOutlined, SnippetsOutlined,
  EditOutlined, PlayCircleOutlined, BellOutlined,
  ReloadOutlined, DeleteOutlined, RightOutlined,
} from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { useHideChromeOnMount } from '@/stores/ui';
import { useState, useEffect } from 'react';
import { EmptyState } from '@/components/EmptyState';
import { StatusPill, RiskBadge, Surface } from '@/components/ui';
import { useApiQuery } from '@/hooks/useApi';
import { cohortApi } from '@/api/cohort';
import { agentApi, agentGroupApi } from '@/api/agent';
import type { Patient, CohortCondition, CohortOp, Cohort, AgentItem, AgentGroupItem } from '@/types';

const opLabel: Record<CohortOp, string> = {
  eq: '等于', neq: '不等于', in: '属于', notIn: '不属于', contains: '包含',
  gt: '大于', gte: '≥', lt: '小于', lte: '≤', between: '之间', exists: '存在',
};

const fieldLabel: Record<string, string> = {
  dept: '科室', ward: '病区', diagnosis: '诊断', medication: '在用医嘱',
  lab: '化验值', age: '年龄', gender: '性别', stayDays: '住院天数',
  riskLevel: '风险等级', allergy: '过敏', tag: '标签',
  attendingPhysician: '主治医师', admittedWithin: '入院 N 小时内',
};

function fmtTime(s?: string | null) {
  if (!s) return '—';
  const d = new Date(s);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function fmtRefreshInterval(v?: string) {
  if (!v || v === 'manual') return '仅手动';
  if (v === '1h') return '每小时';
  if (v === '4h') return '每 4 小时';
  if (v === '24h') return '每天';
  return v;
}

// pseudo matcher：保留为静态测试函数。真实成员由 cohortApi.members(id) 返回。
function pseudoMatch(cohort: Cohort | undefined, allPatients: Patient[]): Patient[] {
  if (!cohort) return [];
  let result: Patient[] = allPatients.slice();
  if (cohort.rule) {
    for (const c of cohort.rule.conditions) {
      if (c.field === 'dept') {
        result = result.filter((p) => p.deptName.includes(String(c.value)));
      } else if (c.field === 'medication') {
        result = result.filter((p) =>
          (p.medications ?? []).some((m: any) => String(m.drug ?? m.drugName ?? '').includes(String(c.value)))
          || (p.currentMedications ?? []).some((m: any) => String(m.drugName ?? '').includes(String(c.value)))
        );
      } else if (c.field === 'lab' && c.fieldDetail === 'eGFR') {
        result = result.filter((p) => (p.egfr ?? 999) < (typeof c.value === 'number' ? c.value : 60));
      } else if (c.field === 'age') {
        const v = typeof c.value === 'number' ? c.value : Number(c.value);
        if (c.op === 'gte') result = result.filter((p) => p.age >= v);
      } else if (c.field === 'riskLevel') {
        const map: Record<string, string> = { '高危': 'high', '中危': 'medium', '关注': 'low', '正常': 'normal' };
        result = result.filter((p) => p.riskLevel === map[String(c.value)]);
      } else if (c.field === 'allergy') {
        result = result.filter((p) => (p.allergies?.length ?? 0) > 0);
      }
    }
  }
  // 控制数量按 memberCount 截断（但不超过实际 patients 数）
  if (result.length === 0) result = allPatients.slice(0, 3);
  return result.slice(0, cohort.memberCount);
}

export default function CohortDetail() {
  useHideChromeOnMount();
  const { id } = useParams();
  const navigate = useNavigate();
  // 保留为字符串，避免 Number() 把 19 位雪花 id 精度丢掉（≥2^53）
  const cohortId = String(id ?? '');
  const valid = !!cohortId && cohortId !== 'undefined';
  const { data: cohortData } = useApiQuery(['cohort', cohortId], () => cohortApi.get(cohortId as any), { enabled: valid });
  const cohort: Cohort | undefined = cohortData;
  const [subscribed, setSubscribed] = useState(false);
  useEffect(() => { if (cohort) setSubscribed(cohort.isSubscribed ?? false); }, [cohort]);

  const qc = useQueryClient();
  const [runAgentOpen, setRunAgentOpen] = useState(false);
  const [selectedAgentIds, setSelectedAgentIds] = useState<(string | number)[]>([]);
  const { data: agentListData } = useApiQuery(['agent', 'all-for-cohort'],
    () => agentApi.list({ size: 100 } as any),
    { enabled: valid });
  const agentList: AgentItem[] = (agentListData ?? []).filter((a: any) => a.status === 'active' || a.status === 'canary');
  const { data: groupListData } = useApiQuery(['agent-group', 'all-for-cohort'],
    () => agentGroupApi.list({ size: 50 } as any),
    { enabled: valid });
  const groupList: AgentGroupItem[] = (groupListData ?? []).filter((g: any) => g.status === 'active' || g.status === 'canary');

  const toggleSubscribe = async () => {
    const next = !subscribed;
    setSubscribed(next);
    try {
      await cohortApi.subscribe(cohortId as any, next);
      qc.invalidateQueries({ queryKey: ['cohort', cohortId] });
      message.success(next ? '已订阅' : '已取消订阅');
    } catch (e: any) {
      setSubscribed(!next);  // rollback
      message.error(e?.message ?? '订阅失败');
    }
  };

  const refreshMembers = async () => {
    try {
      await cohortApi.refresh(cohortId as any);
      qc.invalidateQueries({ queryKey: ['cohort', cohortId] });
      qc.invalidateQueries({ queryKey: ['cohort', cohortId, 'members'] });
      message.success('已刷新群组成员');
    } catch (e: any) {
      message.error(e?.message ?? '刷新失败');
    }
  };

  const runAgents = async () => {
    if (selectedAgentIds.length === 0) { message.warning('请至少选择一个智能体'); return; }
    try {
      // 多 agent：逐个 dispatch；后端每个 runAgent 调用都会异步对所有成员触发
      await Promise.all(selectedAgentIds.map((aid) =>
        cohortApi.runAgent(cohortId as any, { agentId: aid as any, triggeredBy: 'manual' })
      ));
      message.success(`已对 ${cohort?.memberCount ?? 0} 名成员触发 ${selectedAgentIds.length} 个智能体`);
      setRunAgentOpen(false);
      setSelectedAgentIds([]);
      qc.invalidateQueries({ queryKey: ['cohort', cohortId, 'agent-runs'] });
    } catch (e: any) {
      message.error(e?.message ?? '执行失败');
    }
  };

  const { data: runsData } = useApiQuery(
    ['cohort', cohortId, 'agent-runs'],
    () => cohortApi.agentRuns(cohortId as any),
    { enabled: valid && !!cohort },
  );
  const { data: realMembersResp } = useApiQuery(['cohort', cohortId, 'members'], () => cohortApi.members(cohortId), { enabled: valid && !!cohort });
  // 兜底：即使 callList 已经拆包，也防一手对象/数组混入
  const members: Patient[] = Array.isArray(realMembersResp)
    ? realMembersResp
    : ((realMembersResp as any)?.items ?? []);
  const runs = runsData ?? [];

  if (!cohort) {
    return (
      <div style={{ margin: -24, height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#ffffff' }}>
        <EmptyState
          icon="team"
          title="群组不存在"
          action={{ label: '返回列表', onClick: () => navigate('/cohorts'), type: 'default' }}
        />
      </div>
    );
  }
  const isDynamic = cohort.type === 'dynamic';

  return (
    <div style={{
      margin: -24, height: '100vh',
      display: 'flex', flexDirection: 'column',
      background: '#ffffff',
    }}>
      {/* ─── Banner ─── */}
      <div style={{
        flexShrink: 0, padding: '10px 20px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16,
        background: '#ffffff',
        boxShadow: '0 1px 0 rgba(15,23,42,0.04)',
      }}>
        <Space size={12}>
          <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)} />
          <div style={{
            width: 36, height: 36, borderRadius: 8, flexShrink: 0,
            background: isDynamic ? '#eff6ff' : '#f4f4f5',
            color: isDynamic ? '#2563eb' : '#71717a',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 17,
          }}>
            {isDynamic ? <ApartmentOutlined /> : <SnippetsOutlined />}
          </div>
          <div style={{ lineHeight: 1.3 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }}>
                {cohort.name}
              </h2>
              <StatusPill tone={isDynamic ? 'accent' : 'neutral'}>
                {isDynamic ? '动态群组' : '静态快照'}
              </StatusPill>
              {subscribed && <StatusPill tone="info" dot>已订阅</StatusPill>}
            </div>
            <div style={{ display: 'flex', gap: 10, fontSize: 11, color: '#71717a', marginTop: 2 }}>
              <span style={{ fontFamily: "'JetBrains Mono'" }}>{cohort.memberCount} 人</span>
              <span style={{ color: '#d4d4d8' }}>·</span>
              <span>{cohort.ownerName} 创建</span>
              {cohort.createdAt && (
                <>
                  <span style={{ color: '#d4d4d8' }}>·</span>
                  <span style={{ fontFamily: "'JetBrains Mono'" }}>{new Date(cohort.createdAt).toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' })}</span>
                </>
              )}
              <span style={{ color: '#d4d4d8' }}>·</span>
              <span>可见 {cohort.visibility === 'private' ? '私有' : cohort.visibility === 'department' ? '科室' : '公开'}</span>
              {isDynamic && cohort.refreshInterval && cohort.refreshInterval !== 'manual' && (
                <>
                  <span style={{ color: '#d4d4d8' }}>·</span>
                  <span>{fmtRefreshInterval(cohort.refreshInterval)}刷新</span>
                </>
              )}
            </div>
          </div>
        </Space>
        <Space size={6}>
          <Button size="small" icon={<BellOutlined />} onClick={toggleSubscribe}>
            {subscribed ? '取消订阅' : '订阅'}
          </Button>
          <Button size="small" icon={<EditOutlined />} onClick={() => navigate(`/cohorts/${cohort.id}/edit`)}>
            编辑
          </Button>
          <Button size="small" type="primary" icon={<PlayCircleOutlined />}
            onClick={() => setRunAgentOpen(true)}>
            对此群组运行智能体
          </Button>
        </Space>
      </div>

      {/* ─── Tabs ─── */}
      <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', background: '#f8fafc' }}>
        <Tabs
          defaultActiveKey="members"
          tabBarStyle={{ margin: 0, padding: '0 20px', background: '#ffffff', borderBottom: '1px solid rgba(15,23,42,0.04)' }}
          items={[
            { key: 'members',  label: <span>成员列表 <span style={{ fontFamily: "'JetBrains Mono'", color: '#a1a1aa', marginLeft: 4 }}>{cohort.memberCount}</span></span>,
              children: <MembersTab cohort={cohort} members={members} navigate={navigate} onRefresh={refreshMembers} /> },
            { key: 'rule',     label: <span>规则定义</span>,
              children: <RuleTab cohort={cohort} navigate={navigate} /> },
            { key: 'history',  label: <span>执行历史 <span style={{ fontFamily: "'JetBrains Mono'", color: '#a1a1aa', marginLeft: 4 }}>{cohort.agentRunCount ?? runs.length}</span></span>,
              children: <HistoryTab cohort={cohort} runs={runs} navigate={navigate} /> },
            { key: 'sub',      label: <span>订阅 <span style={{ fontFamily: "'JetBrains Mono'", color: '#a1a1aa', marginLeft: 4 }}>{cohort.subscriberCount ?? 0}</span></span>,
              children: <SubscribeTab cohort={cohort} subscribed={subscribed} onToggleSub={toggleSubscribe} /> },
            { key: 'sched',    label: <span>定时任务</span>,
              children: <ScheduleTab cohort={cohort} /> },
            { key: 'settings', label: <span>设置</span>,
              children: <SettingsTab cohort={cohort} navigate={navigate} /> },
            { key: 'analytic', label: <span>统计分析</span>,
              children: <AnalyticsTab cohort={cohort} /> },
          ]}
          style={{ flex: 1, display: 'flex', flexDirection: 'column' }}
        />
      </div>

      <Modal
        title="对群组运行智能体"
        open={runAgentOpen}
        onCancel={() => { setRunAgentOpen(false); setSelectedAgentIds([]); }}
        onOk={runAgents}
        okText={`对 ${cohort.memberCount ?? 0} 名成员执行 ${selectedAgentIds.length || ''} 个智能体`}
        okButtonProps={{ disabled: selectedAgentIds.length === 0 }}
        width={560}
      >
        <div style={{ fontSize: 12, color: '#71717a', marginBottom: 12 }}>
          可单选 / 多选 / 选择智能体组。每个都会异步对当前群组 {cohort.memberCount ?? 0} 名成员逐个触发，结果在「执行历史」tab 查看。
        </div>

        <div style={{ marginBottom: 6, fontSize: 11, color: '#71717a' }}>方式一：直接选 智能体（可多选）</div>
        <Select
          mode="multiple" showSearch optionFilterProp="label"
          style={{ width: '100%' }}
          placeholder="选择一个或多个智能体"
          value={selectedAgentIds}
          onChange={(v) => setSelectedAgentIds(v as (string | number)[])}
          maxTagCount="responsive"
          options={agentList.map((a: any) => ({
            value: a.id,
            label: `${a.name}（${a.category ?? '—'}）`,
          }))}
        />

        <div style={{ marginTop: 14, marginBottom: 6, fontSize: 11, color: '#71717a' }}>
          方式二：选 智能体组（自动展开为该组所有节点的 agent）
        </div>
        <Select
          showSearch optionFilterProp="label"
          allowClear
          style={{ width: '100%' }}
          placeholder="可选：从智能体组快速填充"
          onChange={(gid) => {
            const g: any = groupList.find((x: any) => String(x.id) === String(gid));
            if (!g) return;
            const ids = (g.nodes ?? []).map((n: any) => n.agentId).filter(Boolean);
            setSelectedAgentIds(ids);
            message.info(`已从 ${g.name} 展开 ${ids.length} 个智能体（忽略 DAG 编排，并行触发）`);
          }}
          options={groupList.map((g: any) => ({
            value: g.id,
            label: `${g.name}（${(g.nodes ?? []).length} 个节点）`,
          }))}
        />
      </Modal>
    </div>
  );
}

/* ============ Tab 1: 成员列表 ============ */
function MembersTab({ cohort, members, navigate, onRefresh }: { cohort: any; members: Patient[]; navigate: any; onRefresh: () => void }) {
  return (
    <div style={{ padding: 16, overflowY: 'auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, flexWrap: 'wrap', gap: 12 }}>
        <Space size={8}>
          <StatusPill tone="danger" dot>{cohort.riskDistribution.high} 高危</StatusPill>
          <StatusPill tone="warning" dot>{cohort.riskDistribution.medium} 中危</StatusPill>
          <StatusPill tone="info" dot>{cohort.riskDistribution.low} 关注</StatusPill>
          <StatusPill tone="success" dot>{cohort.riskDistribution.normal} 正常</StatusPill>
        </Space>
        <Space size={6}>
          <span style={{ fontSize: 11, color: '#71717a' }}>
            最近刷新 <strong style={{ color: '#0f172a', fontFamily: "'JetBrains Mono'" }}>{fmtTime(cohort.lastRefreshedAt)}</strong>
          </span>
          <Button size="small" icon={<ReloadOutlined />} onClick={onRefresh}>立即刷新</Button>
        </Space>
      </div>
      <Surface padding={0}>
        <Table
          dataSource={members} rowKey="id" size="middle" pagination={{ pageSize: 20 }}
          scroll={{ x: 'max-content' }}
          onRow={(p) => ({ onClick: () => navigate(`/patients/${p.id}`), style: { cursor: 'pointer' } })}
          columns={[
            { title: '床位', dataIndex: 'bedNo', width: 70, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontWeight: 500 }}>{v}</span> },
            {
              title: '患者', width: 140,
              render: (_, p: Patient) => (
                <Space size={6}>
                  <Avatar size={24} style={{ background: p.gender === 'male' ? 'linear-gradient(135deg, #0f766e, #14b8a6)' : 'linear-gradient(135deg, #be185d, #ec4899)', fontSize: 10, fontWeight: 600 }}>{(p.name ?? '?').charAt(0)}</Avatar>
                  <div>
                    <div style={{ fontWeight: 500, fontSize: 13 }}>{p.name}</div>
                    <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa' }}>{p.age} · {p.gender === 'male' ? '男' : '女'}</div>
                  </div>
                </Space>
              ),
            },
            { title: '住院号', dataIndex: 'mrn', width: 100, render: (v) => <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#475569' }}>{v}</code> },
            { title: '科室', dataIndex: 'deptName', width: 130, ellipsis: true },
            { title: '主治', dataIndex: 'attendingPhysician', width: 70, render: (v) => v ?? <span style={{ color: '#cbd5e1' }}>—</span> },
            { title: '主要诊断', dataIndex: 'primaryDiagnosis', ellipsis: true },
            { title: '风险', dataIndex: 'riskLevel', width: 80, render: (l: any) => <RiskBadge level={l} /> },
            { title: 'AI 预警', dataIndex: 'aiAlerts', width: 80, render: (n) => n > 0 ? <StatusPill tone="warning" dot>{n}</StatusPill> : <span style={{ color: '#cbd5e1' }}>—</span> },
            {
              title: '操作', width: 60, align: 'right' as const,
              render: (_, p: Patient) => (
                <a onClick={(e) => { e.stopPropagation(); navigate(`/patients/${p.id}`); }} style={{ color: '#2563eb' }}>查看</a>
              ),
            },
          ]}
        />
      </Surface>
    </div>
  );
}

/* ============ Tab 2: 规则定义 ============ 列表风格 */
function RuleTab({ cohort, navigate }: { cohort: any; navigate: any }) {
  const [showJson, setShowJson] = useState(false);
  const conditions: CohortCondition[] = cohort.rule?.conditions ?? [];
  return (
    <div style={{ padding: 16, overflowY: 'auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <Space size={8}>
          <span style={{ fontSize: 13, fontWeight: 600 }}>群组规则</span>
          <StatusPill tone="neutral">{cohort.type === 'dynamic' ? '动态匹配' : '静态快照'}</StatusPill>
          <StatusPill tone="accent">{cohort.rule?.combine === 'OR' ? '满足任意 (OR)' : '同时满足 (AND)'}</StatusPill>
        </Space>
        <Space>
          <Button size="small" icon={<EditOutlined />} onClick={() => navigate(`/cohorts/${cohort.id}/edit`)}>编辑规则</Button>
          <Button size="small" type="link" onClick={() => setShowJson(!showJson)}>
            {showJson ? '隐藏 JSON' : '查看 JSON DSL'}
          </Button>
        </Space>
      </div>

      {conditions.length === 0 ? (
        <div style={{ padding: '40px 16px', textAlign: 'center', color: '#a1a1aa', fontSize: 12, background: '#ffffff', borderRadius: 8, boxShadow: '0 0 0 1px rgba(15,23,42,0.04)' }}>
          暂无规则条件
        </div>
      ) : (
        <Table
          size="small" pagination={false} rowKey={(r: any) => String(r.id ?? r.field)}
          dataSource={conditions}
          columns={[
            { title: '#', width: 50, render: (_: any, __: any, i: number) => (
              <span style={{ fontFamily: "'JetBrains Mono'", color: '#71717a' }}>{i + 1}</span>
            ) },
            { title: '字段', dataIndex: 'field', render: (v, r: any) => (
              <span style={{ fontWeight: 500 }}>
                {fieldLabel[v] ?? v}
                {r.fieldDetail && <span style={{ color: '#71717a', marginLeft: 4 }}>· {r.fieldDetail}</span>}
              </span>
            ) },
            { title: '比较', dataIndex: 'op', width: 90, render: (v) => (
              <span style={{ color: '#71717a' }}>{opLabel[v as CohortOp] ?? v}</span>
            ) },
            { title: '取值', render: (_, r: any) => (
              <span style={{ color: '#2563eb', fontWeight: 500 }}>
                {Array.isArray(r.value) ? r.value.join(' / ') : String(r.value ?? '—')}
                {r.value2 != null && ` 至 ${r.value2}`}
                {r.unit && <span style={{ color: '#71717a', marginLeft: 4, fontWeight: 400 }}>{r.unit}</span>}
              </span>
            ) },
          ]}
        />
      )}

      {showJson && (
        <pre style={{
          marginTop: 12, background: '#0f172a', color: '#e2e8f0',
          padding: 14, borderRadius: 6, fontSize: 11, lineHeight: 1.6,
          margin: '12px 0 0', overflowX: 'auto', fontFamily: "'JetBrains Mono', monospace",
        }}>{JSON.stringify(cohort.rule, null, 2)}</pre>
      )}
    </div>
  );
}

/* ============ Tab 3: 执行历史 ============ */
function HistoryTab({ cohort, runs, navigate }: { cohort: any; runs: any[]; navigate: any }) {
  return (
    <div style={{ padding: 16, overflowY: 'auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: 10 }}>
        <Space size={8}>
          <StatusPill tone="accent" dot>累计执行 {cohort.agentRunCount?.toLocaleString() ?? runs.length} 次</StatusPill>
          <StatusPill tone="warning" dot>累计预警 {cohort.alertCount ?? 0} 条</StatusPill>
          <span style={{ fontSize: 11, color: '#a1a1aa', marginLeft: 8 }}>新建执行请用右上角「对此群组运行智能体」</span>
        </Space>
      </div>
      <Surface padding={0}>
        <Table
          dataSource={runs} rowKey={(r: any) => r.id ?? r.batchId} size="middle" pagination={{ pageSize: 20 }}
          scroll={{ x: 'max-content' }}
          columns={[
            { title: '时间', dataIndex: 'triggeredAt', width: 150, render: (v, r: any) => (
              <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>{fmtTime(v ?? r.startedAt ?? r.date)}</span>
            ) },
            { title: '智能体', dataIndex: 'agentName', render: (v, r: any) => (
              <div>
                <div style={{ fontWeight: 500 }}>{v ?? r.agentNames ?? '—'}</div>
                <div style={{ fontSize: 10, color: '#a1a1aa' }}>{r.agentCategory ?? r.status ?? '—'}</div>
              </div>
            ) },
            { title: '触发方式', dataIndex: 'triggeredBy', width: 120, render: (v) => v ?? 'manual' },
            { title: '成员', dataIndex: 'membersTotal', width: 70, render: (v, r: any) => (
              <span style={{ fontFamily: "'JetBrains Mono'" }}>{v ?? r.totalCount ?? '—'}</span>
            ) },
            { title: '成功', dataIndex: 'success', width: 70, render: (v, r: any) => (
              <span style={{ fontFamily: "'JetBrains Mono'", color: '#16a34a' }}>{v ?? r.successCount ?? 0}</span>
            ) },
            { title: '需关注', dataIndex: 'attention', width: 80, render: (v, r: any) => {
              const n = v ?? r.attentionCount ?? 0;
              return n > 0
                ? <span style={{ fontFamily: "'JetBrains Mono'", color: '#dc2626' }}>{n}</span>
                : <span style={{ color: '#cbd5e1' }}>—</span>;
            } },
            { title: '操作', width: 80, align: 'right' as const, render: (_, r: any) => (
              <a style={{ color: '#2563eb' }} onClick={() => navigate(`/cohorts/${cohort.id}/runs/${r.id ?? r.batchId}`)}>
                查看报告
              </a>
            ) },
          ]}
          locale={{ emptyText: '暂无执行记录。点击右上角「对此群组运行智能体」开始。' }}
        />
      </Surface>
    </div>
  );
}

/* ============ Tab 4: 订阅（单独 tab） ============ */
function SubscribeTab({ cohort, subscribed, onToggleSub }: { cohort: any; subscribed: boolean; onToggleSub: () => void }) {
  const { data: subs } = useApiQuery(
    ['cohort', cohort.id, 'subscribers'],
    () => cohortApi.subscribers(cohort.id),
    { enabled: !!cohort.id },
  );
  const list = subs ?? [];
  return (
    <div style={{ padding: 16, overflowY: 'auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 12 }}>
        <div>
          <div style={{ fontSize: 13, fontWeight: 600 }}>订阅者管理</div>
          <div style={{ fontSize: 11, color: '#71717a', marginTop: 2 }}>
            共 {list.length || cohort.subscriberCount || 0} 人订阅 · 订阅后该群组的新 AI 预警会进入你的 inbox
          </div>
        </div>
        <Button type={subscribed ? 'default' : 'primary'} icon={<BellOutlined />} onClick={onToggleSub}>
          {subscribed ? '取消订阅' : '我要订阅'}
        </Button>
      </div>
      {list.length === 0 ? (
        <div style={{ padding: '40px 16px', textAlign: 'center', color: '#a1a1aa', fontSize: 12, background: '#ffffff', borderRadius: 8, boxShadow: '0 0 0 1px rgba(15,23,42,0.04)' }}>
          暂无订阅者
        </div>
      ) : (
        <Table
          size="small" pagination={false} rowKey="id"
          dataSource={list}
          columns={[
            {
              title: '订阅者',
              dataIndex: 'name',
              render: (v, r: any) => (
                <Space size={10}>
                  <Avatar size={28} style={{ background: 'linear-gradient(135deg, #2563eb, #3b82f6)', fontSize: 12, fontWeight: 600 }}>
                    {(v ?? '?').charAt(0)}
                  </Avatar>
                  <div>
                    <div style={{ fontWeight: 500, color: '#0f172a' }}>{v}</div>
                    {r.username && <div style={{ fontSize: 10, color: '#a1a1aa', fontFamily: "'JetBrains Mono'" }}>@{r.username}</div>}
                  </div>
                </Space>
              ),
            },
            { title: '邮箱', dataIndex: 'email', render: (v) => v ?? <span style={{ color: '#cbd5e1' }}>—</span> },
            {
              title: '订阅时间', dataIndex: 'subscribedAt', width: 150,
              render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>{fmtTime(v)}</span>,
            },
          ]}
        />
      )}
    </div>
  );
}

/* ============ Tab 5: 定时任务（单独 tab） ============ */
function ScheduleTab({ cohort }: { cohort: any }) {
  return (
    <div style={{ padding: 16, overflowY: 'auto' }}>
      <ScheduleCard cohort={cohort} />
    </div>
  );
}

/* ============ Tab 6: 设置（单独 tab）— 列表风格 ============ */
function SettingsTab({ cohort, navigate }: { cohort: any; navigate: any }) {
  const doDelete = async () => {
    try {
      await cohortApi.remove(cohort.id);
      message.success('已删除群组');
      navigate('/cohorts');
    } catch (e: any) {
      message.error(e?.message ?? '删除失败');
    }
  };
  const rows = [
    { label: '可见性', value:
      cohort.visibility === 'private' ? '私有（仅创建者）' :
      cohort.visibility === 'department' ? '科室共享' : '全院公开' },
    { label: '刷新频率', value:
      cohort.type === 'static' ? '静态快照（不刷新）' :
      cohort.refreshInterval === '1h' ? '每 1 小时' :
      cohort.refreshInterval === '4h' ? '每 4 小时' :
      cohort.refreshInterval === '24h' ? '每 24 小时' : '手动刷新' },
    { label: '创建时间', value: cohort.createdAt ? new Date(cohort.createdAt).toLocaleString('zh-CN') : '—' },
    { label: '最近刷新', value: fmtTime(cohort.lastRefreshedAt) },
    { label: '创建者', value: cohort.ownerName },
    { label: '群组类型', value: cohort.type === 'static' ? '静态快照' : '动态匹配' },
    { label: '当前成员数', value: `${cohort.memberCount ?? 0} 人` },
  ];
  return (
    <div style={{ padding: 16, overflowY: 'auto' }}>
      <Table
        size="small" pagination={false} showHeader={false} rowKey="label"
        dataSource={rows}
        columns={[
          { dataIndex: 'label', width: 140, render: (v) => <span style={{ color: '#71717a', fontSize: 12 }}>{v}</span> },
          { dataIndex: 'value', render: (v) => <span style={{ color: '#0f172a', fontSize: 13 }}>{v}</span> },
          {
            width: 50, align: 'right' as const, render: () => (
              <Button type="text" size="small" icon={<EditOutlined />} style={{ color: '#a1a1aa' }} />
            ),
          },
        ]}
      />
      <div style={{ marginTop: 18 }}>
        <Popconfirm
          title="删除群组" okText="确认删除" okButtonProps={{ danger: true }} cancelText="取消"
          onConfirm={doDelete}
        >
          <Tooltip title="仅创建者可删除">
            <Button danger icon={<DeleteOutlined />}>删除此群组</Button>
          </Tooltip>
        </Popconfirm>
      </div>
    </div>
  );
}

function SettingRow({ label, value }: { label: string; value: string }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '8px 0', borderBottom: '1px dashed rgba(15,23,42,0.04)',
      fontSize: 12,
    }}>
      <span style={{ color: '#71717a' }}>{label}</span>
      <Space size={6}>
        <span style={{ color: '#0f172a' }}>{value}</span>
        <Button type="text" size="small" icon={<EditOutlined />} style={{ fontSize: 11 }} />
      </Space>
    </div>
  );
}

/* ============ Tab 5: 统计分析 ============ */
function AnalyticsTab({ cohort }: { cohort: any }) {
  const { data: stats } = useApiQuery(
    ['cohort', cohort.id, 'stats'],
    () => cohortApi.stats(cohort.id),
    { enabled: !!cohort.id },
  );
  const agentFreq = stats?.agentFreqTop5 ?? [];
  const alertTypes = stats?.alertTypeTop5 ?? [];
  const total = Math.max(1, cohort.memberCount || 0);
  const riskRows = [
    { label: '高危', value: cohort.riskDistribution?.high ?? 0,    color: '#dc2626' },
    { label: '中危', value: cohort.riskDistribution?.medium ?? 0,  color: '#d97706' },
    { label: '关注', value: cohort.riskDistribution?.low ?? 0,     color: '#2563eb' },
    { label: '正常', value: cohort.riskDistribution?.normal ?? 0,  color: '#16a34a' },
  ];
  const maxAgentRun  = Math.max(1, ...agentFreq.map((a: any) => a.count || 0));
  const maxAlertHits = Math.max(1, ...alertTypes.map((a: any) => a.count || 0));

  return (
    <div style={{ padding: 16, overflowY: 'auto', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
      <Surface>
        <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 6 }}>
          当前成员数
        </div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginBottom: 10 }}>
          <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 28, fontWeight: 600 }}>{cohort.memberCount ?? 0}</span>
          <span style={{ fontSize: 11, color: '#a1a1aa' }}>人</span>
        </div>
        <div style={{ fontSize: 11, color: '#a1a1aa' }}>
          30 天成员变化趋势 — cohort_snapshot 每次 refresh 落一条快照，时间够长可形成趋势。
        </div>
      </Surface>

      <Surface>
        <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 6 }}>
          风险分布
        </div>
        <div style={{ marginTop: 16 }}>
          {riskRows.map((r) => {
            const pct = Math.round((r.value / total) * 100);
            return (
              <div key={r.label} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8, fontSize: 12 }}>
                <span style={{ width: 40, color: r.color, fontWeight: 500 }}>{r.label}</span>
                <div style={{ flex: 1, height: 8, background: '#f4f4f5', borderRadius: 4, overflow: 'hidden' }}>
                  <div style={{ width: `${pct}%`, height: '100%', background: r.color }} />
                </div>
                <span style={{ fontFamily: "'JetBrains Mono'", width: 36, textAlign: 'right' }}>{r.value}</span>
                <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa', width: 36, textAlign: 'right' }}>{pct}%</span>
              </div>
            );
          })}
        </div>
      </Surface>

      {/* 智能体执行频次 Top 5 */}
      <Surface style={{ gridColumn: 'span 2' }}>
        <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 10 }}>
          智能体执行频次 <span style={{ fontSize: 11, color: '#a1a1aa', fontWeight: 400 }}>Top 5</span>
        </div>
        {agentFreq.length === 0 ? (
          <div style={{ padding: '20px 0', textAlign: 'center', color: '#a1a1aa', fontSize: 12 }}>
            暂无执行记录
          </div>
        ) : agentFreq.map((a: any) => {
          const pct = Math.round((a.count / maxAgentRun) * 100);
          return (
            <div key={a.agentId} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8, fontSize: 12 }}>
              <span style={{ minWidth: 200, color: '#0f172a' }}>
                {a.agentName}
                {a.agentCategory && <span style={{ fontSize: 10, color: '#a1a1aa', marginLeft: 6 }}>· {a.agentCategory}</span>}
              </span>
              <div style={{ flex: 1, height: 8, background: '#f4f4f5', borderRadius: 4, overflow: 'hidden' }}>
                <div style={{ width: `${pct}%`, height: '100%', background: '#2563eb' }} />
              </div>
              <span style={{ fontFamily: "'JetBrains Mono'", width: 50, textAlign: 'right' }}>{a.count.toLocaleString()}</span>
            </div>
          );
        })}
      </Surface>

      {/* 预警类型 Top 5 */}
      <Surface style={{ gridColumn: 'span 2' }}>
        <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 10 }}>
          预警类型 <span style={{ fontSize: 11, color: '#a1a1aa', fontWeight: 400 }}>Top 5 · 按 AI 摘要 categories 词频</span>
        </div>
        {alertTypes.length === 0 ? (
          <div style={{ padding: '20px 0', textAlign: 'center', color: '#a1a1aa', fontSize: 12 }}>
            暂无预警 — 等成员被 agent 跑过且 LLM 输出 SUMMARY JSON 后这里才有数据
          </div>
        ) : alertTypes.map((a: any) => {
          const pct = Math.round((a.count / maxAlertHits) * 100);
          return (
            <div key={a.category} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8, fontSize: 12 }}>
              <span style={{ minWidth: 140, color: '#7c3aed', fontWeight: 500 }}>{a.category}</span>
              <div style={{ flex: 1, height: 8, background: '#f4f4f5', borderRadius: 4, overflow: 'hidden' }}>
                <div style={{ width: `${pct}%`, height: '100%', background: '#7c3aed' }} />
              </div>
              <span style={{ fontFamily: "'JetBrains Mono'", width: 50, textAlign: 'right' }}>{a.count}</span>
              <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa', width: 32, textAlign: 'right' }}>例</span>
            </div>
          );
        })}
      </Surface>
    </div>
  );
}

/* ============ 定时执行任务（多 agent × cron）卡片 ============ */
function ScheduleCard({ cohort }: { cohort: any }) {
  const qc = useQueryClient();
  const cohortId = cohort.id;
  const { data: schedules } = useApiQuery(
    ['cohort', cohortId, 'schedules'],
    () => cohortApi.listSchedules(cohortId),
    { enabled: !!cohortId },
  );
  const { data: agentListData } = useApiQuery(['agent', 'all-for-schedule'],
    () => agentApi.list({ size: 100 } as any));
  const agentList: AgentItem[] = (agentListData ?? []).filter((a: any) => a.status === 'active' || a.status === 'canary');
  const { data: groupListData } = useApiQuery(['agent-group', 'all-for-schedule'],
    () => agentGroupApi.list({ size: 50 } as any));
  const groupList: AgentGroupItem[] = (groupListData ?? []).filter((g: any) => g.status === 'active' || g.status === 'canary');

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<{ name: string; cron: string; agentIds: (string | number)[] }>({
    name: '', cron: '0 0 4 * * *', agentIds: [],
  });

  // 常用 cron 预设
  const cronPresets = [
    { value: '0 0 * * * *',    label: '每小时（整点）' },
    { value: '0 0 */4 * * *',  label: '每 4 小时' },
    { value: '0 0 4 * * *',    label: '每天 04:00' },
    { value: '0 0 8 * * *',    label: '每天 08:00' },
    { value: '0 0 16 * * *',   label: '每天 16:00' },
    { value: '0 0 0 * * *',    label: '每天 0 点' },
  ];
  const cronLabel = (c: string) => cronPresets.find((p) => p.value === c)?.label ?? c;
  const agentName = (id: any) => agentList.find((a: any) => String(a.id) === String(id))?.name ?? id;

  const submit = async () => {
    if (!form.name || form.agentIds.length === 0) {
      message.warning('请填名称并至少选一个智能体'); return;
    }
    try {
      await cohortApi.createSchedule(cohortId, form);
      message.success('已创建定时任务');
      setOpen(false);
      setForm({ name: '', cron: '0 0 4 * * *', agentIds: [] });
      qc.invalidateQueries({ queryKey: ['cohort', cohortId, 'schedules'] });
    } catch (e: any) { message.error(e?.message ?? '创建失败'); }
  };
  const remove = async (sid: any) => {
    try {
      await cohortApi.deleteSchedule(cohortId, sid);
      qc.invalidateQueries({ queryKey: ['cohort', cohortId, 'schedules'] });
    } catch (e: any) { message.error(e?.message ?? '删除失败'); }
  };
  const toggle = async (sid: any, enabled: boolean) => {
    try {
      await cohortApi.toggleSchedule(cohortId, sid, enabled);
      qc.invalidateQueries({ queryKey: ['cohort', cohortId, 'schedules'] });
    } catch (e: any) { message.error(e?.message ?? '操作失败'); }
  };

  return (
    <Surface>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <div>
          <div style={{ fontSize: 13, fontWeight: 600 }}>定时执行任务</div>
          <div style={{ fontSize: 11, color: '#71717a', marginTop: 2 }}>
            按 cron 定时对群组成员触发多个智能体（如 每天 04:00 跑 抗菌药 + 查房）
          </div>
        </div>
        <Button icon={<PlayCircleOutlined />} onClick={() => setOpen(true)}>新增定时任务</Button>
      </div>
      {(schedules ?? []).length === 0 ? (
        <div style={{ padding: 24, textAlign: 'center', color: '#a1a1aa', fontSize: 12 }}>
          暂无定时任务
        </div>
      ) : (
        <Table
          size="small" pagination={false}
          dataSource={schedules} rowKey="id"
          columns={[
            { title: '名称', dataIndex: 'name' },
            { title: '触发频率', dataIndex: 'cron', render: (c) => cronLabel(c) },
            { title: '智能体', dataIndex: 'agentIds', render: (ids: any[]) => (
              <Space size={4} wrap>{(ids ?? []).map((id) => (
                <Tag key={id}>{agentName(id)}</Tag>
              ))}</Space>
            ) },
            { title: '上次触发', dataIndex: 'lastRunAt', width: 120, render: (v) => (
              <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>{fmtTime(v)}</span>
            ) },
            { title: '状态', dataIndex: 'enabled', width: 80, render: (v, r: any) => (
              <a onClick={() => toggle(r.id, !v)} style={{ color: v ? '#16a34a' : '#a1a1aa' }}>
                {v ? '已启用' : '已停用'}
              </a>
            ) },
            { title: '', width: 50, align: 'right' as const, render: (_, r: any) => (
              <Popconfirm title="删除定时任务？" onConfirm={() => remove(r.id)}>
                <Button size="small" type="text" danger icon={<DeleteOutlined />} />
              </Popconfirm>
            ) },
          ]}
        />
      )}

      <Modal
        title="新增定时任务"
        open={open}
        onCancel={() => setOpen(false)}
        onOk={submit}
        okText="保存"
        width={520}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <div style={{ fontSize: 12, color: '#71717a', marginBottom: 4 }}>名称</div>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="如：每天 04:00 抗菌药+查房" />
          </div>
          <div>
            <div style={{ fontSize: 12, color: '#71717a', marginBottom: 4 }}>触发频率</div>
            <Select
              style={{ width: '100%' }}
              value={form.cron}
              onChange={(v) => setForm({ ...form, cron: v })}
              options={cronPresets}
            />
          </div>
          <div>
            <div style={{ fontSize: 12, color: '#71717a', marginBottom: 4 }}>智能体（可多选）</div>
            <Select
              mode="multiple" showSearch optionFilterProp="label"
              style={{ width: '100%' }}
              placeholder="选择要执行的智能体"
              value={form.agentIds}
              onChange={(v) => setForm({ ...form, agentIds: v as (string | number)[] })}
              options={agentList.map((a: any) => ({ value: a.id, label: `${a.name}（${a.category ?? '—'}）` }))}
            />
          </div>
          <div>
            <div style={{ fontSize: 12, color: '#71717a', marginBottom: 4 }}>或：从智能体组快速填充</div>
            <Select
              showSearch optionFilterProp="label"
              allowClear
              style={{ width: '100%' }}
              placeholder="选择智能体组（自动展开为该组所有 agent）"
              onChange={(gid) => {
                const g: any = groupList.find((x: any) => String(x.id) === String(gid));
                if (!g) return;
                const ids = (g.nodes ?? []).map((n: any) => n.agentId).filter(Boolean);
                setForm({ ...form, agentIds: ids });
                message.info(`已从 ${g.name} 展开 ${ids.length} 个 agent`);
              }}
              options={groupList.map((g: any) => ({ value: g.id, label: `${g.name}（${(g.nodes ?? []).length} 节点）` }))}
            />
          </div>
          <div style={{ fontSize: 11, color: '#a1a1aa' }}>
            到点后将对群组当前 <strong>{cohort.memberCount ?? 0}</strong> 名成员逐个触发所选每个智能体（并行，不走 DAG 编排）。
          </div>
        </div>
      </Modal>
    </Surface>
  );
}
