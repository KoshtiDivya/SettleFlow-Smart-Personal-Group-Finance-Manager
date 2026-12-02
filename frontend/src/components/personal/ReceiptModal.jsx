import { X, ExternalLink, Download, FileText } from 'lucide-react';
import Button from '../ui/Button';
import { isPdfUrl, getFileViewUrl } from '../../lib/fileUtils';

export default function ReceiptModal({ isOpen, receiptUrl, title, onClose }) {
  if (!isOpen || !receiptUrl) return null;

  const isPdf = isPdfUrl(receiptUrl);
  const viewUrl = getFileViewUrl(receiptUrl);
  const downloadUrl = getFileViewUrl(receiptUrl, { download: true });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-[#151F32] border border-[#1E293B] rounded-2xl max-w-3xl w-full overflow-hidden shadow-2xl flex flex-col max-h-[92dvh]">
        {/* Header */}
        <div className="p-4 px-5 sm:px-6 border-b border-[#1E293B] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-[#F1F5F9]">Receipt Preview</h3>
            {title && <p className="text-xs text-[#94A3B8] truncate">{title}</p>}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <a
              href={downloadUrl}
              download
              className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#2DD4BF] hover:bg-[#1E293B] transition-colors"
              title="Download attachment"
              aria-label="Download attachment"
            >
              <Download className="h-4 w-4" />
            </a>
            <a
              href={viewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#10B981] hover:bg-[#1E293B] transition-colors"
              title="Open full size in new tab"
              aria-label="Open full size in new tab"
            >
              <ExternalLink className="h-4 w-4" />
            </a>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#1E293B] transition-colors cursor-pointer"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* File Display */}
        <div className="p-4 flex-1 overflow-auto flex flex-col items-center justify-center bg-[#0B1120] gap-3">
          {isPdf ? (
            <>
              <iframe
                src={viewUrl}
                title={title || 'PDF Receipt Preview'}
                className="w-full h-[62vh] rounded-xl border border-[#1E293B] bg-[#0F172A]"
              />
              <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
                <a
                  href={viewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#10B981]/15 border border-[#10B981]/40 text-[#10B981] hover:bg-[#10B981]/25 font-semibold transition-colors"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Open PDF in New Tab
                </a>
                <a
                  href={downloadUrl}
                  download
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#151F32] border border-[#1E293B] text-[#F1F5F9] hover:border-[#334155] font-medium transition-colors"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download PDF
                </a>
              </div>
            </>
          ) : (
            <img
              src={viewUrl}
              alt="Receipt"
              className="max-h-[70vh] max-w-full object-contain rounded-lg border border-[#1E293B]"
            />
          )}
        </div>

        {/* Footer */}
        <div className="p-3 px-6 border-t border-[#1E293B] flex justify-end">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}
