import { Space, Button, Tabs, Avatar, Table } from 'antd';
import { PlusOutlined, PlayCircleOutlined, EditOutlined, BellOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { cohorts } from '@/mock';
import { StatusPill, Surface, PageTitle, Metric, ViewToggle } from '@/components/ui';
import { useViewMode } from '@/hooks/useViewMode';
import type { Cohort } from '@/types';

function CohortCard({ c }: { c: Cohort }) {
  const navigate = useNavigate();
  const attentionPct = Math.round((c.riskDistribution.high + c.riskDistribution.medium) / c.memberCount * 100);
  return (
    <Surface
      hoverable
      onClick={() => navigate('/cohorts/' + c.id)}
      style={{ marginBottom: 12 }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <StatusPill tone={c.type === 'dynamic' ? 'accent' : 'neutral'}>
              {c.type === 'dynamic' ? '动态群组' : '静态快照'}
            </StatusPill>
            {c.isSubscribed && <StatusPill tone="info" dot>已订阅</StatusPill>}
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: '#0f172a', letterSpacing: '-0.01em' }}>{c.name}</h3>
          </div>
          {c.description && <p style={{ margin: '0 0 12px', color: '#64748b', fontSize: 13 }}>{c.description}</p>}
        </div>
        <Space>
          <Button size="small" type="primary" icon={<PlayCircleOutlined />}>立即执行</Button>
          <Button size="small" icon={<EditOutlined />}>编辑</Button>
          <Button size="small" type="text" icon={<BellOutlined />} />
        </Space>
      </div>

      <div style={{
        display: 'grid', gridTemplateColumns: 'auto 1fr auto auto', gap: 16, alignItems: 'center',
        padding: 14, background: '#fafaf9', borderRadius: 6, border: '1px solid #f1f5f9',
      }}>
        <div>
          <div style={{ fontSize: 11, color: '#64748b', letterSpacing: '0.08em', textTransform: 'uppercase' }}>成员</div>
          <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 24, fontWeight: 600, color: '#0f172a', letterSpacing: '-0.02em', lineHeight: 1 }}>
            {c.memberCount}
          </div>
        </div>

        <div>
          <div style={{ fontSize: 11, color: '#64748b', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 6 }}>风险分布</div>
          <div style={{ display: 'flex', height: 8, borderRadius: 4, overflow: 'hidden', background: '#f1f5f9' }}>
            <div style={{ width: `${(c.riskDistribution.high / c.memberCount) * 100}%`, background: '#b91c1c' }} />
            <div style={{ width: `${(c.riskDistribution.medium / c.memberCount) * 100}%`, background: '#b45309' }} />
            <div style={{ width: `${(c.riskDistribution.low / c.memberCount) * 100}%`, background: '#ca8a04' }} />
            <div style={{ width: `${(c.riskDistribution.normal / c.memberCount) * 100}%`, background: '#15803d' }} />
          </div>
          <div style={{ display: 'flex', gap: 12, marginTop: 8, fontSize: 11, fontFamily: "'JetBrains Mono'" }}>
            <span style={{ color: '#b91c1c' }}>● {c.riskDistribution.high}</span>
            <span style={{ color: '#b45309' }}>● {c.riskDistribution.medium}</span>
            <span style={{ color: '#ca8a04' }}>● {c.riskDistribution.low}</span>
            <span style={{ color: '#15803d' }}>● {c.riskDistribution.normal}</span>
          </div>
        </div>

        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 11, color: '#64748b', letterSpacing: '0.08em', textTransform: 'uppercase' }}>需关注</div>
          <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 20, fontWeight: 600, color: attentionPct > 30 ? '#b91c1c' : '#0f172a' }}>
            {attentionPct}%
          </div>
        </div>

        <div style={{ textAlign: 'right', minWidth: 110 }}>
          <div style={{ fontSize: 11, color: '#64748b', marginBottom: 2 }}>最后执行</div>
          <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#0f172a' }}>
            {new Date(c.lastRefreshedAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}
          </div>
        </div>
      </div>

      <div style={{ marginTop: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Space size={6} style={{ fontSize: 11, color: '#94a3b8' }}>
          <Avatar size={20} style={{ background: '#0f766e', fontSize: 10 }}>{c.ownerName.charAt(0)}</Avatar>
          <span>{c.ownerName}</span>
          <span>·</span>
          <span>{c.subscriberCount ?? 0} 人订阅</span>
        </Space>
      </div>
    </Surface>
  );
}

function CohortTable({ data }: { data: Cohort[] }) {
  const navigate = useNavigate();
  return (
    <Surface padding={0}>
      <Table dataSource={data} rowKey="id" size="middle" pagination={{ pageSize: 20 }}
        onRow={(c) => ({ onClick: () => navigate('/cohorts/' + c.id), style: { cursor: 'pointer' } })}
        columns={[
          { title: '群组', render: (_, c: Cohort) => (
            <div><div style={{ fontWeight: 500 }}>{c.name}</div>{c.description && <div style={{ fontSize: 11, color: '#71717a', marginTop: 2 }}>{c.description}</div>}</div>
          )},
          { title: '类型', dataIndex: 'type', width: 90, render: (t) => <StatusPill tone={t === 'dynamic' ? 'accent' : 'neutral'}>{t === 'dynamic' ? '动态' : '静态'}</StatusPill> },
          { title: '成员', dataIndex: 'memberCount', width: 80, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontWeight: 600 }}>{v}</span> },
          { title: '风险分布', width: 240, render: (_, c: Cohort) => (
            <Space size={4}>
              <span style={{ fontFamily: "'JetBrains Mono'", color: '#dc2626', fontSize: 11 }}>● {c.riskDistribution.high}</span>
              <span style={{ fontFamily: "'JetBrains Mono'", color: '#d97706', fontSize: 11 }}>● {c.riskDistribution.medium}</span>
              <span style={{ fontFamily: "'JetBrains Mono'", color: '#ca8a04', fontSize: 11 }}>● {c.riskDistribution.low}</span>
              <span style={{ fontFamily: "'JetBrains Mono'", color: '#16a34a', fontSize: 11 }}>● {c.riskDistribution.normal}</span>
            </Space>
          )},
          { title: '负责人', dataIndex: 'ownerName', width: 90 },
          { title: '订阅', dataIndex: 'subscriberCount', width: 70, render: (v) => v ? <span style={{ fontFamily: "'JetBrains Mono'" }}>{v}</span> : <span style={{ color: '#cbd5e1' }}>—</span> },
          { title: '最近执行', dataIndex: 'lastRefreshedAt', width: 140, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>{new Date(v).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}</span> },
          { title: '', width: 200, align: 'right' as const, render: (_, c: Cohort) => (
            <Space size={2}>
              <Button type="text" size="small" icon={<PlayCircleOutlined />} onClick={(e) => { e.stopPropagation(); navigate(`/runs/new?cohort=${c.id}`); }} title="执行" />
              <Button type="text" size="small" icon={<EditOutlined />} onClick={(e) => { e.stopPropagation(); navigate(`/cohorts/${c.id}`); }} title="编辑" />
              <Button type="text" size="small" icon={<BellOutlined />} title="订阅" />
            </Space>
          )},
        ]}
      />
    </Surface>
  );
}

export default function CohortList() {
  const navigate = useNavigate();
  const [view, setView] = useViewMode('cohorts', 'cards');
  const [tab, setTab] = useState('mine');

  const getCohortsByTab = (t: string) => {
    if (t === 'mine') return cohorts.filter((c) => c.ownerName === '张药师');
    if (t === 'sub') return cohorts.filter((c) => c.isSubscribed);
    if (t === 'dept') return cohorts.filter((c) => c.visibility !== 'private');
    return cohorts;
  };
  const currentList = getCohortsByTab(tab);

  return (
    <div>
      <PageTitle
        eyebrow="智能体"
        title="患者群组"
        description="按多维条件圈定患者群组，可订阅 / 定时刷新 / 批量执行智能体"
        action={<Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/cohorts/new')}>创建群组</Button>}
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }}>
        <Surface><Metric label="我创建的" value={cohorts.filter((c) => c.ownerName === '张药师').length} /></Surface>
        <Surface><Metric label="我订阅的" value={cohorts.filter((c) => c.isSubscribed).length} accent="info" /></Surface>
        <Surface><Metric label="科室共享" value={cohorts.filter((c) => c.visibility !== 'private').length} accent="success" /></Surface>
        <Surface><Metric label="动态总匹配数" value={cohorts.filter((c) => c.type === 'dynamic').reduce((s, c) => s + c.memberCount, 0)} sublabel="实时" /></Surface>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <Tabs
          activeKey={tab}
          onChange={setTab}
          tabBarStyle={{ margin: 0 }}
          items={[
            { key: 'mine', label: <>我创建的 <span style={{ fontFamily: "'JetBrains Mono'", color: '#a1a1aa', marginLeft: 4 }}>{cohorts.filter((c) => c.ownerName === '张药师').length}</span></> },
            { key: 'sub',  label: <>我订阅的 <span style={{ fontFamily: "'JetBrains Mono'", color: '#a1a1aa', marginLeft: 4 }}>{cohorts.filter((c) => c.isSubscribed).length}</span></> },
            { key: 'dept', label: <>科室共享 <span style={{ fontFamily: "'JetBrains Mono'", color: '#a1a1aa', marginLeft: 4 }}>{cohorts.filter((c) => c.visibility !== 'private').length}</span></> },
            { key: 'all',  label: <>全部 <span style={{ fontFamily: "'JetBrains Mono'", color: '#a1a1aa', marginLeft: 4 }}>{cohorts.length}</span></> },
          ]}
        />
        <ViewToggle value={view} onChange={setView} />
      </div>

      {view === 'cards' && <div>{currentList.map((c) => <CohortCard key={c.id} c={c} />)}</div>}
      {view === 'list' && <CohortTable data={currentList} />}
    </div>
  );
}
