// 科室管理 (/admin/depts) —— 左树 / 右详情，新建 + 编辑走 Modal
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Button, Input, Modal, Select, Space, Avatar, Tree, message,
} from 'antd';
import {
  PlusOutlined, EditOutlined, SearchOutlined, ApartmentOutlined,
  CaretRightOutlined, CaretDownOutlined,
} from '@ant-design/icons';
import { adminDepartments, adminUsers } from '@/mock';
import { Surface, StatusPill, Metric } from '@/components/ui';
import { HisBox, HisGrid } from '@/components/clinical/his';
import type { DepartmentItem, DeptKind } from '@/types';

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
        <StatusPill tone={kindTone[d.kind]}>{kindLabel[d.kind]}</StatusPill>
      </Space>
    </div>
  );
}

export default function Departments() {
  const navigate = useNavigate();
  const [selectedId, setSelectedId] = useState<number>(10); // 默认选中药剂科
  const [q, setQ] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [showEdit, setShowEdit] = useState(false);

  const tree = useMemo(() => buildTree(adminDepartments, q), [q]);
  const selected = useMemo(
    () => adminDepartments.find((d) => d.id === selectedId) ?? adminDepartments[0],
    [selectedId],
  );

  // 树节点配置
  const titleRender = (n: any) => (
    <NodeTitle d={n.dept} selected={n.dept.id === selectedId} count={n.staffCount} />
  );

  return (
    <div>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        marginBottom: 16, gap: 12, flexWrap: 'wrap',
      }}>
        <Space size={8} />
        <Space size={8}>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setShowCreate(true)}>
            新建科室
          </Button>
        </Space>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginBottom: 20 }}>
        <Surface><Metric label="科室节点" value={adminDepartments.length} sublabel="含医院 / 大科 / 病区 / 小组" /></Surface>
        <Surface><Metric label="临床科室" value={adminDepartments.filter((d) => d.kind === 'clinical' || d.kind === 'ward').length} accent="success" /></Surface>
        <Surface><Metric label="层级深度" value={Math.max(...adminDepartments.map((d) => d.level))} accent="info" /></Surface>
        <Surface><Metric label="HIS 字典对齐" value="100%" accent="success" sublabel="人工 + 自动" /></Surface>
      </div>

      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        {/* 左：科室树 */}
        <div style={{ flex: '1 1 320px', minWidth: 0 }}>
          <Surface padding={0}>
            <div style={{
              padding: '12px 14px', borderBottom: '1px solid rgba(9,9,11,0.06)',
              display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8,
            }}>
              <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#2563eb' }}>
                组织树
              </div>
              <Input size="small" allowClear
                prefix={<SearchOutlined style={{ color: '#a1a1aa' }} />}
                placeholder="搜索科室"
                value={q} onChange={(e) => setQ(e.target.value)}
                style={{ width: 180 }}
              />
            </div>
            <div style={{ padding: '12px 8px', maxHeight: 720, overflow: 'auto' }}>
              <Tree
                treeData={tree as any}
                titleRender={titleRender}
                defaultExpandAll
                showLine={{ showLeafIcon: false }}
                switcherIcon={({ expanded }: any) => expanded
                  ? <CaretDownOutlined style={{ color: '#71717a' }} />
                  : <CaretRightOutlined style={{ color: '#71717a' }} />}
                selectedKeys={[String(selectedId)]}
                onSelect={(keys, info: any) => {
                  if (keys.length > 0) setSelectedId(info.node.dept.id);
                }}
                blockNode
              />
            </div>
          </Surface>
        </div>

        {/* 右：选中科室详情 */}
        <div style={{ flex: '1 1 480px', minWidth: 0 }}>
          <DeptDetail
            dept={selected}
            onEdit={() => setShowEdit(true)}
            onSelectDept={(id) => setSelectedId(id)}
            onNavigateUser={(uid) => navigate(`/admin/users/${uid}`)}
          />
        </div>
      </div>

      <DeptModal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        parentDept={selected}
        onOk={() => {
          message.success('科室已创建');
          setShowCreate(false);
        }}
      />
      <DeptModal
        open={showEdit}
        onClose={() => setShowEdit(false)}
        dept={selected}
        onOk={() => {
          message.success('科室已更新');
          setShowEdit(false);
        }}
      />
    </div>
  );
}

/* ─── 选中科室 · 右侧详情 ──────────────────────── */
function DeptDetail({ dept, onEdit, onSelectDept, onNavigateUser }: {
  dept: DepartmentItem;
  onEdit: () => void;
  onSelectDept: (id: number) => void;
  onNavigateUser: (uid: number) => void;
}) {
  const breadcrumb = dept.path.split('/').filter(Boolean).map(Number);
  const parents = breadcrumb.map((pid) => adminDepartments.find((d) => d.id === pid)).filter(Boolean) as DepartmentItem[];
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
              <div style={{ fontFamily: MONO, fontSize: 11, color: '#a1a1aa', marginBottom: 4 }}>
                {parents.map((p) => p.name).join(' / ')}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <ApartmentOutlined style={{ color: '#2563eb', fontSize: 18 }} />
                <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600, color: '#09090b' }}>{dept.name}</h2>
                <code style={{ fontFamily: MONO, fontSize: 12, color: '#52525b' }}>{dept.code}</code>
                <StatusPill tone={kindTone[dept.kind]}>{kindLabel[dept.kind]}</StatusPill>
                <StatusPill tone={dept.status === 'active' ? 'success' : 'neutral'} dot>
                  {dept.status === 'active' ? '运行中' : '已关闭'}
                </StatusPill>
                <StatusPill tone="accent">L{dept.level}</StatusPill>
              </div>
            </div>
            <Space>
              <Button size="small" icon={<EditOutlined />} onClick={onEdit}>编辑</Button>
              <Button size="small" type="primary" icon={<PlusOutlined />}
                onClick={() => message.info(`在 ${dept.name} 下新建子科室`)}>+ 子科室</Button>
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
              { k: '层级', v: `L${dept.level} · ${kindLabel[dept.kind]}` },
              { k: '科主任', v: dept.managerName ?? '—' },
              { k: '分管药师', v: dept.pharmacistInChargeName ?? '—' },
              { k: '电话', v: dept.phone ?? '—' },
              { k: '位置', v: dept.location ?? '—' },
              { k: '编制床位', v: dept.bedCount != null ? `${dept.bedCount} 张` : '—' },
              { k: '在岗', v: `${dept.staffCount ?? 0} 人（药师 ${dept.pharmacistCount ?? 0} / 医师 ${dept.physicianCount ?? 0}）` },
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
                          <StatusPill tone={kindTone[c.kind]}>{kindLabel[c.kind]}</StatusPill>
                        </td>
                        <td style={{ padding: '8px', textAlign: 'right', fontFamily: MONO, color: '#52525b' }}>{c.bedCount ?? '—'}</td>
                        <td style={{ padding: '8px', textAlign: 'right', fontFamily: MONO, color: '#52525b' }}>{c.staffCount ?? '—'}</td>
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
  u: typeof adminUsers[number];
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
        {u.displayName.charAt(0)}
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
function DeptModal({ open, onClose, onOk, parentDept, dept }: {
  open: boolean;
  onClose: () => void;
  onOk: () => void;
  parentDept?: DepartmentItem;
  dept?: DepartmentItem;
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

  return (
    <Modal
      open={open}
      onCancel={onClose}
      onOk={() => {
        if (!name.trim() || !code.trim()) {
          message.warning('请填写名称和 Code');
          return;
        }
        onOk();
      }}
      title={isEdit ? `编辑科室 · ${dept!.name}` : '新建科室'}
      width={680}
      okText={isEdit ? '保存' : '创建'}
      cancelText="取消"
      destroyOnHidden
    >
      <div style={{ paddingTop: 8 }}>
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
    </Modal>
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
