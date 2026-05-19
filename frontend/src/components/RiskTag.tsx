// 保留组件向后兼容，但纯文字（无 emoji）
import type { RiskLevel } from '@/types';
import { RiskBadge } from '@/components/ui';

interface Props { level: RiskLevel; size?: 'small' | 'default' }

export function RiskTag({ level }: Props) {
  return <RiskBadge level={level} />;
}
