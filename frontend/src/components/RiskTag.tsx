import { Tag } from 'antd';
import type { RiskLevel } from '@/types';

const config: Record<RiskLevel, { color: string; label: string; icon: string }> = {
  high:    { color: '#f5222d', label: '高危', icon: '🔴' },
  medium:  { color: '#fa8c16', label: '中危', icon: '🟠' },
  low:     { color: '#fadb14', label: '关注', icon: '🟡' },
  normal:  { color: '#52c41a', label: '正常', icon: '🟢' },
};

interface Props {
  level: RiskLevel;
  size?: 'small' | 'default';
}

export function RiskTag({ level, size = 'default' }: Props) {
  const c = config[level];
  return (
    <Tag color={c.color} style={{ fontSize: size === 'small' ? 11 : 12, margin: 0 }}>
      <span style={{ marginRight: 4 }}>{c.icon}</span>{c.label}
    </Tag>
  );
}
