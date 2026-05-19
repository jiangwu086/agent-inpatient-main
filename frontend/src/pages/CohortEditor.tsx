import { Form, Input, Radio, Select, Space, Button, Tag } from 'antd';
import { CloseOutlined, PlusOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { Surface, StatusPill, PageTitle, Section, Metric } from '@/components/ui';

export default function CohortEditor() {
  const navigate = useNavigate();

  return (
    <div>
      <PageTitle
        eyebrow="患者群组"
        title="创建群组"
        description="通过可视化条件构建器圈定患者群组，实时预览匹配数量"
        action={
          <Space>
            <Button onClick={() => navigate('/cohorts')}>取消</Button>
            <Button>保存草稿</Button>
            <Button type="primary">创建并执行</Button>
          </Space>
        }
      />

      <Form layout="vertical" initialValues={{
        name: 'eGFR<60 + 抗菌药物使用',
        type: 'dynamic',
        refresh: '30min',
      }}>
        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 16 }}>
          <div>
            <Surface style={{ marginBottom: 16 }}>
              <Section title="基本信息">
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                  <Form.Item label={<L>名称</L>} name="name" required>
                    <Input placeholder="如：心内 ICU 在院患者" />
                  </Form.Item>
                  <Form.Item label={<L>描述</L>} name="description">
                    <Input placeholder="可选" />
                  </Form.Item>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                  <Form.Item label={<L>类型</L>} name="type">
                    <Radio.Group>
                      <Radio value="dynamic">动态（条件匹配）</Radio>
                      <Radio value="static">静态（一次性快照）</Radio>
                    </Radio.Group>
                  </Form.Item>
                  <Form.Item label={<L>刷新频率</L>} name="refresh">
                    <Radio.Group>
                      <Radio value="30min">每 30 分钟</Radio>
                      <Radio value="daily">每天 7:00</Radio>
                      <Radio value="manual">仅手动</Radio>
                    </Radio.Group>
                  </Form.Item>
                </div>
              </Section>
            </Surface>

            <Surface>
              <Section
                title="筛选条件"
                action={
                  <Space>
                    <Button size="small" icon={<PlusOutlined />}>条件</Button>
                    <Button size="small" icon={<PlusOutlined />}>条件组</Button>
                  </Space>
                }
              >
                <div style={{ padding: 14, background: '#fafaf9', borderRadius: 6, border: '1px solid #f1f5f9' }}>
                  <Radio.Group defaultValue="and" style={{ marginBottom: 12 }}>
                    <Radio value="and">全部满足 (AND)</Radio>
                    <Radio value="or">任一满足 (OR)</Radio>
                  </Radio.Group>

                  <Space direction="vertical" style={{ width: '100%' }} size={8}>
                    <ConditionRow>
                      <StatusPill tone="info">入院状态</StatusPill>
                      <Select defaultValue="in_progress" style={{ width: 120 }}
                        options={[{ value: 'in_progress', label: '在院' }, { value: 'discharged', label: '已出院' }]} />
                    </ConditionRow>

                    <ConditionRow>
                      <StatusPill tone="info">科室</StatusPill>
                      <Select mode="multiple" defaultValue={['cardio', 'nephro']} style={{ width: 220 }}
                        options={[
                          { value: 'cardio', label: '心血管内科' },
                          { value: 'nephro', label: '肾内科' },
                          { value: 'icu', label: 'ICU' },
                        ]} />
                    </ConditionRow>

                    <ConditionRow>
                      <StatusPill tone="info">检验·eGFR</StatusPill>
                      <Select defaultValue="lt" style={{ width: 70 }}
                        options={[{ value: 'lt', label: '<' }, { value: 'gt', label: '>' }, { value: 'between', label: '在' }]} />
                      <Input defaultValue="60" style={{ width: 80, fontFamily: "'JetBrains Mono'" }} />
                      <span style={{ color: '#64748b' }}>最近</span>
                      <Select defaultValue="7d" style={{ width: 80 }}
                        options={[{ value: '7d', label: '7 天' }, { value: '30d', label: '30 天' }]} />
                      <span style={{ color: '#64748b' }}>内</span>
                    </ConditionRow>

                    <ConditionRow>
                      <StatusPill tone="info">当前用药</StatusPill>
                      <span style={{ fontSize: 12, color: '#64748b' }}>包含 ATC =</span>
                      <Select defaultValue="J01" style={{ width: 200 }}
                        options={[{ value: 'J01', label: 'J01 抗菌药' }, { value: 'B01', label: 'B01 抗血栓' }]} />
                    </ConditionRow>

                    <div style={{
                      background: '#fffbeb', border: '1px solid #fde68a', borderLeft: '3px solid #b45309',
                      borderRadius: 4, padding: 12,
                    }}>
                      <Radio.Group defaultValue="or" size="small" style={{ marginBottom: 8 }}>
                        <Radio value="and">全部满足</Radio>
                        <Radio value="or">任一满足 (OR)</Radio>
                      </Radio.Group>
                      <Space direction="vertical" size={8} style={{ width: '100%' }}>
                        <ConditionRow indented>
                          <StatusPill tone="warning">诊断 ICD-10</StatusPill>
                          <Select defaultValue="N18" style={{ width: 180 }}
                            options={[{ value: 'N18', label: 'N18 慢性肾病' }]} />
                        </ConditionRow>
                        <ConditionRow indented>
                          <StatusPill tone="warning">既往史</StatusPill>
                          <Input defaultValue='包含 "肾功能不全"' style={{ width: 220 }} />
                        </ConditionRow>
                      </Space>
                    </div>
                  </Space>
                </div>
              </Section>
            </Surface>
          </div>

          <Surface>
            <div style={{
              fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase',
              color: '#0f766e', marginBottom: 4,
            }}>实时预览</div>
            <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 14 }}>条件改变时自动更新</div>

            <Metric label="当前匹配" value={12} accent="info" sublabel="人" />

            <div style={{ height: 1, background: '#e2e8f0', margin: '20px 0' }} />

            <div style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 11, color: '#64748b', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 6 }}>
                床位分布
              </div>
              <Space size={6}>
                <StatusPill tone="accent">心内 5</StatusPill>
                <StatusPill tone="accent">肾内 7</StatusPill>
              </Space>
            </div>

            <div style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 11, color: '#64748b', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 6 }}>
                年龄分布
              </div>
              <Space size={6}>
                <StatusPill tone="neutral">60-70: 4</StatusPill>
                <StatusPill tone="neutral">70-80: 6</StatusPill>
                <StatusPill tone="neutral">{'>'}80: 2</StatusPill>
              </Space>
            </div>

            <Button block>查看完整名单</Button>
          </Surface>
        </div>
      </Form>
    </div>
  );
}

function L({ children }: { children: any }) {
  return <span style={{ fontSize: 12, fontWeight: 500, color: '#475569' }}>{children}</span>;
}

function ConditionRow({ children, indented = false }: { children: any; indented?: boolean }) {
  return (
    <div style={{
      background: indented ? 'transparent' : '#ffffff',
      padding: '8px 10px', borderRadius: 4,
      display: 'flex', alignItems: 'center', gap: 10,
      border: indented ? 'none' : '1px solid #e2e8f0',
    }}>
      {children}
      <Button type="text" size="small" icon={<CloseOutlined style={{ fontSize: 11 }} />} style={{ marginLeft: 'auto' }} />
    </div>
  );
}
