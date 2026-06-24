// 科室管理 (/admin/depts) —— 落地"医院信息"页；进入后是科室列表，编辑走 Drawer
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Button, Input, Drawer, Select, Space, Avatar, Table, Popconfirm, message,
} from 'antd';
import {
  PlusOutlined, EditOutlined, SearchOutlined, ApartmentOutlined,
  DeleteOutlined,
} from '@ant-design/icons';
import { Surface, StatusPill } from '@/components/ui';
import { HisBox, HisGrid } from '@/components/clinical/his';
import { useApiQuery } from '@/hooks/useApi';
import { useQueryClient } from '@tanstack/react-query';
import { deptApi, userApi } from '@/api/iam';
import type { DepartmentItem, DeptKind, UserItem } from '@/types';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const kindLabel: Record<DeptKind, string> = {
  hospital: '医院', admin: '行政', clinical: '临床', medical_tech: '医技', ward: '病区', unit: '小组',
};
const kindTone: Record<DeptKind, 'success' | 'info' | 'warning' | 'neutral' | 'accent'> = {
  hospital: 'info', admin: 'accent', clinical: 'success', medical_tech: 'warning', ward: 'success', unit: 'neutral',
};

const fmtDate = (s?: string) => s ? new Date(s).toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' }) : '—';

interface TreeNode {
  key: string;
  title: React.ReactNode;
  dept: DepartmentItem;
  staffCount: number;
  children?: TreeNode[];
}

function buildTree(depts: DepartmentItem[], filter: string): TreeNode[] {
  const f = filter.trim().toLowerCase();
  const map = new Map<number, TreeNode>();
  for (const d of depts) {
    map.set(d.id, {
      key: String(d.id),
      title: '',
      dept: d,
      staffCount: d.staffCount ?? 0,
      children: [],
    });
  }
  const roots: TreeNode[] = [];
  for (const d of depts) {
    const node = map.get(d.id)!;
    if (d.parentId == null) roots.push(node);
    else map.get(d.parentId)?.children!.push(node);
  }
  // 清理空 children
  const clean = (n: TreeNode) => {
    if (n.children && n.children.length === 0) delete n.children;
    else n.children?.forEach(clean);
  };
  roots.forEach(clean);

  // 过滤
  if (f) {
    const matches = (n: TreeNode): boolean => {
      const self = n.dept.name.toLowerCase().includes(f) || n.dept.code.toLowerCase().includes(f);
      if (n.children) {
        n.children = n.children.filter(matches);
      }
      return self || !!(n.children && n.children.length > 0);
    };
    return roots.filter(matches);
  }
  return roots;
}

const NODE_BG = '#ffffff';

function NodeTitle({ d, selected, count }: { d: DepartmentItem; selected: boolean; count: number }) {
  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      minWidth: 240, padding: '3px 6px',
      background: selected ? '#eff6ff' : NODE_BG,
      borderRadius: 4,
    }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
        <span style={{
          width: 4, height: 16, borderRadius: 1,
          background: selected ? '#2563eb' : '#e4e4e7', flexShrink: 0,
        }} />
        <span style={{
          fontSize: 13, color: selected ? '#1e40af' : '#09090b',
          fontWeight: selected ? 600 : 400,
          whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
        }}>{d.name}</span>
        <code style={{ fontFamily: MONO, fontSize: 10, color: '#a1a1aa' }}>{d.code}</code>
      </span>
      <Space size={6}>
        {count > 0 && (
          <span style={{ fontFamily: MONO, fontSize: 11, color: '#71717a' }}>{count} 人</span>
        )}
        {d.kind && <StatusPill tone={kindTone[d.kind] ?? 'neutral'}>{kindLabel[d.kind] ?? d.kind}</StatusPill>}
      </Space>
    </div>
  );
}

type View = 'hospital' | 'tree';

export default function Departments() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  // 二级视图：先看医院信息，进入后看科室树
  const [view, setView] = useState<View>('hospital');
  const [selectedId, setSelectedId] = useState<number>(10); // 进入树后默认选药学部
  const [q, setQ] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [showEdit, setShowEdit] = useState(false);

  const { data: deptTree } = useApiQuery(['iam', 'depts'], () => deptApi.tree());
  const { data: userPage } = useApiQuery(['iam', 'users'], () => userApi.list({ page: 1, size: 500 }));
  // 后端返回的是嵌套树，前端 buildTree / DeptDetail 等都按扁平列表用，先 flatten
  const adminDepartments: DepartmentItem[] = useMemo(() => {
    const flat: DepartmentItem[] = [];
    const walk = (nodes: any[] | undefined) => {
      if (!nodes) return;
      for (const n of nodes) {
        const { children, ...rest } = n;
        flat.push(rest);
        walk(children);
      }
    };
    walk(deptTree as any);
    return flat;
  }, [deptTree]);
  const adminUsers: UserItem[] = userPage?.items ?? [];

  // 医院级（kind=hospital 或 顶层 root）；剩下的是真正的科室
  const hospital = useMemo(
    () => adminDepartments.find((d) => d.kind === 'hospital' || d.parentId == null),
    [adminDepartments],
  );
  // 科室树视图里排除医院本身
  const deptsForTree = useMemo(
    () => adminDepartments.filter((d) => d.id !== hospital?.id),
    [adminDepartments, hospital],
  );
  const tree = useMemo(() => buildTree(deptsForTree, q), [q, deptsForTree]);
  const selected = useMemo(
    () => adminDepartments.find((d) => d.id === selectedId) ?? deptsForTree[0],
    [selectedId, adminDepartments, deptsForTree],
  );

  // 树节点配置
  const titleRender = (n: any) => (
    <NodeTitle d={n.dept} selected={n.dept.id === selectedId} count={n.staffCount} />
  );

  return (
    <div>
      <div style={{
        display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between',
        marginBottom: 16, gap: 12, flexWrap: 'wrap',
      }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            {view === 'tree' && (
              <a href="#" onClick={(e) => { e.preventDefault(); setView('hospital'); }}
                style={{ fontSize: 12, color: '#2563eb', textDecoration: 'none' }}>
                ← 医院信息
              </a>
            )}
          </div>
          <h1 style={{ margin: 0, fontSize: 20, fontWeight: 600, color: '#09090b' }}>
            {view === 'hospital' ? '医院信息' : '科室结构'}
          </h1>
          <div style={{ fontSize: 12, color: '#71717a', marginTop: 4 }}>
            {view === 'hospital'
              ? '一家医院一套部署。看医院的基本资料和整体规模；点"管理科室结构"进入科室树。'
              : '维护科室层级。人员归属、权限边界、统计口径都基于这棵树；左侧选节点，右侧看详情。'}
          </div>
        </div>
        <Space size={8}>
          {view === 'tree' && !selected && (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setShowCreate(true)}>
              新建科室
            </Button>
          )}
        </Space>
      </div>

      {view === 'hospital' ? (
        <HospitalLanding
          hospital={hospital}
          deptCount={deptsForTree.length}
          userCount={adminUsers.length}
          onEnterTree={() => setView('tree')}
          onEditHospital={() => { setSelectedId(hospital!.id); setShowEdit(true); }}
        />
      ) : (
        <DeptList
          depts={deptsForTree}
          users={adminUsers}
          q={q}
          onQ={setQ}
          onCreate={(parentId) => { setSelectedId(parentId ?? hospital?.id ?? 1); setShowCreate(true); }}
          onEdit={(id) => { setSelectedId(id); setShowEdit(true); }}
          onDelete={async (id) => {
            try {
              await deptApi.remove(id);
              message.success('已删除');
              qc.invalidateQueries({ queryKey: ['iam', 'depts'] });
            } catch (e: any) { message.error(e?.message ?? '删除失败'); }
          }}
          onView={(uid) => navigate(`/admin/users/${uid}`)}
        />
      )}

      <DeptModal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        parentDept={selected}
        depts={adminDepartments}
        onOk={() => {
          setShowCreate(false);
          qc.invalidateQueries({ queryKey: ['iam', 'depts'] });
        }}
      />
      <DeptModal
        open={showEdit}
        onClose={() => setShowEdit(false)}
        dept={selected}
        depts={adminDepartments}
        onOk={() => {
          setShowEdit(false);
          qc.invalidateQueries({ queryKey: ['iam', 'depts'] });
        }}
      />
    </div>
  );
}

/* ─── 选中科室 · 右侧详情 ──────────────────────── */
/* ─── 科室列表（进入科室结构后的主视图） ──────── */
function DeptList({ depts, users, q, onQ, onCreate, onEdit, onDelete, onView }: {
  depts: DepartmentItem[];
  users: UserItem[];
  q: string;
  onQ: (v: string) => void;
  onCreate: (parentId?: number) => void;
  onEdit: (id: number) => void;
  onDelete: (id: number) => void;
  onView: (uid: number) => void;
}) {
  const filter = q.trim().toLowerCase();
  const rows = useMemo(() => {
    return depts
      .filter((d) => !filter || d.name.toLowerCase().includes(filter) || d.code.toLowerCase().includes(filter))
      .sort((a, b) => a.path.localeCompare(b.path));
  }, [depts, filter]);

  const countMembers = (dId: number) =>
    users.filter((u) => u.primaryDeptId === dId || (u.extraDeptIds ?? []).includes(dId)).length;

  return (
    <Surface padding={0}>
      <div style={{ padding: '12px 16px', borderBottom: '1px solid rgba(9,9,11,0.06)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ fontSize: 13, color: '#52525b' }}>
          共 <b>{depts.length}</b> 个科室
        </div>
        <Space>
          <Input
            size="middle"
            allowClear
            prefix={<SearchOutlined style={{ color: '#a1a1aa' }} />}
            placeholder="按名称或编码搜索"
            value={q}
            onChange={(e) => onQ(e.target.value)}
            style={{ width: 240 }}
          />
          <Button type="primary" icon={<PlusOutlined />} onClick={() => onCreate()}>
            新建科室
          </Button>
        </Space>
      </div>

      <Table
        size="middle"
        rowKey="id"
        dataSource={rows}
        pagination={false}
        scroll={{ x: 'max-content' }}
        columns={[
          {
            title: '科室名称',
            dataIndex: 'name',
            render: (_: any, d: DepartmentItem) => (
              <div style={{ display: 'flex', flexDirection: 'column', minWidth: 180 }}>
                <span style={{ color: '#09090b', fontWeight: 500 }}>{d.name}</span>
                <code style={{ fontFamily: MONO, fontSize: 11, color: '#a1a1aa', marginTop: 2 }}>{d.code}</code>
              </div>
            ),
          },
          {
            title: '类型',
            dataIndex: 'kind',
            width: 100,
            render: (k: DeptKind | undefined) => k
              ? <StatusPill tone={kindTone[k] ?? 'neutral'}>{kindLabel[k] ?? k}</StatusPill>
              : '—',
          },
          {
            title: '层级',
            dataIndex: 'level',
            width: 70,
            render: (lv: number) => <StatusPill tone="accent">L{lv}</StatusPill>,
          },
          {
            title: '床位',
            dataIndex: 'bedCount',
            width: 80,
            align: 'right' as const,
            render: (v: number | undefined) => v != null ? <span style={{ fontFamily: MONO }}>{v}</span> : '—',
          },
          {
            title: '在岗',
            width: 80,
            align: 'right' as const,
            render: (_: any, d: DepartmentItem) => {
              const n = countMembers(d.id);
              return n > 0
                ? <a style={{ fontFamily: MONO, color: '#2563eb' }} onClick={() => {
                    const u = users.find((u) => u.primaryDeptId === d.id);
                    if (u) onView(u.id);
                  }}>{n}</a>
                : <span style={{ color: '#a1a1aa', fontFamily: MONO }}>0</span>;
            },
          },
          {
            title: '科主任',
            dataIndex: 'managerName',
            width: 110,
            render: (v: string | undefined) => v || '—',
          },
          {
            title: '状态',
            dataIndex: 'status',
            width: 90,
            render: (s: string) => s === 'active'
              ? <StatusPill tone="success" dot>运行中</StatusPill>
              : <StatusPill tone="neutral">已关闭</StatusPill>,
          },
          {
            title: '操作',
            width: 180,
            render: (_: any, d: DepartmentItem) => (
              <Space size={4}>
                <Button size="small" icon={<EditOutlined />} onClick={() => onEdit(d.id)}>编辑</Button>
                <Button size="small" icon={<PlusOutlined />} onClick={() => onCreate(d.id)}>+子</Button>
                <Popconfirm title={`删除 ${d.name}？`} onConfirm={() => onDelete(d.id)} okText="确认" cancelText="取消">
                  <Button size="small" danger icon={<DeleteOutlined />} />
                </Popconfirm>
              </Space>
            ),
          },
        ]}
      />
    </Surface>
  );
}

/* ─── 医院信息（落地页） ──────────────────────── */
function HospitalLanding({ hospital, deptCount, userCount, onEnterTree, onEditHospital }: {
  hospital?: DepartmentItem;
  deptCount: number;
  userCount: number;
  onEnterTree: () => void;
  onEditHospital: () => void;
}) {
  if (!hospital) {
    return (
      <Surface padding={40} style={{ textAlign: 'center' }}>
        <div style={{ color: '#a1a1aa', fontSize: 13 }}>未发现医院根节点</div>
      </Surface>
    );
  }
  return (
    <Surface padding={0}>
      <div style={{ padding: '20px 24px', borderBottom: '1px solid rgba(9,9,11,0.06)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <ApartmentOutlined style={{ color: '#2563eb', fontSize: 22 }} />
              <h2 style={{ margin: 0, fontSize: 22, fontWeight: 600, color: '#09090b' }}>{hospital.name}</h2>
              <code style={{ fontFamily: MONO, fontSize: 12, color: '#52525b' }}>{hospital.code}</code>
              <StatusPill tone="info">医院</StatusPill>
              <StatusPill tone={hospital.status === 'active' ? 'success' : 'neutral'} dot>
                {hospital.status === 'active' ? '运行中' : '已关闭'}
              </StatusPill>
            </div>
            <div style={{ marginTop: 6, fontSize: 12, color: '#71717a' }}>本系统按一家医院一套部署，下述科室、人员、权限均隶属于此医院。</div>
          </div>
          <Space>
            <Button icon={<EditOutlined />} onClick={onEditHospital}>编辑医院</Button>
            <Button type="primary" icon={<ApartmentOutlined />} onClick={onEnterTree}>
              管理科室结构 →
            </Button>
          </Space>
        </div>
      </div>

      {/* KPI 行 */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 0, borderBottom: '1px solid rgba(9,9,11,0.06)' }}>
        <KpiCell label="一级科室" value={deptCount} />
        <KpiCell label="在岗人员" value={userCount} />
        <KpiCell label="编制床位" value={hospital.bedCount ?? '—'} />
        <KpiCell label="HIS 源码" value={hospital.hisCode || 'ROOT'} mono />
      </div>

      {/* 基本信息 */}
      <div style={{ padding: 16 }}>
        <HisBox title="基本资料" source="EMR">
          <HisGrid cols={2} items={[
            { k: '医院名称', v: hospital.name, bold: true },
            { k: '内部编码', v: hospital.code },
            { k: 'HIS 源码', v: hospital.hisCode || 'ROOT' },
            { k: '院领导', v: hospital.managerName ?? '—' },
            { k: '分管药师', v: hospital.pharmacistInChargeName ?? '—' },
            { k: '联系电话', v: hospital.phone || '未配置' },
            { k: '地址', v: hospital.location || '未填写' },
            { k: '层级', v: `L${hospital.level} · 医院` },
          ]} />
        </HisBox>
      </div>
    </Surface>
  );
}

function KpiCell({ label, value, mono }: { label: string; value: string | number; mono?: boolean }) {
  return (
    <div style={{ padding: '14px 18px', borderRight: '1px solid rgba(9,9,11,0.04)' }}>
      <div style={{ fontSize: 11, fontWeight: 600, color: '#71717a', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 4 }}>{label}</div>
      <div style={{ fontFamily: mono ? MONO : undefined, fontSize: 20, fontWeight: 600, color: '#09090b', lineHeight: 1.2 }}>{value}</div>
    </div>
  );
}

function DeptDetail({ dept, onEdit, onAddChild, onSelectDept, onNavigateUser, depts: adminDepartments, users: adminUsers }: {
  dept: DepartmentItem;
  onEdit: () => void;
  onAddChild: () => void;
  onSelectDept: (id: number) => void;
  onNavigateUser: (uid: number) => void;
  depts: DepartmentItem[];
  users: UserItem[];
}) {
  const breadcrumb = dept.path.split('/').filter(Boolean).map(Number);
  // 面包屑：祖先链（不含当前节点本身）
  const ancestors = breadcrumb.slice(0, -1)
    .map((pid) => adminDepartments.find((d) => d.id === pid))
    .filter(Boolean) as DepartmentItem[];
  // 上级：直接父
  const parents = breadcrumb
    .map((pid) => adminDepartments.find((d) => d.id === pid))
    .filter(Boolean) as DepartmentItem[];
  const children = adminDepartments.filter((d) => d.parentId === dept.id);

  const members = adminUsers.filter((u) =>
    u.primaryDeptId === dept.id || (u.extraDeptIds ?? []).includes(dept.id));

  const pharmacists = members.filter((u) => u.title?.includes('药师'));
  const others = members.filter((u) => !u.title?.includes('药师'));

  return (
    <div>
      <Surface padding={0}>
        {/* 标题区 */}
        <div style={{ padding: '14px 18px', borderBottom: '1px solid rgba(9,9,11,0.06)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
            <div style={{ minWidth: 0 }}>
              {ancestors.length > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 4, fontSize: 11, color: '#71717a', flexWrap: 'wrap' }}>
                  {ancestors.map((p, i) => (
                    <span key={p.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <a
                        style={{ color: '#2563eb', textDecoration: 'none' }}
                        onClick={(e) => { e.preventDefault(); onSelectDept(p.id); }}
                        href="#"
                      >{p.name}</a>
                      {i < ancestors.length - 1 && <span style={{ color: '#d4d4d8' }}>/</span>}
                    </span>
                  ))}
                  <span style={{ color: '#d4d4d8' }}>/</span>
                </div>
              )}
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <ApartmentOutlined style={{ color: '#2563eb', fontSize: 18 }} />
                <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600, color: '#09090b' }}>{dept.name}</h2>
                <code style={{ fontFamily: MONO, fontSize: 12, color: '#52525b' }}>{dept.code}</code>
                {dept.kind && <StatusPill tone={kindTone[dept.kind] ?? 'neutral'}>{kindLabel[dept.kind] ?? dept.kind}</StatusPill>}
                <StatusPill tone={dept.status === 'active' ? 'success' : 'neutral'} dot>
                  {dept.status === 'active' ? '运行中' : '已关闭'}
                </StatusPill>
                <StatusPill tone="accent">L{dept.level}</StatusPill>
              </div>
            </div>
            <Space>
              <Button size="small" icon={<EditOutlined />} onClick={onEdit}>编辑</Button>
              <Button size="small" type="primary" icon={<PlusOutlined />}
                onClick={onAddChild}>+ 子科室</Button>
            </Space>
          </div>
        </div>

        <div style={{ padding: 14 }}>
          {/* 基本信息 */}
          <HisBox title="基本信息" source="EMR">
            <HisGrid cols={2} items={[
              { k: '科室名称', v: dept.name, bold: true },
              { k: '内部编码', v: dept.code },
              { k: 'HIS 源码', v: dept.hisCode ?? '—' },
              { k: '路径', v: dept.path },
              { k: '上级', v: parents.length > 1 ? parents[parents.length - 2].name : '—' },
              { k: '层级', v: `L${dept.level}${dept.kind ? ' · ' + (kindLabel[dept.kind] ?? dept.kind) : ''}` },
              { k: '科主任', v: dept.managerName ?? '—' },
              { k: '分管药师', v: dept.pharmacistInChargeName ?? '—' },
              { k: '电话', v: dept.phone ?? '—' },
              { k: '位置', v: dept.location ?? '—' },
              { k: '编制床位', v: dept.bedCount != null ? `${dept.bedCount} 张` : '—' },
              { k: '在岗', v: `${members.length} 人${pharmacists.length > 0 ? `（药师 ${pharmacists.length}）` : ''}` },
              { k: '创建时间', v: fmtDate(dept.createdAt) },
              { k: '最近更新', v: fmtDate(dept.lastModifiedAt) },
            ]} />
          </HisBox>

          {/* 7d 业务量统计 */}
          {dept.weeklyStats && dept.weeklyStats.length > 0 && (
            <HisBox title="近 7 天业务量" source="AI">
              <div style={{ padding: '8px 14px 14px' }}>
                <BusinessChart stats={dept.weeklyStats} />
              </div>
            </HisBox>
          )}

          {/* 人员列表 */}
          <HisBox title={`人员 · ${members.length} 人`}>
            <div style={{ padding: '6px 14px 14px' }}>
              {pharmacists.length > 0 && (
                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: '#71717a', letterSpacing: '0.04em', marginBottom: 6 }}>
                    药师 · {pharmacists.length}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 6 }}>
                    {pharmacists.map((u) => (
                      <MemberRow key={u.id} u={u} dept={dept} onClick={() => onNavigateUser(u.id)} />
                    ))}
                  </div>
                </div>
              )}
              {others.length > 0 && (
                <div>
                  <div style={{ fontSize: 11, fontWeight: 600, color: '#71717a', letterSpacing: '0.04em', marginBottom: 6 }}>
                    其他角色 · {others.length}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 6 }}>
                    {others.map((u) => (
                      <MemberRow key={u.id} u={u} dept={dept} onClick={() => onNavigateUser(u.id)} />
                    ))}
                  </div>
                </div>
              )}
              {members.length === 0 && (
                <div style={{ padding: 14, color: '#a1a1aa', textAlign: 'center' }}>本科室暂无人员</div>
              )}
            </div>
          </HisBox>

          {/* 关联智能体 */}
          {(dept.agentIds?.length ?? 0) > 0 && (
            <HisBox title={`关联智能体 · ${dept.agentIds!.length}`} source="AI">
              <div style={{ padding: '6px 14px 14px', display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {dept.agentNames!.map((name, i) => (
                  <div key={i} style={{
                    padding: '8px 12px', borderRadius: 6,
                    background: '#fef3c7', border: '1px solid rgba(217,119,6,0.18)',
                    display: 'flex', alignItems: 'center', gap: 8,
                  }}>
                    <span style={{ fontSize: 12, color: '#92400e', fontWeight: 500 }}>{name}</span>
                    <code style={{ fontFamily: MONO, fontSize: 10, color: '#d97706' }}>#{dept.agentIds![i]}</code>
                  </div>
                ))}
              </div>
            </HisBox>
          )}

          {/* 子科室 */}
          {children.length > 0 && (
            <HisBox title={`下属科室 · ${children.length}`}>
              <div style={{ padding: '6px 14px 14px' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                  <thead>
                    <tr style={{ background: '#fafaf9' }}>
                      <th style={{ textAlign: 'left', padding: '6px 8px', fontWeight: 500, color: '#71717a', fontSize: 11 }}>科室</th>
                      <th style={{ textAlign: 'left', padding: '6px 8px', fontWeight: 500, color: '#71717a', fontSize: 11, width: 110 }}>Code</th>
                      <th style={{ textAlign: 'center', padding: '6px 8px', fontWeight: 500, color: '#71717a', fontSize: 11, width: 80 }}>类型</th>
                      <th style={{ textAlign: 'right', padding: '6px 8px', fontWeight: 500, color: '#71717a', fontSize: 11, width: 80 }}>床位</th>
                      <th style={{ textAlign: 'right', padding: '6px 8px', fontWeight: 500, color: '#71717a', fontSize: 11, width: 80 }}>人员</th>
                      <th style={{ textAlign: 'left', padding: '6px 8px', fontWeight: 500, color: '#71717a', fontSize: 11, width: 110 }}>主任</th>
                    </tr>
                  </thead>
                  <tbody>
                    {children.map((c) => (
                      <tr key={c.id}
                        onClick={() => onSelectDept(c.id)}
                        style={{ cursor: 'pointer', borderTop: '1px solid rgba(9,9,11,0.04)' }}>
                        <td style={{ padding: '8px', color: '#09090b' }}>{c.name}</td>
                        <td style={{ padding: '8px', fontFamily: MONO, fontSize: 11, color: '#71717a' }}>{c.code}</td>
                        <td style={{ padding: '8px', textAlign: 'center' }}>
                          {c.kind && <StatusPill tone={kindTone[c.kind] ?? 'neutral'}>{kindLabel[c.kind] ?? c.kind}</StatusPill>}
                        </td>
                        <td style={{ padding: '8px', textAlign: 'right', fontFamily: MONO, color: '#52525b' }}>{c.bedCount ?? '—'}</td>
                        <td style={{ padding: '8px', textAlign: 'right', fontFamily: MONO, color: '#52525b' }}>
                          {adminUsers.filter((u) => u.primaryDeptId === c.id || (u.extraDeptIds ?? []).includes(c.id)).length || '—'}
                        </td>
                        <td style={{ padding: '8px', color: '#52525b' }}>{c.managerName ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </HisBox>
          )}
        </div>
      </Surface>
    </div>
  );
}

function MemberRow({ u, dept, onClick }: {
  u: UserItem;
  dept: DepartmentItem;
  onClick: () => void;
}) {
  const isPrimary = u.primaryDeptId === dept.id;
  return (
    <div
      onClick={onClick}
      style={{
        display: 'flex', alignItems: 'center', gap: 10,
        padding: '8px 10px', borderRadius: 4,
        background: '#fafaf9', cursor: 'pointer',
        transition: 'background 100ms',
      }}
      onMouseEnter={(e) => e.currentTarget.style.background = '#f4f4f5'}
      onMouseLeave={(e) => e.currentTarget.style.background = '#fafaf9'}
    >
      <Avatar size={24} style={{ background: '#2563eb', fontWeight: 600, fontSize: 11, flexShrink: 0 }}>
        {(u.displayName ?? '?').charAt(0)}
      </Avatar>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <span style={{ fontSize: 12, color: '#09090b', fontWeight: 500 }}>{u.displayName}</span>
          {!isPrimary && <span style={{ fontSize: 10, color: '#71717a' }}>(兼)</span>}
        </div>
        <div style={{ fontFamily: MONO, fontSize: 10, color: '#a1a1aa' }}>{u.staffNo} · {u.title}</div>
      </div>
      <StatusPill tone={u.status === 'active' ? 'success' : u.status === 'locked' ? 'danger' : 'neutral'} dot>
        {u.status === 'active' ? '在用' : u.status === 'locked' ? '锁定' : u.status === 'pending' ? '待激活' : '停用'}
      </StatusPill>
    </div>
  );
}

/* ─── 业务量 SVG 折线图 ─────────────────────── */
function BusinessChart({ stats }: { stats: import('@/types').DeptBusinessStat[] }) {
  const W = 720, H = 160, PAD_L = 36, PAD_R = 12, PAD_T = 16, PAD_B = 28;
  const series = [
    { key: 'prescriptions' as const, label: '处方', color: '#2563eb' },
    { key: 'orders' as const, label: '医嘱', color: '#16a34a' },
    { key: 'rounds' as const, label: '查房', color: '#7c3aed' },
    { key: 'consults' as const, label: '会诊', color: '#d97706' },
  ];
  const visibleSeries = series.filter((s) => stats.some((d) => d[s.key] > 0));
  const maxV = Math.max(1, ...stats.flatMap((d) => visibleSeries.map((s) => d[s.key])));
  const innerW = W - PAD_L - PAD_R;
  const innerH = H - PAD_T - PAD_B;
  const stepX = stats.length > 1 ? innerW / (stats.length - 1) : 0;

  const y = (v: number) => PAD_T + innerH - (v / maxV) * innerH;
  const x = (i: number) => PAD_L + i * stepX;

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: 'block', maxWidth: '100%' }}>
        {/* 网格 */}
        {[0, 0.5, 1].map((p, i) => (
          <line key={i} x1={PAD_L} y1={PAD_T + innerH * (1 - p)} x2={W - PAD_R} y2={PAD_T + innerH * (1 - p)}
            stroke="#e4e4e7" strokeDasharray={i === 0 ? '' : '2 3'} />
        ))}
        {/* Y label */}
        {[0, 0.5, 1].map((p, i) => (
          <text key={i} x={PAD_L - 6} y={PAD_T + innerH * (1 - p) + 3}
            fontSize={9} fill="#a1a1aa" textAnchor="end" fontFamily={MONO}>
            {Math.round(maxV * p)}
          </text>
        ))}
        {/* X label */}
        {stats.map((d, i) => (
          <text key={i} x={x(i)} y={H - PAD_B + 14}
            fontSize={9} fill="#71717a" textAnchor="middle" fontFamily={MONO}>
            {d.date.slice(5)}
          </text>
        ))}
        {/* Series lines */}
        {visibleSeries.map((s) => {
          const path = stats.map((d, i) => `${i === 0 ? 'M' : 'L'} ${x(i)} ${y(d[s.key])}`).join(' ');
          return (
            <g key={s.key}>
              <path d={path} stroke={s.color} strokeWidth={1.5} fill="none" />
              {stats.map((d, i) => (
                <circle key={i} cx={x(i)} cy={y(d[s.key])} r={2.5} fill={s.color} />
              ))}
            </g>
          );
        })}
      </svg>

      <div style={{ display: 'flex', gap: 16, fontSize: 11, color: '#71717a', marginTop: 8, flexWrap: 'wrap' }}>
        {visibleSeries.map((s) => {
          const total = stats.reduce((acc, d) => acc + d[s.key], 0);
          return (
            <div key={s.key} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 10, height: 2, background: s.color, display: 'inline-block' }} />
              <span>{s.label}</span>
              <span style={{ fontFamily: MONO, color: '#09090b' }}>{total}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ─── 新建 / 编辑 Modal ─────────────────────── */
function DeptModal({ open, onClose, onOk, parentDept, dept, depts: adminDepartments = [] }: {
  open: boolean;
  onClose: () => void;
  onOk: () => void;
  parentDept?: DepartmentItem;
  dept?: DepartmentItem;
  depts?: DepartmentItem[];
}) {
  const isEdit = !!dept;
  const [name, setName] = useState(dept?.name ?? '');
  const [code, setCode] = useState(dept?.code ?? '');
  const [hisCode, setHisCode] = useState(dept?.hisCode ?? '');
  const [kind, setKind] = useState<DeptKind>(dept?.kind ?? 'clinical');
  const [parentId, setParentId] = useState<number>(dept?.parentId ?? parentDept?.id ?? 1);
  const [manager, setManager] = useState(dept?.managerName ?? '');
  const [pharm, setPharm] = useState(dept?.pharmacistInChargeName ?? '');
  const [bedCount, setBedCount] = useState<number | null>(dept?.bedCount ?? null);
  const [phone, setPhone] = useState(dept?.phone ?? '');
  const [location, setLocation] = useState(dept?.location ?? '');
  const [saving, setSaving] = useState(false);

  const handleOk = async () => {
    if (!name.trim() || !code.trim()) {
      message.warning('请填写名称和 Code');
      return;
    }
    const payload: Partial<DepartmentItem> = {
      name: name.trim(), code: code.trim(), hisCode, kind, parentId,
      managerName: manager, pharmacistInChargeName: pharm,
      bedCount: bedCount ?? undefined, phone, location,
    };
    setSaving(true);
    try {
      if (isEdit) {
        await deptApi.update(dept!.id, payload);
        message.success('科室已更新');
      } else {
        await deptApi.create(payload);
        message.success('科室已创建');
      }
      onOk();
    } catch (e: any) {
      message.error(e?.message || '保存失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={isEdit ? `编辑科室 · ${dept!.name}` : '新建科室'}
      width={560}
      destroyOnClose
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <Button onClick={onClose}>取消</Button>
          <Button type="primary" loading={saving} onClick={handleOk}>{isEdit ? '保存' : '创建'}</Button>
        </div>
      }
    >
      <div>
        <Row2>
          <Field label="科室名称" required>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="如：心血管内科" />
          </Field>
          <Field label="内部 Code" required>
            <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="如：CARDIO" style={{ fontFamily: MONO }} />
          </Field>
        </Row2>
        <Row2>
          <Field label="上级科室" required>
            <Select
              value={parentId}
              onChange={(v) => setParentId(v)}
              options={adminDepartments
                .filter((d) => d.id !== dept?.id)
                .map((d) => ({ value: d.id, label: '· '.repeat(d.level - 1) + d.name }))}
              style={{ width: '100%' }}
              showSearch
              optionFilterProp="label"
            />
          </Field>
          <Field label="类型">
            <Select
              value={kind}
              onChange={setKind}
              options={(['hospital', 'admin', 'clinical', 'medical_tech', 'ward', 'unit'] as DeptKind[])
                .map((k) => ({ value: k, label: kindLabel[k] }))}
              style={{ width: '100%' }}
            />
          </Field>
        </Row2>
        <Row2>
          <Field label="HIS 源码">
            <Input value={hisCode} onChange={(e) => setHisCode(e.target.value)} placeholder="HIS 字典对照码" style={{ fontFamily: MONO }} />
          </Field>
          <Field label="编制床位">
            <Input type="number" value={bedCount ?? ''} onChange={(e) => setBedCount(e.target.value ? Number(e.target.value) : null)} suffix="张" style={{ fontFamily: MONO }} />
          </Field>
        </Row2>
        <Row2>
          <Field label="科主任">
            <Input value={manager} onChange={(e) => setManager(e.target.value)} placeholder="如：陈泽明" />
          </Field>
          <Field label="分管药师">
            <Input value={pharm} onChange={(e) => setPharm(e.target.value)} placeholder="如：张静怡" />
          </Field>
        </Row2>
        <Row2>
          <Field label="电话">
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="010-65295000" style={{ fontFamily: MONO }} />
          </Field>
          <Field label="位置">
            <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="住院楼 6F" />
          </Field>
        </Row2>
      </div>
    </Drawer>
  );
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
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

function Row2({ children }: { children: React.ReactNode }) {
  return <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>{children}</div>;
}
