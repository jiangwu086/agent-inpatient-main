import { jsx as _jsx } from "react/jsx-runtime";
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
ReactDOM.createRoot(document.getElementById('root')).render(_jsx(React.StrictMode, { children: _jsx(ConfigProvider, { locale: zhCN, theme: {
            cssVar: true,
            token: {
                fontFamily: "'IBM Plex Sans SC', 'IBM Plex Sans', -apple-system, BlinkMacSystemFont, sans-serif",
                fontFamilyCode: "'JetBrains Mono', ui-monospace, monospace",
                fontSize: 13,
                fontSizeSM: 12,
                fontSizeLG: 14,
                fontSizeHeading1: 24,
                fontSizeHeading2: 20,
                fontSizeHeading3: 16,
                fontSizeHeading4: 14,
                colorPrimary: '#2563eb',
                colorSuccess: '#16a34a',
                colorWarning: '#d97706',
                colorError: '#dc2626',
                colorInfo: '#2563eb',
                colorText: '#09090b',
                colorTextSecondary: '#3f3f46',
                colorTextTertiary: '#71717a',
                colorTextQuaternary: '#a1a1aa',
                colorBorder: 'rgba(9, 9, 11, 0.08)',
                colorBorderSecondary: 'rgba(9, 9, 11, 0.04)',
                colorBgBase: '#fafaf9',
                colorBgContainer: '#ffffff',
                colorBgElevated: '#ffffff',
                colorBgLayout: '#fafaf9',
                borderRadius: 5,
                borderRadiusLG: 8,
                borderRadiusSM: 3,
                borderRadiusXS: 2,
                controlHeight: 32,
                controlHeightSM: 26,
                controlHeightLG: 38,
                padding: 16,
                paddingLG: 20,
                paddingMD: 12,
                paddingSM: 10,
                paddingXS: 6,
                boxShadow: '0 0 0 0.5px rgba(9,9,11,0.06), 0 1px 1px rgba(9,9,11,0.04)',
                boxShadowSecondary: '0 0 0 0.5px rgba(9,9,11,0.08), 0 2px 4px rgba(9,9,11,0.04)',
                lineWidth: 1,
            },
            components: {
                Layout: {
                    headerBg: '#fafaf9',
                    headerHeight: 52,
                    headerPadding: '0 20px',
                    siderBg: '#09090b',
                    bodyBg: '#fafaf9',
                },
                Menu: {
                    darkItemBg: '#09090b',
                    darkSubMenuItemBg: '#050507',
                    darkItemSelectedBg: 'rgba(59, 130, 246, 0.12)',
                    darkItemSelectedColor: '#93c5fd',
                    darkItemColor: '#a1a1aa',
                    darkItemHoverColor: '#fafafa',
                    darkItemHoverBg: 'rgba(255,255,255,0.04)',
                },
                Card: {
                    headerBg: 'transparent',
                    headerFontSize: 13,
                    headerFontSizeSM: 12,
                    headerHeight: 40,
                    headerHeightSM: 32,
                    paddingLG: 16,
                    actionsBg: '#fafaf9',
                },
                Button: {
                    primaryShadow: '0 1px 0 rgba(255,255,255,0.1) inset',
                    defaultShadow: 'none',
                    fontWeight: 500,
                    controlHeight: 32,
                },
                Table: {
                    headerBg: '#fafaf9',
                    headerColor: '#71717a',
                    headerSplitColor: 'transparent',
                    rowHoverBg: '#fafaf9',
                    rowSelectedBg: '#ffffff',
                    rowSelectedHoverBg: '#fafaf9',
                    borderColor: 'rgba(9,9,11,0.04)',
                    cellPaddingBlock: 10,
                    cellPaddingInline: 12,
                },
                Tabs: {
                    inkBarColor: '#09090b',
                    itemActiveColor: '#09090b',
                    itemHoverColor: '#09090b',
                    itemSelectedColor: '#09090b',
                    titleFontSize: 13,
                },
                Tag: {
                    defaultBg: '#f4f4f5',
                    defaultColor: '#3f3f46',
                },
                Select: {
                    multipleItemBg: '#ffffff',
                    multipleItemBorderColor: '#2563eb',
                    multipleSelectorBgDisabled: '#fafaf9',
                },
                Statistic: {
                    titleFontSize: 11,
                    contentFontSize: 22,
                },
                Descriptions: {
                    labelBg: '#fafaf9',
                    titleColor: '#09090b',
                    titleMarginBottom: 12,
                },
                Tooltip: {
                    colorBgSpotlight: '#09090b',
                },
            },
        }, children: _jsx(QueryClientProvider, { client: queryClient, children: _jsx(App, {}) }) }) }));
