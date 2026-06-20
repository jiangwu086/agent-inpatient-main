import { useEffect, useState } from 'react';
import { Modal, Button, Space, Input, QRCode, Alert, Typography, message } from 'antd';
import { profileApi } from '@/api/profile';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

interface Props {
  open: boolean;
  onClose: () => void;
  onEnabled: () => void;
}

export default function MfaSetupModal({ open, onClose, onEnabled }: Props) {
  const [setup, setSetup] = useState<{ secret: string; otpauthUri: string } | null>(null);
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [recovery, setRecovery] = useState<string[] | null>(null);

  useEffect(() => {
    if (!open) { setSetup(null); setCode(''); setRecovery(null); return; }
    profileApi.mfaSetup().then(setSetup).catch((e: any) => message.error(e?.message ?? '初始化失败'));
  }, [open]);

  const enable = async () => {
    if (!code.trim()) { message.error('请输入 6 位验证码'); return; }
    try {
      setSubmitting(true);
      const r = await profileApi.mfaConfirm(code.trim());
      setRecovery(r?.recoveryCodes ?? []);
    } catch (e: any) {
      message.error(e?.message ?? '验证失败');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title="启用 MFA（双因素认证）"
      open={open}
      onCancel={onClose}
      footer={recovery
        ? <Button type="primary" onClick={onEnabled}>完成</Button>
        : <Space><Button onClick={onClose}>取消</Button><Button type="primary" loading={submitting} onClick={enable}>验证并启用</Button></Space>}
      destroyOnClose
      width={520}
    >
      {!setup && <Alert type="info" message="正在生成密钥…" />}
      {setup && !recovery && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <Alert
            type="info"
            showIcon
            style={{ alignSelf: 'stretch', textAlign: 'left', marginBottom: 16 }}
            message="请用支持 TOTP 的身份验证 App（阿里云身份宝 / 腾讯身份验证器 / 飞书 / 钉钉）扫码，然后输入 6 位验证码。"
          />
          <div style={{ display: 'flex', justifyContent: 'center', width: '100%' }}>
            <QRCode value={setup.otpauthUri} size={180} />
          </div>
          <div style={{ marginTop: 12, textAlign: 'center' }}>
            <Typography.Text type="secondary">无法扫码？手动输入密钥：</Typography.Text>
            <div style={{ fontFamily: MONO, marginTop: 4, wordBreak: 'break-all' }}>{setup.secret}</div>
          </div>
          <Input
            size="large"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            placeholder="6 位验证码"
            style={{ marginTop: 16, textAlign: 'center', letterSpacing: 8, fontFamily: MONO, width: 200 }}
            onPressEnter={enable}
          />
        </div>
      )}
      {recovery && (
        <div>
          <Alert type="success" showIcon message="MFA 已启用" style={{ marginBottom: 12 }} />
          <Alert type="warning" showIcon style={{ marginBottom: 12 }}
            message="请妥善保存以下恢复码，丢失手机时可用。每码一次性。" />
          <div style={{ fontFamily: MONO, background: '#f8fafc', padding: 12, borderRadius: 6, lineHeight: 1.8 }}>
            {recovery.map((c, i) => <div key={i}>{c}</div>)}
          </div>
        </div>
      )}
    </Modal>
  );
}
