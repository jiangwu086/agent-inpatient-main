// 住院诊查报告 · 抽屉式预览（右侧滑出，A4 公文/Word 版式）+ 打印/PDF/Word
import { Drawer, Button, message } from 'antd';
import { PrinterOutlined, FileWordOutlined } from '@ant-design/icons';
import type { InpatientReviewDetail } from '@/api/inpatientReview';
import { buildReviewReportHtml, printReviewReport, downloadReviewReportWord } from './reportExport';

export function ReportPreviewModal({ open, detail, onClose }: {
  open: boolean;
  detail: InpatientReviewDetail | null;
  onClose: () => void;
}) {
  return (
    <Drawer
      open={open}
      onClose={onClose}
      width="min(900px, 96vw)"
      title="住院诊查报告"
      styles={{ body: { padding: 0, background: '#e9edf2' } }}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <Button onClick={onClose}>关闭</Button>
          <Button icon={<FileWordOutlined />} onClick={() => { if (detail) { downloadReviewReportWord(detail); message.success('已导出 Word 报告'); } }}>导出 Word</Button>
          <Button type="primary" icon={<PrinterOutlined />} onClick={() => { if (detail && !printReviewReport(detail)) message.warning('浏览器拦截了弹窗，请允许后重试'); }}>打印 / 另存为 PDF</Button>
        </div>
      }
    >
      {detail && (
        <iframe
          title="report-preview"
          srcDoc={buildReviewReportHtml(detail)}
          style={{ width: '100%', height: '100%', minHeight: 'calc(100vh - 120px)', border: 'none', background: '#fff' }}
        />
      )}
    </Drawer>
  );
}
