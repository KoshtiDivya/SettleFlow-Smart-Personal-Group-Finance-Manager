import { X, ExternalLink, Download } from 'lucide-react';
import Button from '../ui/Button';

export default function ReceiptModal({ isOpen, receiptUrl, title, onClose }) {
  if (!isOpen || !receiptUrl) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-[#151F32] border border-[#1E293B] rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-4 px-6 border-b border-[#1E293B] flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-[#F1F5F9]">Receipt Preview</h3>
            {title && <p className="text-xs text-[#94A3B8]">{title}</p>}
          </div>
          <div className="flex items-center gap-2">
            <a
              href={receiptUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#10B981] hover:bg-[#1E293B] transition-colors"
              title="Open full size in new tab"
            >
              <ExternalLink className="h-4 w-4" />
            </a>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#1E293B] transition-colors"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Image Display */}
        <div className="p-4 flex-1 overflow-auto flex items-center justify-center bg-[#0B1120]">
          <img
            src={receiptUrl}
            alt="Receipt"
            className="max-h-[70vh] max-w-full object-contain rounded-lg border border-[#1E293B]"
          />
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

