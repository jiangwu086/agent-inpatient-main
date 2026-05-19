import { Space, Button, Tooltip, Table } from 'antd';
import {
  PlusOutlined, SettingOutlined, FileSearchOutlined,
  PauseOutlined, ReloadOutlined, DatabaseOutlined, GlobalOutlined,
  ApiOutlined, FileOutlined, WarningOutlined,
} from '@ant-design/icons';
import { connectors } from '@/mock';
import { StatusPill, Surface, PageTitle, Metric, ViewToggle } from '@/components/ui';
import { useViewMode } from '@/hooks/useViewMode';
import type { ConnectorItem } from '@/types';

const statusConf = {
  active: { tone: 'success' as const, label: '运行中' },
  paused: { tone: 'warning' as const, label: '已暂停' },
  error:  { tone: 'danger'  as const, label: '错误' },
};

const sourceTypeIcons = {
  db_pull:           { icon: <DatabaseOutlined />, label: 'PostgreSQL DB Pull' },
  hl7_mllp:          { icon: <ApiOutlined />,      label: 'HL7 v2 MLLP 监听' },
  fhir_subscription: { icon: <ApiOutlined />,      label: 'FHIR Subscription' },
  webhook:           { icon: <GlobalOutlined />,   label: 'REST Webhook' },
  file_watch:        { icon: <FileOutlined />,     label: 'File Watch' },
};

export default function ConnectorList() {
  const [view, setView] = useViewMode('connectors', 'cards');
  return (
    <div>
      <PageTitle
        eyebrow="数据接入"
        title="Connector"
        description="管理院内 HIS / LIS / PACS / 药库 等数据源接入器，监控同步状态与错误"
        action={
          <Space>
            <ViewToggle value={view} onChange={setView} />
            <Button type="primary" icon={<PlusOutlined />}>新建 Connector</Button>
          </Space>
        }
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }}>
        <Surface><Metric label="总数据源" value={connectors.length} /></Surface>
        <Surface><Metric label="运行中" value={connectors.filter((c) => c.status === 'active').length} accent="success" /></Surface>
        <Surface><Metric label="异常" value={connectors.filter((c) => c.status === 'error').length} accent="danger" /></Surface>
        <Surface><Metric label="今日事件量" value={connectors.reduce((s, c) => s + c.todayEvents, 0).toLocaleString()} accent="info" sublabel="条" /></Surface>
      </div>

      {view === 'list' && (
        <Surface padding={0}>
          <Table dataSource={connectors} rowKey="id" size="middle" pagination={false}
            columns={[
              { title: '名称', render: (_, c: ConnectorItem) => <Space>{sourceTypeIcons[c.sourceType].icon}<strong>{c.name}</strong></Space> },
              { title: '类型', dataIndex: 'sourceType', width: 180, render: (v) => <StatusPill tone="accent">{sourceTypeIcons[v as keyof typeof sourceTypeIcons].label}</StatusPill> },
              { title: 'Endpoint', dataIndex: 'endpoint', render: (v) => <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>{v}</code> },
              { title: '最后同步', dataIndex: 'lastSyncAt', width: 160, render: (v, c: ConnectorItem) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: c.status === 'error' ? '#dc2626' : '#71717a' }}>{new Date(v).toLocaleString('zh-CN')}</span> },
              { title: '今日事件', dataIndex: 'todayEvents', width: 100, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontWeight: 500 }}>{v.toLocaleString()}</span> },
              { title: '成功率', dataIndex: 'successRate', width: 90, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", color: v > 0.95 ? '#16a34a' : v > 0 ? '#d97706' : '#dc2626' }}>{(v * 100).toFixed(1)}%</span> },
              { title: '状态', dataIndex: 'status', width: 100, render: (s: any) => <StatusPill tone={statusConf[s as keyof typeof statusConf].tone} dot>{statusConf[s as keyof typeof statusConf].label}</StatusPill> },
              { title: '', width: 140, align: 'right' as const, render: (_, c: ConnectorItem) => (
                <Space size={2}>
                  <Button type="text" size="small" icon={<SettingOutlined />} title="配置" />
                  <Button type="text" size="small" icon={<FileSearchOutlined />} title="Mapping" />
                  <Button type="text" size="small" icon={c.status === 'active' ? <PauseOutlined /> : <ReloadOutlined />} />
                </Space>
              )},
            ]}
          />
        </Surface>
      )}

      {view === 'cards' && <div style={{ display: 'grid', gap: 12 }}>
        {connectors.map((c: ConnectorItem) => (
          <Surface key={c.id} hoverable>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 16, alignItems: 'flex-start' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                  <div style={{
                    width: 36, height: 36, borderRadius: 6,
                    background: '#f0fdfa', color: '#0f766e',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 18,
                  }}>{sourceTypeIcons[c.sourceType].icon}</div>
                  <div>
                    <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#0f172a' }}>{c.name}</h3>
                    <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>{sourceTypeIcons[c.sourceType].label}</div>
                  </div>
                  <StatusPill tone={statusConf[c.status].tone} dot>{statusConf[c.status].label}</StatusPill>
                </div>

                <div style={{
                  fontFamily: "'JetBrains Mono'", fontSize: 12, color: '#475569',
                  background: '#fafaf9', padding: '6px 10px', borderRadius: 4, display: 'inline-block',
                  border: '1px solid #f1f5f9',
                }}>{c.endpoint}</div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 24, marginTop: 14 }}>
                  <div>
                    <div style={{ fontSize: 10, color: '#94a3b8', letterSpacing: '0.08em', textTransform: 'uppercase' }}>最后同步</div>
                    <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 13, fontWeight: 500, color: c.status === 'error' ? '#b91c1c' : '#0f172a', marginTop: 4 }}>
                      {new Date(c.lastSyncAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 10, color: '#94a3b8', letterSpacing: '0.08em', textTransform: 'uppercase' }}>今日事件</div>
                    <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 17, fontWeight: 600, color: '#0f172a', marginTop: 2 }}>
                      {c.todayEvents.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 10, color: '#94a3b8', letterSpacing: '0.08em', textTransform: 'uppercase' }}>成功率</div>
                    <div style={{
                      fontFamily: "'JetBrains Mono'", fontSize: 17, fontWeight: 600, marginTop: 2,
                      color: c.successRate > 0.95 ? '#15803d' : c.successRate > 0 ? '#b45309' : '#b91c1c',
                    }}>
                      {(c.successRate * 100).toFixed(1)}%
                    </div>
                  </div>
                </div>

                {c.errorMessage && (
                  <div style={{
                    marginTop: 14, padding: '10px 12px', background: '#fef2f2',
                    borderLeft: '3px solid #b91c1c', borderRadius: '0 4px 4px 0',
                    fontSize: 12, color: '#7f1d1d', display: 'flex', gap: 8, alignItems: 'center',
                  }}>
                    <WarningOutlined style={{ fontSize: 13, color: '#b91c1c' }} />
                    <span>{c.errorMessage}</span>
                  </div>
                )}
              </div>

              <Space direction="vertical" align="end">
                <Space>
                  <Button size="small" icon={<SettingOutlined />}>配置</Button>
                  <Button size="small" icon={<FileSearchOutlined />}>Mapping</Button>
                </Space>
                <Space>
                  <Tooltip title="查看同步日志">
                    <Button size="small" type="text">日志</Button>
                  </Tooltip>
                  <Button size="small" icon={c.status === 'active' ? <PauseOutlined /> : <ReloadOutlined />}>
                    {c.status === 'active' ? '暂停' : c.status === 'error' ? '重连' : '启动'}
                  </Button>
                </Space>
              </Space>
            </div>
          </Surface>
        ))}
      </div>}
    </div>
  );
}
