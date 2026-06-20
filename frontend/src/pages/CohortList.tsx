import { Space, Button, Avatar, Table, Select } from 'antd';
import { PlusOutlined, EditOutlined, BellOutlined, PlayCircleOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { cohorts as mockCohorts } from '@/mock';
import { StatusPill, Surface, ViewToggle } from '@/components/ui';
import { EmptyState, CardListSkeleton, TableSkeleton } from '@/components/EmptyState';
import { useViewMode } from '@/hooks/useViewMode';
import { useApiQuery } from '@/hooks/useApi';
import { cohortApi } from '@/api/cohort';
import { useAuthStore } from '@/stores/auth';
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
          <Avatar size={20} style={{ background: '#2563eb', fontSize: 10 }}>{(c.ownerName ?? '?').charAt(0)}</Avatar>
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
      <Table loading={false} dataSource={data} rowKey="id" size="middle" pagination={{ pageSize: 20 }}
        scroll={{ x: 'max-content' }}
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
          { title: '操作', width: 60, align: 'right' as const, render: (_, c: Cohort) => (
            <a onClick={(e) => { e.stopPropagation(); navigate(`/cohorts/${c.id}`); }} style={{ color: '#2563eb' }}>查看</a>
          )},
        ]}
      />
    </Surface>
  );
}

export default function CohortList() {
  const navigate = useNavigate();
  const [view, setView] = useViewMode('cohorts', 'cards');
  const [scope, setScope] = useState<string[]>(['mine']);
  const [type, setType] = useState<string[]>([]);

  const { data, isLoading } = useApiQuery(['cohort', 'list'], () => cohortApi.list());
  const cohorts: Cohort[] = data ?? [];
  const hasActiveFilter = (scope && scope.length > 0) || type.length > 0;
  const clearFilters = () => { setScope([]); setType([]); };

  // 取当前登录用户作为"我创建的"过滤基准；硬编码 '张药师' 会让真实账号(陈延荣等)永远 0
  const me = useAuthStore((s) => s.user);
  const isMine = (c: Cohort) =>
    (!!me?.id && String((c as any).ownerUserId ?? (c as any).ownerId ?? '') === String(me.id))
    || (!!me?.displayName && c.ownerName === me.displayName)
    || (!!me?.username    && c.ownerName === me.username);

  const mineCount = cohorts.filter(isMine).length;
  const subCount  = cohorts.filter((c) => c.isSubscribed).length;
  const deptCount = cohorts.filter((c) => c.visibility !== 'private').length;

  const filtered = cohorts.filter((c) => {
    if (scope.length > 0) {
      const ok = scope.some((s) => {
        if (s === 'mine') return isMine(c);
        if (s === 'sub')  return c.isSubscribed;
        if (s === 'dept') return c.visibility !== 'private';
        if (s === 'all')  return true;
        return false;
      });
      if (!ok) return false;
    }
    if (type.length > 0 && !type.includes(c.type)) return false;
    return true;
  });

  return (
    <div>
      {/* Toolbar - 一行：筛选 + 视图 + 操作按钮 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 12, flexWrap: 'wrap' }}>
        <Space size={6} wrap>
          <Select
            mode="multiple" allowClear placeholder="范围" value={scope} onChange={setScope}
            style={{ minWidth: 200 }} maxTagCount="responsive"
            options={[
              { value: 'mine', label: `我创建的 (${mineCount})` },
              { value: 'sub',  label: `我订阅的 (${subCount})` },
              { value: 'dept', label: `科室共享 (${deptCount})` },
              { value: 'all',  label: `全部 (${cohorts.length})` },
            ]}
          />
          <Select
            mode="multiple" allowClear placeholder="类型" value={type} onChange={setType}
            style={{ minWidth: 160 }} maxTagCount="responsive"
            options={[
              { value: 'dynamic', label: `动态 (${cohorts.filter((c) => c.type === 'dynamic').length})` },
              { value: 'static',  label: `静态 (${cohorts.filter((c) => c.type === 'static').length})` },
            ]}
          />
        </Space>
        <Space size={8}>
          <ViewToggle value={view} onChange={setView} />
          <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/cohorts/new')}>创建群组</Button>
        </Space>
      </div>

      {/* 表格左上角统计行 */}
      <div style={{ marginBottom: 10, fontSize: 12, color: '#71717a' }}>
        共 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{cohorts.length}</strong> 个
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        我创建 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{mineCount}</strong>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        我订阅 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{subCount}</strong>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        科室共享 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{deptCount}</strong>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        显示 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{filtered.length}</strong> 个
      </div>

      {view === 'cards' && <div>{filtered.map((c) => <CohortCard key={c.id} c={c} />)}</div>}
      {view === 'list' && <CohortTable data={filtered} />}
    </div>
  );
}
