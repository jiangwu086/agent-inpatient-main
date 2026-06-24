import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Result, Button } from 'antd';

interface Props {
  children: ReactNode;
  fallback?: (err: Error, reset: () => void) => ReactNode;
}

interface State {
  error: Error | null;
  catchCount: number;
  lastErrorMsg: string;
}

/**
 * 智能 ErrorBoundary：
 *   - 同一错误重复 catch 3 次以上 → 停止 retry，避免 React 死循环刷屏
 *   - console.error 只打第一次（之后告警一次），避免 N 次同 stack 冲掉控制台
 *   - 提供 "重试 / 回首页" 两个出口
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null, catchCount: 0, lastErrorMsg: '' };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    const msg = error?.message ?? String(error);
    this.setState((prev) => {
      const same = prev.lastErrorMsg === msg;
      const next = same ? prev.catchCount + 1 : 1;
      if (next === 1) {
        // eslint-disable-next-line no-console
        console.error('[ErrorBoundary]', error, info?.componentStack);
      } else if (next === 3) {
        // eslint-disable-next-line no-console
        console.warn('[ErrorBoundary] 相同错误已发生 3 次，停止重试');
      }
      return { catchCount: next, lastErrorMsg: msg };
    });
  }

  reset = () => this.setState({ error: null, catchCount: 0, lastErrorMsg: '' });

  render() {
    const { error, catchCount } = this.state;
    if (!error) return this.props.children;
    if (this.props.fallback) return this.props.fallback(error, this.reset);

    const stuck = catchCount >= 3;
    return (
      <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Result
          status="error"
          title={stuck ? '页面持续报错' : '页面发生错误'}
          subTitle={
            stuck
              ? `已尝试 ${catchCount} 次仍失败：${error.message}。建议回到首页继续操作。`
              : (error.message || '请重试，或联系管理员。')
          }
          extra={[
            !stuck && <Button key="retry" type="primary" onClick={this.reset}>重试</Button>,
            <Button key="home" type={stuck ? 'primary' : 'default'}
                    onClick={() => { window.location.href = '/'; }}>返回首页</Button>,
          ].filter(Boolean) as ReactNode[]}
        />
      </div>
    );
  }
}
