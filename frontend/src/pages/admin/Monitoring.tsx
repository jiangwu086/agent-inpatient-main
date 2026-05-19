import { Space, Button } from 'antd';
import { LinkOutlined, AreaChartOutlined, ContainerOutlined, DatabaseOutlined } from '@ant-design/icons';
import { Surface, PageTitle, StatusPill, Metric } from '@/components/ui';

const dashboards = [
  { name: '系统总览',       url: 'https://grafana.internal/d/overview',   desc: 'CPU / 内存 / 磁盘 / 网络 / 容器状态',     icon: <ContainerOutlined /> },
  { name: 'API 延迟',       url: 'https://grafana.internal/d/api-latency', desc: 'business-app / ai-engine 请求延迟分布',  icon: <AreaChartOutlined /> },
  { name: '数据库',         url: 'https://grafana.internal/d/postgres',    desc: 'PostgreSQL 连接数 / 慢查询 / 磁盘 / 缓冲', icon: <DatabaseOutlined /> },
  { name: 'LLM 推理',       url: 'https://grafana.internal/d/vllm',        desc: 'vLLM GPU 利用率 / TPS / 队列 / 显存',     icon: <AreaChartOutlined /> },
  { name: '智能体执行',     url: 'https://grafana.internal/d/agent-exec',  desc: '执行次数 / 成功率 / 耗时 P95',           icon: <AreaChartOutlined /> },
  { name: '事件总线',       url: 'https://grafana.internal/d/events',      desc: 'domain_event 积压 / 失败重试',            icon: <AreaChartOutlined /> },
];

export default function Monitoring() {
  return (
    <div>
      <PageTitle
        eyebrow="系统"
        title="监控"
        description="所有运行时指标在 Grafana 展示 · 本系统仅做入口聚合"
        action={<Button type="primary" href="https://grafana.internal" target="_blank" icon={<LinkOutlined />}>打开 Grafana</Button>}
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }}>
        <Surface>
          <Metric label="服务状态" value="5 / 5" accent="success" sublabel="全部 healthy" />
        </Surface>
        <Surface>
          <Metric label="API P95" value="284ms" accent="success" />
        </Surface>
        <Surface>
          <Metric label="LLM GPU" value="62%" sublabel="vLLM × 4" />
        </Surface>
        <Surface>
          <Metric label="DB 连接" value="14 / 100" />
        </Surface>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
        {dashboards.map((d) => (
          <Surface key={d.name} hoverable onClick={() => window.open(d.url, '_blank')}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
              <div style={{
                width: 36, height: 36, borderRadius: 6, background: '#eff6ff', color: '#2563eb',
                display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16,
              }}>{d.icon}</div>
              <LinkOutlined style={{ color: '#94a3b8' }} />
            </div>
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#0f172a' }}>{d.name}</h3>
            <div style={{ fontSize: 12, color: '#64748b', marginTop: 6, lineHeight: 1.55 }}>{d.desc}</div>
            <div style={{ marginTop: 10, fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#94a3b8' }}>{d.url.replace('https://', '')}</div>
          </Surface>
        ))}
      </div>

      <Surface style={{ marginTop: 16 }}>
        <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
          <StatusPill tone="info" dot>提示</StatusPill>
          <span style={{ fontSize: 13, color: '#475569' }}>
            监控数据由 Prometheus 采集，Grafana 渲染。如需账号权限，联系院内 IT。
          </span>
        </div>
      </Surface>
    </div>
  );
}
