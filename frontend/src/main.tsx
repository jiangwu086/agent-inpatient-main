import React from 'react';
import ReactDOM from 'react-dom/client';
import { ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App';
import 'antd/dist/reset.css';
import './styles/global.css';

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ConfigProvider
      locale={zhCN}
      theme={{
        cssVar: true,
        token: {
          // 字体（让 AntD 使用我们的字体栈）
          fontFamily: "'IBM Plex Sans SC', 'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
          fontFamilyCode: "'JetBrains Mono', ui-monospace, monospace",
          fontSize: 13,
          fontSizeHeading1: 28,
          fontSizeHeading2: 22,
          fontSizeHeading3: 18,
          fontSizeHeading4: 16,
          fontSizeHeading5: 14,

          // 主色 - 换成 teal-700 (医疗专业感 + 不撞 AntD 默认蓝)
          colorPrimary: '#0f766e',
          colorSuccess: '#15803d',
          colorWarning: '#b45309',
          colorError:   '#b91c1c',
          colorInfo:    '#0369a1',

          // 中性色
          colorText:          '#0f172a',
          colorTextSecondary: '#475569',
          colorTextTertiary:  '#64748b',
          colorTextQuaternary:'#94a3b8',
          colorBorder:        '#e2e8f0',
          colorBorderSecondary: '#f1f5f9',
          colorBgBase:        '#fafaf9',
          colorBgContainer:   '#ffffff',
          colorBgElevated:    '#ffffff',
          colorBgLayout:      '#f8fafc',

          // 半径 - 更克制
          borderRadius:    6,
          borderRadiusLG:  8,
          borderRadiusSM:  4,
          borderRadiusXS:  3,

          // 控件 - 紧凑
          controlHeight:   34,
          controlHeightSM: 28,
          controlHeightLG: 40,

          // 间距
          padding:         16,
          paddingLG:       20,
          paddingMD:       14,
          paddingSM:       10,
          paddingXS:       6,

          // 阴影
          boxShadow:       '0 1px 0 rgba(15, 23, 42, 0.04), 0 1px 2px rgba(15, 23, 42, 0.04)',
          boxShadowSecondary: '0 4px 8px rgba(15, 23, 42, 0.04), 0 2px 4px rgba(15, 23, 42, 0.04)',

          // 线宽
          lineWidth: 1,
        },
        components: {
          Layout: {
            headerBg: '#ffffff',
            headerHeight: 56,
            headerPadding: '0 24px',
            siderBg: '#0f172a',
            bodyBg:  '#f8fafc',
          },
          Menu: {
            darkItemBg: '#0f172a',
            darkSubMenuItemBg: '#020617',
            darkItemSelectedBg: 'rgba(15, 118, 110, 0.18)',
            darkItemColor: '#cbd5e1',
            darkItemHoverColor: '#ffffff',
          },
          Card: {
            headerBg: 'transparent',
            headerFontSize: 14,
            headerFontSizeSM: 13,
            headerHeight: 44,
            headerHeightSM: 36,
            paddingLG: 20,
            actionsBg: '#f8fafc',
          },
          Button: {
            primaryShadow: '0 1px 2px rgba(15, 23, 42, 0.08)',
            defaultShadow: 'none',
            fontWeight: 500,
          },
          Table: {
            headerBg: '#f8fafc',
            headerColor: '#64748b',
            headerSplitColor: 'transparent',
            rowHoverBg: '#f8fafc',
            borderColor: '#f1f5f9',
            cellPaddingBlock: 12,
          },
          Tabs: {
            inkBarColor: '#0f766e',
            itemActiveColor: '#0f172a',
            itemHoverColor: '#0f766e',
            itemSelectedColor: '#0f172a',
            titleFontSize: 13,
          },
          Tag: {
            defaultBg: '#f1f5f9',
            defaultColor: '#475569',
          },
          Statistic: {
            titleFontSize: 12,
            contentFontSize: 24,
          },
          Descriptions: {
            labelBg: '#f8fafc',
            titleColor: '#0f172a',
            titleMarginBottom: 12,
          },
        },
      }}
    >
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    </ConfigProvider>
  </React.StrictMode>
);
