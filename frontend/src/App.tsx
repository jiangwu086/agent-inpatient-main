import { Card, Layout, Space, Tag, Typography } from 'antd';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';

const { Header, Content } = Layout;
const { Title, Paragraph } = Typography;

type HealthResp = {
  service: string;
  status: string;
  timestamp: string;
};

async function fetchBackendHealth(): Promise<HealthResp> {
  const { data } = await axios.get<HealthResp>('/api/hello');
  return data;
}

function App() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['backend-health'],
    queryFn: fetchBackendHealth,
  });

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Header style={{ color: '#fff', fontSize: 20 }}>院内 AI 系统</Header>
      <Content style={{ padding: 24 }}>
        <Space direction="vertical" size={16} style={{ width: '100%' }}>
          <Card>
            <Title level={3}>骨架已就绪 🏥</Title>
            <Paragraph>
              这是前端工作台的初始页。后续将在此处展开药师工作台 / 智能体配置 / 管理后台等模块。
            </Paragraph>
          </Card>

          <Card title="后端连通性自检 (GET /api/hello)">
            {isLoading && <Tag color="processing">检查中…</Tag>}
            {isError && <Tag color="error">连接失败 — 检查 business-app 是否启动</Tag>}
            {data && (
              <Space direction="vertical">
                <div>
                  <Tag color="success">{data.status}</Tag>
                  <span>service: {data.service}</span>
                </div>
                <div style={{ color: '#999' }}>timestamp: {data.timestamp}</div>
              </Space>
            )}
          </Card>
        </Space>
      </Content>
    </Layout>
  );
}

export default App;
