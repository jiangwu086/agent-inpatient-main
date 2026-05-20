// 群组详情页 v1
import { Button, Tabs, Table, Space, Avatar, Popconfirm, Tooltip, message } from 'antd';
import {
  ArrowLeftOutlined, ApartmentOutlined, SnippetsOutlined,
  EditOutlined, PlayCircleOutlined, BellOutlined,
  ReloadOutlined, DeleteOutlined, RightOutlined,
} from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { useHideChromeOnMount } from '@/stores/ui';
import { useState } from 'react';
import { cohorts as mockCohorts, cohortAgentRuns as mockCohortAgentRuns } from '@/mock/cohorts';
import { patients } from '@/mock';
import { StatusPill, RiskBadge, Surface } from '@/components/ui';
import { useApiQuery } from '@/hooks/useApi';
import { cohortApi } from '@/api/cohort';
import type { Patient, CohortCondition, CohortOp, Cohort } from '@/types';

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

function fmtTime(s: string) {
  return new Date(s).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

// pseudo matcher：基于 rule.conditions 简单 filter patients
function pseudoMatch(cohort: Cohort | undefined): Patient[] {
  if (!cohort) return [];
  let result: Patient[] = patients.slice();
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
  if (result.length === 0) result = patients.slice(0, 3);
  return result.slice(0, cohort.memberCount);
}

export default function CohortDetail() {
  useHideChromeOnMount();
  const { id } = useParams();
  const navigate = useNavigate();
  const cohortId = Number(id);
  const { data: cohortData } = useApiQuery(['cohort', cohortId], () => cohortApi.get(cohortId), { enabled: !Number.isNaN(cohortId) });
  const cohort: Cohort = cohortData ?? mockCohorts.find((c) => c.id === cohortId) ?? mockCohorts[0];
  const [subscribed, setSubscribed] = useState(cohort.isSubscribed ?? false);

  const { data: runsData } = useApiQuery(
    ['cohort', cohortId, 'agent-runs'],
    () => cohortApi.agentRuns(cohortId),
    { enabled: !Number.isNaN(cohortId) },
  );
  const members = pseudoMatch(cohort);
  const runs = runsData ?? mockCohortAgentRuns[cohort.id] ?? [];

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
                  <span>每 {cohort.refreshInterval} 刷新</span>
                </>
              )}
            </div>
          </div>
        </Space>
        <Space size={6}>
          <Button size="small" icon={subscribed ? <BellOutlined /> : <BellOutlined />}
            onClick={() => setSubscribed(!subscribed)}>
            {subscribed ? '取消订阅' : '订阅'}
          </Button>
          <Button size="small" icon={<EditOutlined />} onClick={() => navigate(`/cohorts/${cohort.id}/edit`)}>
            编辑
          </Button>
          <Button size="small" type="primary" icon={<PlayCircleOutlined />}
            onClick={() => message.info('启动智能体执行向导（mock）')}>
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
              children: <MembersTab cohort={cohort} members={members} navigate={navigate} /> },
            { key: 'rule',     label: <span>规则定义</span>,
              children: <RuleTab cohort={cohort} navigate={navigate} /> },
            { key: 'history',  label: <span>执行历史 <span style={{ fontFamily: "'JetBrains Mono'", color: '#a1a1aa', marginLeft: 4 }}>{cohort.agentRunCount ?? runs.length}</span></span>,
              children: <HistoryTab cohort={cohort} runs={runs} /> },
            { key: 'sub',      label: <span>订阅 / 设置 <span style={{ fontFamily: "'JetBrains Mono'", color: '#a1a1aa', marginLeft: 4 }}>{cohort.subscriberCount ?? 0}</span></span>,
              children: <SubTab cohort={cohort} subscribed={subscribed} onToggleSub={() => setSubscribed(!subscribed)} navigate={navigate} /> },
            { key: 'analytic', label: <span>统计分析</span>,
              children: <AnalyticsTab cohort={cohort} /> },
          ]}
          style={{ flex: 1, display: 'flex', flexDirection: 'column' }}
        />
      </div>
    </div>
  );
}

/* ============ Tab 1: 成员列表 ============ */
function MembersTab({ cohort, members, navigate }: { cohort: any; members: Patient[]; navigate: any }) {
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
          <Button size="small" icon={<ReloadOutlined />} onClick={() => message.success('已刷新群组成员')}>立即刷新</Button>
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
                  <Avatar size={24} style={{ background: p.gender === 'male' ? 'linear-gradient(135deg, #0f766e, #14b8a6)' : 'linear-gradient(135deg, #be185d, #ec4899)', fontSize: 10, fontWeight: 600 }}>{p.name.charAt(0)}</Avatar>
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

/* ============ Tab 2: 规则定义 ============ */
function RuleTab({ cohort, navigate }: { cohort: any; navigate: any }) {
  const [showJson, setShowJson] = useState(false);
  return (
    <div style={{ padding: 16, overflowY: 'auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <span style={{ fontSize: 12, color: '#71717a' }}>
          群组规则（{cohort.type === 'dynamic' ? '动态匹配' : '静态快照'}）
        </span>
        <Button size="small" icon={<EditOutlined />} onClick={() => navigate(`/cohorts/${cohort.id}/edit`)}>编辑规则</Button>
      </div>

      <Surface>
        <div style={{ marginBottom: 14 }}>
          <span style={{ fontSize: 11, color: '#71717a', letterSpacing: '0.06em', textTransform: 'uppercase', marginRight: 8 }}>组合方式</span>
          <StatusPill tone="accent">{cohort.rule?.combine === 'OR' ? '满足任意 (OR)' : '同时满足 (AND)'}</StatusPill>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {(cohort.rule?.conditions ?? []).map((c: CohortCondition, i: number) => (
            <div key={c.id} style={{
              display: 'flex', alignItems: 'center', gap: 10,
              padding: '10px 12px',
              background: '#fafaf9', borderRadius: 6, fontSize: 13,
            }}>
              <span style={{
                width: 22, height: 22, borderRadius: 4,
                background: '#ffffff', color: '#71717a', fontSize: 11,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontFamily: "'JetBrains Mono'", flexShrink: 0,
                border: '1px solid rgba(15,23,42,0.06)',
              }}>{i + 1}</span>
              <span style={{ fontWeight: 500, color: '#0f172a' }}>
                {fieldLabel[c.field] ?? c.field}
                {c.fieldDetail && <span style={{ color: '#71717a', marginLeft: 4 }}>· {c.fieldDetail}</span>}
              </span>
              <span style={{ color: '#71717a' }}>{opLabel[c.op]}</span>
              <span style={{ fontWeight: 500, color: '#2563eb' }}>
                {Array.isArray(c.value) ? c.value.join(' / ') : String(c.value)}
                {c.value2 != null && ` 至 ${c.value2}`}
                {c.unit && <span style={{ color: '#71717a', marginLeft: 4, fontWeight: 400 }}>{c.unit}</span>}
              </span>
            </div>
          ))}
        </div>
      </Surface>

      <Surface style={{ marginTop: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <span style={{ fontSize: 11, color: '#71717a', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
            JSON DSL
          </span>
          <Button size="small" type="link" onClick={() => setShowJson(!showJson)}>
            {showJson ? '隐藏' : '展开'} <RightOutlined style={{ fontSize: 10, transform: showJson ? 'rotate(90deg)' : 'none' }} />
          </Button>
        </div>
        {showJson && (
          <pre style={{
            background: '#0f172a', color: '#e2e8f0',
            padding: 14, borderRadius: 6,
            fontSize: 11, lineHeight: 1.6,
            margin: 0, overflowX: 'auto',
            fontFamily: "'JetBrains Mono', monospace",
          }}>{JSON.stringify(cohort.rule, null, 2)}</pre>
        )}
      </Surface>
    </div>
  );
}

/* ============ Tab 3: 执行历史 ============ */
function HistoryTab({ cohort, runs }: { cohort: any; runs: any[] }) {
  return (
    <div style={{ padding: 16, overflowY: 'auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <Space size={8}>
          <StatusPill tone="accent" dot>累计执行 {cohort.agentRunCount?.toLocaleString() ?? 0} 次</StatusPill>
          <StatusPill tone="warning" dot>累计预警 {cohort.alertCount ?? 0} 条</StatusPill>
        </Space>
        <Button size="small" type="primary" icon={<PlayCircleOutlined />}
          onClick={() => message.info('启动新的智能体执行（mock）')}>
          立即执行新智能体
        </Button>
      </div>
      <Surface padding={0}>
        <Table
          dataSource={runs} rowKey="id" size="middle" pagination={{ pageSize: 20 }}
          scroll={{ x: 'max-content' }}
          columns={[
            { title: '时间', dataIndex: 'date', width: 130, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>{fmtTime(v)}</span> },
            { title: '智能体', dataIndex: 'agentName', render: (v, r: any) => (
              <div>
                <div style={{ fontWeight: 500 }}>{v}</div>
                <div style={{ fontSize: 10, color: '#a1a1aa' }}>{r.agentCategory}</div>
              </div>
            ) },
            { title: '触发方式', dataIndex: 'triggeredBy', width: 140 },
            { title: '成员', dataIndex: 'membersTotal', width: 70, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'" }}>{v}</span> },
            { title: '成功', dataIndex: 'success', width: 70, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", color: '#16a34a' }}>{v}</span> },
            { title: '需关注', dataIndex: 'attention', width: 80, render: (v) => v > 0 ? <span style={{ fontFamily: "'JetBrains Mono'", color: '#dc2626' }}>{v}</span> : <span style={{ color: '#cbd5e1' }}>—</span> },
            { title: '操作', width: 80, align: 'right' as const, render: () => <a style={{ color: '#2563eb' }}>查看报告</a> },
          ]}
          locale={{ emptyText: '暂无执行记录' }}
        />
      </Surface>
    </div>
  );
}

/* ============ Tab 4: 订阅 / 设置 ============ */
function SubTab({ cohort, subscribed, onToggleSub, navigate }: { cohort: any; subscribed: boolean; onToggleSub: () => void; navigate: any }) {
  void navigate;
  return (
    <div style={{ padding: 16, overflowY: 'auto', display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))', alignItems: 'start' }}>
      {/* 订阅 */}
      <Surface>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 12 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 600 }}>订阅者管理</div>
            <div style={{ fontSize: 11, color: '#71717a', marginTop: 2 }}>
              共 {cohort.subscriberCount ?? 0} 人订阅 · 订阅后该群组的新 AI 预警会进入你的 inbox
            </div>
          </div>
          <Button type={subscribed ? 'default' : 'primary'} icon={<BellOutlined />} onClick={onToggleSub}>
            {subscribed ? '取消订阅' : '我要订阅'}
          </Button>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {(cohort.subscriberNames ?? []).map((n: string) => (
            <div key={n} style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              padding: '4px 10px 4px 4px',
              background: '#fafaf9', borderRadius: 16,
              fontSize: 12,
            }}>
              <Avatar size={20} style={{ background: 'linear-gradient(135deg, #2563eb, #3b82f6)', fontSize: 10, fontWeight: 600 }}>{n.charAt(0)}</Avatar>
              <span>{n}</span>
            </div>
          ))}
          {(!cohort.subscriberNames || cohort.subscriberNames.length === 0) && (
            <span style={{ fontSize: 12, color: '#a1a1aa' }}>暂无订阅者</span>
          )}
        </div>
      </Surface>

      {/* 设置 */}
      <Surface>
        <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 12 }}>设置</div>
        <SettingRow label="可见性" value={
          cohort.visibility === 'private' ? '私有（仅创建者）' :
          cohort.visibility === 'department' ? '科室共享' : '全院公开'
        } />
        <SettingRow label="刷新频率" value={
          cohort.type === 'static' ? '静态快照（不刷新）' :
          cohort.refreshInterval === '1h' ? '每 1 小时' :
          cohort.refreshInterval === '4h' ? '每 4 小时' :
          cohort.refreshInterval === '24h' ? '每 24 小时' : '手动刷新'
        } />
        <SettingRow label="创建时间" value={cohort.createdAt ? new Date(cohort.createdAt).toLocaleString('zh-CN') : '—'} />
        <SettingRow label="最近刷新" value={fmtTime(cohort.lastRefreshedAt)} />
        <SettingRow label="创建者" value={cohort.ownerName} />
        <div style={{ marginTop: 18, padding: '12px 0', borderTop: '1px solid rgba(15,23,42,0.06)' }}>
          <Popconfirm
            title="删除群组"
            description="删除后该群组规则、订阅、执行记录都会丢失，确认删除？"
            okText="确认删除" okButtonProps={{ danger: true }}
            cancelText="取消"
            onConfirm={() => message.warning('已删除（mock）')}
          >
            <Tooltip title="仅创建者可删除">
              <Button danger icon={<DeleteOutlined />}>删除此群组</Button>
            </Tooltip>
          </Popconfirm>
        </div>
      </Surface>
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
  // 假数据
  const memberTrend = [22, 24, 23, 26, 25, 28, 30, 32, 31, 33, 35, 36, 35, 37, 38, 38, 37, 39, 40, 38, 41, 40, 38, 37, 38, 38, 36, 37, 38, cohort.memberCount];
  const agentRuns = [
    { name: '医嘱审核 & 实时干预', count: 4286 },
    { name: '药学监护',             count: 2104 },
    { name: 'TDM 解读',             count: 1287 },
    { name: '药学查房',             count: 528 },
    { name: 'ADR 监测',             count: 216 },
  ];
  const maxRun = Math.max(...agentRuns.map((a) => a.count));

  return (
    <div style={{ padding: 16, overflowY: 'auto', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
      <Surface>
        <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 6 }}>
          成员变化 · 近 30 天
        </div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginBottom: 10 }}>
          <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 28, fontWeight: 600 }}>{cohort.memberCount}</span>
          <span style={{ fontSize: 11, color: '#16a34a' }}>↑ +{cohort.memberCount - memberTrend[0]} 较 30 天前</span>
        </div>
        <svg viewBox="0 0 300 80" width="100%" height={80}>
          <polyline
            fill="none" stroke="#2563eb" strokeWidth="2"
            points={memberTrend.map((v, i) => `${(i / (memberTrend.length - 1)) * 300},${80 - (v / 45) * 70}`).join(' ')}
          />
          <polyline
            fill="rgba(37,99,235,0.06)" stroke="none"
            points={`0,80 ${memberTrend.map((v, i) => `${(i / (memberTrend.length - 1)) * 300},${80 - (v / 45) * 70}`).join(' ')} 300,80`}
          />
        </svg>
      </Surface>

      <Surface>
        <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 6 }}>
          风险分布
        </div>
        <div style={{ marginTop: 16 }}>
          {[
            { label: '高危', value: cohort.riskDistribution.high, color: '#dc2626' },
            { label: '中危', value: cohort.riskDistribution.medium, color: '#d97706' },
            { label: '关注', value: cohort.riskDistribution.low,    color: '#2563eb' },
            { label: '正常', value: cohort.riskDistribution.normal, color: '#16a34a' },
          ].map((r) => {
            const pct = Math.round((r.value / cohort.memberCount) * 100);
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

      <Surface style={{ gridColumn: 'span 2' }}>
        <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 10 }}>
          智能体执行频次 Top 5
        </div>
        {agentRuns.map((a) => {
          const pct = Math.round((a.count / maxRun) * 100);
          return (
            <div key={a.name} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8, fontSize: 12 }}>
              <span style={{ width: 200, color: '#0f172a' }}>{a.name}</span>
              <div style={{ flex: 1, height: 8, background: '#f4f4f5', borderRadius: 4, overflow: 'hidden' }}>
                <div style={{ width: `${pct}%`, height: '100%', background: '#2563eb' }} />
              </div>
              <span style={{ fontFamily: "'JetBrains Mono'", width: 60, textAlign: 'right', color: '#3f3f46' }}>{a.count.toLocaleString()}</span>
            </div>
          );
        })}
      </Surface>

      <Surface style={{ gridColumn: 'span 2' }}>
        <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 10 }}>
          预警类型 Top 5
        </div>
        <table style={{ width: '100%', fontSize: 12 }}>
          <thead>
            <tr style={{ color: '#71717a', textAlign: 'left' }}>
              <th style={{ padding: '6px 0', fontWeight: 500 }}>类型</th>
              <th style={{ padding: '6px 0', fontWeight: 500, width: 80 }}>近 30 天</th>
              <th style={{ padding: '6px 0', fontWeight: 500, width: 80 }}>较上月</th>
            </tr>
          </thead>
          <tbody>
            {[
              { type: '剂量超量', n: 32, delta: '+4' },
              { type: '药物相互作用', n: 21, delta: '-2' },
              { type: '过敏风险', n: 14, delta: '+1' },
              { type: '肝肾损伤监测', n: 12, delta: '+3' },
              { type: '重复用药', n: 9, delta: '-1' },
            ].map((r, i) => (
              <tr key={i} style={{ borderTop: '1px solid rgba(15,23,42,0.04)' }}>
                <td style={{ padding: '6px 0' }}>{r.type}</td>
                <td style={{ padding: '6px 0', fontFamily: "'JetBrains Mono'" }}>{r.n}</td>
                <td style={{ padding: '6px 0', fontFamily: "'JetBrains Mono'", color: r.delta.startsWith('+') ? '#dc2626' : '#16a34a' }}>{r.delta}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Surface>
    </div>
  );
}
