// HIS 连接器配置 (/admin/his-connector-config)
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Space, Select, message } from 'antd';
import {
  ArrowLeftOutlined, ApiOutlined, ReloadOutlined, ThunderboltOutlined,
} from '@ant-design/icons';
import { useHideChromeOnMount } from '@/stores/ui';
import { hisConnectorConfig } from '@/mock';
import { StatusPill } from '@/components/ui';
import type { HisConnectorConfigItem } from '@/types';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const fmtDateTime = (s?: string) => s ? new Date(s).toLocaleString('zh-CN', {
  month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
}) : '—';

const statusToneOf = (s: HisConnectorConfigItem['status']) =>
  s === 'active' ? 'success' : s === 'paused' ? 'warning' : 'danger';

const statusLabelOf = (s: HisConnectorConfigItem['status']) =>
  s === 'active' ? '正常' : s === 'paused' ? '已暂停' : '错误';

const protocolColor = (p: HisConnectorConfigItem['protocol']) =>
  p === 'FHIR R4' ? '#7c3aed' : p === 'HL7 v2 ADT' ? '#2563eb' : p === 'REST' ? '#16a34a' : p === 'SOAP' ? '#d97706' : '#71717a';

export default function HisConnectorConfig() {
  useHideChromeOnMount();
  const navigate = useNavigate();
  const vendors = Object.keys(hisConnectorConfig);
  const [vendor, setVendor] = useState<string>(vendors[0]);

  const v = hisConnectorConfig[vendor];

  return (
    <div style={{ margin: -24, height: '100vh', display: 'flex', flexDirection: 'column', background: '#ffffff' }}>
      <div style={{
        flexShrink: 0, padding: '10px 20px 12px',
        background: '#ffffff', boxShadow: '0 1px 0 rgba(15,23,42,0.04)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <Space size={12}>
            <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/admin/his-integration')} />
            <div style={{
              width: 36, height: 36, borderRadius: 8, flexShrink: 0,
              background: '#eff6ff', color: '#2563eb',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18,
            }}>
              <ApiOutlined />
            </div>
            <div style={{ lineHeight: 1.3 }}>
              <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#09090b' }}>HIS 连接器配置</h2>
              <div style={{ fontSize: 11, color: '#71717a', marginTop: 2 }}>
                各厂商 × 业务场景的对接矩阵 · HL7 v2 ADT / FHIR R4 / REST / SOAP
              </div>
            </div>
          </Space>
          <Space size={6}>
            <Select size="small" value={vendor} onChange={setVendor} style={{ width: 180 }}
              options={vendors.map((k) => ({ value: k, label: hisConnectorConfig[k].label }))} />
            <Button size="small" icon={<ReloadOutlined />}>刷新</Button>
          </Space>
        </div>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: 20, background: '#f8fafc' }}>
        {/* 厂商概览 */}
        <div style={{ marginBottom: 24, paddingBottom: 16, borderBottom: '1px solid rgba(15,23,42,0.06)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.06em', color: '#71717a', textTransform: 'uppercase' }}>
                当前厂商
              </div>
              <div style={{ fontSize: 22, fontWeight: 700, color: '#0f172a', marginTop: 4, letterSpacing: '-0.02em' }}>
                {v.label}
              </div>
              <div style={{ marginTop: 6, fontSize: 12, color: '#71717a' }}>
                共配置 {v.scenes.length} 个业务场景 · 正常 {v.scenes.filter((s) => s.status === 'active').length} / 异常 {v.scenes.filter((s) => s.status !== 'active').length}
              </div>
            </div>
            <Space size={8}>
              <Button size="small" type="primary" icon={<ThunderboltOutlined />}
                onClick={() => message.success('已触发全部场景的连接测试')}>
                测试全部
              </Button>
            </Space>
          </div>
        </div>

        {/* 各业务场景配置卡 */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(420px, 1fr))', gap: 14 }}>
          {v.scenes.map((s, i) => <SceneCard key={i} s={s} />)}
        </div>
      </div>
    </div>
  );
}

function SceneCard({ s }: { s: HisConnectorConfigItem }) {
  const protoColor = protocolColor(s.protocol);
  return (
    <div style={{ padding: '4px 0 16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 10 }}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.06em', color: '#71717a', textTransform: 'uppercase', marginBottom: 4 }}>
            {s.scene}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span style={{
              fontSize: 11, fontWeight: 600, padding: '1px 6px', borderRadius: 3,
              background: protoColor + '14', color: protoColor, border: `1px solid ${protoColor}33`,
            }}>{s.protocol}</span>
            <StatusPill tone={statusToneOf(s.status)} dot>{statusLabelOf(s.status)}</StatusPill>
            <span style={{ fontFamily: MONO, fontSize: 10, color: '#94a3b8' }}>{s.routingMode}</span>
          </div>
        </div>
        <Space size={4}>
          <Button size="small" icon={<ThunderboltOutlined />}
            onClick={() => message.success(`测试连接 · ${s.scene}`)}>
            测试
          </Button>
        </Space>
      </div>

      <KV k="endpoint" v={s.endpoint} mono />
      <KV k="认证方式" v={s.authType.toUpperCase()} mono />
      <KV k="路由模式" v={s.routingMode === 'realtime' ? '实时（同步推送）' : s.routingMode === 'batch' ? '批量（定时聚合）' : '异步（队列）'} />
      <KV k="重试策略" v={s.retryStrategy} />
      <KV k="最后心跳" v={fmtDateTime(s.lastHeartbeatAt)} mono />
    </div>
  );
}

function KV({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'baseline',
      padding: '6px 0', borderBottom: '1px solid rgba(9,9,11,0.04)', gap: 12,
    }}>
      <span style={{ fontSize: 11, color: '#71717a', flexShrink: 0 }}>{k}</span>
      <span style={{
        fontSize: 12, color: '#09090b', fontWeight: 500, textAlign: 'right',
        wordBreak: 'break-all', ...(mono ? { fontFamily: MONO } : {}),
      }}>{v}</span>
    </div>
  );
}
