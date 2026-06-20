// 住院诊查报告 · 在线预览（A4 公文版式，iframe 渲染）+ 打印/PDF/Word
import { Modal, Button, message } from 'antd';
import { PrinterOutlined, FileWordOutlined } from '@ant-design/icons';
import type { InpatientReviewDetail } from '@/api/inpatientReview';
import { buildReviewReportHtml, printReviewReport, downloadReviewReportWord } from './reportExport';

export function ReportPreviewModal({ open, detail, onClose }: {
  open: boolean;
  detail: InpatientReviewDetail | null;
  onClose: () => void;
}) {
  return (
    <Modal
      open={open}
      onCancel={onClose}
      width={920}
      title="住院诊查报告 · 预览"
      styles={{ body: { padding: 0, background: '#f0f2f5' } }}
      footer={[
        <Button key="close" onClick={onClose}>关闭</Button>,
        <Button key="word" icon={<FileWordOutlined />} onClick={() => { if (detail) { downloadReviewReportWord(detail); message.success('已导出 Word 报告'); } }}>导出 Word</Button>,
        <Button key="print" type="primary" icon={<PrinterOutlined />} onClick={() => { if (detail && !printReviewReport(detail)) message.warning('浏览器拦截了弹窗，请允许后重试'); }}>打印 / 另存为 PDF</Button>,
      ]}
    >
      {detail && (
        <iframe
          title="report-preview"
          srcDoc={buildReviewReportHtml(detail)}
          style={{ width: '100%', height: '72vh', border: 'none', background: '#fff' }}
        />
      )}
    </Modal>
  );
}
