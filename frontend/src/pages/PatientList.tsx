import { Card, Table, Tag, Space, Button, Input, Select, Avatar, Typography } from 'antd';
import { SearchOutlined, UserOutlined, ExportOutlined, PlayCircleOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { patients } from '@/mock';
import { RiskTag } from '@/components/RiskTag';
import { PageContainer } from '@/components/PageContainer';
import type { Patient } from '@/types';

const { Text } = Typography;

export default function PatientList() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [dept, setDept] = useState('心血管内科');

  const filtered = patients.filter((p) =>
    (!search || p.name.includes(search) || p.mrn.includes(search) || p.bedNo.includes(search)) &&
    (!dept || dept === '全部' || p.deptName.includes(dept))
  );

  const stats = {
    total: filtered.length,
    high: filtered.filter((p) => p.riskLevel === 'high').length,
    medium: filtered.filter((p) => p.riskLevel === 'medium').length,
  };

  const columns = [
    {
      title: '床位', dataIndex: 'bedNo', width: 80,
      render: (v: string) => <Tag>{v}</Tag>,
    },
    {
      title: '患者', dataIndex: 'name', width: 180,
      render: (_: any, p: Patient) => (
        <Space>
          <Avatar icon={<UserOutlined />} size="small" style={{ background: p.gender === 'male' ? '#1677ff' : '#eb2f96' }} />
          <a onClick={() => navigate(`/patients/${p.id}`)}>{p.name}</a>
          {p.tags.includes('新入院') && <Tag color="processing">新</Tag>}
        </Space>
      ),
    },
    { title: '年龄', dataIndex: 'age', width: 60 },
    { title: '性别', dataIndex: 'gender', width: 60, render: (g: string) => g === 'male' ? '男' : '女' },
    {
      title: '入院日', dataIndex: 'admittedAt', width: 110,
      render: (v: string) => v.substring(5, 10),
    },
    { title: '住院天数', dataIndex: 'lengthOfStayDays', width: 80 },
    { title: '主要诊断', dataIndex: 'primaryDiagnosis', ellipsis: true },
    {
      title: '风险', dataIndex: 'riskLevel', width: 100,
      render: (level: any) => <RiskTag level={level} />,
    },
    {
      title: 'AI 提示', dataIndex: 'aiAlerts', width: 110,
      render: (n: number) => n > 0 ? <Tag color="orange">{n} 条预警</Tag> : <Text type="secondary">—</Text>,
    },
    {
      title: '操作', width: 100,
      render: (_: any, p: Patient) => (
        <a onClick={() => navigate(`/patients/${p.id}`)}>查看</a>
      ),
    },
  ];

  return (
    <PageContainer
      title="我的患者"
      extra={<Button type="primary" icon={<UserOutlined />}>关注患者</Button>}
    >
      <Card>
        <Space style={{ marginBottom: 16 }} size={12}>
          <Select
            value={dept} onChange={setDept} style={{ width: 160 }}
            options={[
              { value: '全部', label: '所有科室' },
              { value: '心血管内科', label: '心血管内科' },
              { value: '肾内科', label: '肾内科' },
              { value: 'ICU', label: 'ICU' },
            ]}
          />
          <Select defaultValue="all" style={{ width: 140 }} options={[
            { value: 'all', label: '所有病房' },
            { value: 'icu', label: 'ICU 病房' },
            { value: 'normal', label: '普通病房' },
          ]} />
          <Select defaultValue="7d" style={{ width: 140 }} options={[
            { value: '7d', label: '近 7 天入院' },
            { value: '30d', label: '近 30 天入院' },
            { value: 'all', label: '所有在院' },
          ]} />
          <Select defaultValue="all" style={{ width: 120 }} options={[
            { value: 'all', label: '所有风险' },
            { value: 'high', label: '高危' },
            { value: 'medium', label: '中危' },
          ]} />
          <Input
            placeholder="姓名 / 病案号 / 床号"
            prefix={<SearchOutlined />}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: 220 }}
            allowClear
          />
        </Space>

        <div style={{ marginBottom: 12, color: '#666' }}>
          共 <strong>{stats.total}</strong> 人 ·
          高危 <strong style={{ color: '#f5222d' }}>{stats.high}</strong> ·
          中危 <strong style={{ color: '#fa8c16' }}>{stats.medium}</strong>
        </div>

        <Table
          rowSelection={{ type: 'checkbox' }}
          dataSource={filtered}
          columns={columns as any}
          rowKey="id"
          size="middle"
          pagination={{ pageSize: 20, showSizeChanger: true }}
        />

        <div style={{ marginTop: 16, display: 'flex', gap: 8 }}>
          <Button icon={<PlayCircleOutlined />}>运行智能体</Button>
          <Button>加入群组</Button>
          <Button icon={<ExportOutlined />}>导出 Excel</Button>
        </div>
      </Card>
    </PageContainer>
  );
}
