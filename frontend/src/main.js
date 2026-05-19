import { jsx as _jsx } from "react/jsx-runtime";
import React from 'react';
import ReactDOM from 'react-dom/client';
import { ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App';
import 'antd/dist/reset.css';
const queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
});
ReactDOM.createRoot(document.getElementById('root')).render(_jsx(React.StrictMode, { children: _jsx(ConfigProvider, { locale: zhCN, theme: {
            token: {
                colorPrimary: '#1677ff',
                colorSuccess: '#52c41a',
                colorWarning: '#fa8c16',
                colorError: '#f5222d',
                borderRadius: 6,
                fontSize: 13,
            },
            components: {
                Layout: { headerBg: '#fff', siderBg: '#001529' },
                Menu: { darkItemBg: '#001529', darkSubMenuItemBg: '#000c17' },
            },
        }, children: _jsx(QueryClientProvider, { client: queryClient, children: _jsx(App, {}) }) }) }));
