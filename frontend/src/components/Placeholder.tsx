import { Empty, Card } from 'antd';
import { PageContainer } from './PageContainer';

interface Props {
  title: string;
  description?: string;
}

export function PlaceholderPage({ title, description }: Props) {
  return (
    <PageContainer title={title}>
      <Card>
        <Empty
          image="https://gw.alipayobjects.com/zos/antfincdn/ZHrcdLPrvN/empty.svg"
          description={
            <span>
              <strong>{title}</strong> 页面建设中
              <br />
              <span style={{ color: '#00000073' }}>{description ?? '将在 V2/V3 阶段完成'}</span>
            </span>
          }
        />
      </Card>
    </PageContainer>
  );
}
