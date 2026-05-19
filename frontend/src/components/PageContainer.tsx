import { Breadcrumb, Typography, Space } from 'antd';
import type { ReactNode } from 'react';

const { Title } = Typography;

interface Props {
  title: string;
  subtitle?: string;
  breadcrumb?: { title: string; href?: string }[];
  extra?: ReactNode;
  children: ReactNode;
}

export function PageContainer({ title, subtitle, breadcrumb, extra, children }: Props) {
  return (
    <div>
      {breadcrumb && (
        <Breadcrumb
          style={{ marginBottom: 12 }}
          items={breadcrumb.map((b) => ({ title: b.href ? <a href={b.href}>{b.title}</a> : b.title }))}
        />
      )}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
        <Space direction="vertical" size={2}>
          <Title level={3} style={{ margin: 0 }}>{title}</Title>
          {subtitle && <span style={{ color: '#00000073', fontSize: 13 }}>{subtitle}</span>}
        </Space>
        {extra && <div>{extra}</div>}
      </div>
      {children}
    </div>
  );
}
