import { useState } from 'react';
import {
  X,
  Receipt,
  Calendar,
  User,
  Tag,
  Clock,
  Edit,
  Trash2,
  ExternalLink,
  Download,
  ShieldCheck,
  Percent,
  CheckCircle2,
} from 'lucide-react';
import { formatCurrency } from '../../lib/formatCurrency';
import { isPdfUrl, getFileViewUrl } from '../../lib/fileUtils';
import Button from '../ui/Button';
import Badge from '../ui/Badge';

export default function ExpenseDetailsModal({
  isOpen,
  expense,
  currentUserId,
  isAdmin = false,
  onClose,
  onEdit,
  onDelete,
}) {
  if (!isOpen || !expense) return null;

  const isPayer = (expense.paidBy?._id || expense.paidBy)?.toString() === currentUserId;
  const isCreator = (expense.createdBy?._id || expense.createdBy)?.toString() === currentUserId;
  const canModify = isAdmin || isPayer || isCreator;

  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-xs animate-in fade-in duration-200 overflow-y-auto">
      <div className="bg-[#151F32] border border-[#1E293B] rounded-2xl max-w-xl w-full shadow-2xl overflow-hidden my-auto flex flex-col max-h-[92dvh]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-[#1E293B] bg-[#0F172A]/70 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-xl bg-[#10B981]/15 border border-[#10B981]/30 text-[#10B981] shrink-0">
              <Receipt className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-[#F1F5F9] truncate max-w-xs sm:max-w-md">
                {expense.title}
              </h2>
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mt-0.5">
                <Badge variant="teal">{expense.category}</Badge>
                <Badge variant="default">{expense.splitType} SPLIT</Badge>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#1E293B] transition-colors shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-6 space-y-4 sm:space-y-6 overflow-y-auto flex-1">
          {/* Main Amount Card */}
          <div className="p-4 rounded-xl bg-gradient-to-br from-[#0F172A] to-[#151F32] border border-[#1E293B] flex items-center justify-between">
            <div>
              <span className="text-xs uppercase font-bold text-[#94A3B8] tracking-wider block">
                Total Amount
              </span>
              <span className="text-2xl sm:text-3xl font-black text-[#10B981] mt-1 block">
                {formatCurrency(expense.amountPaise)}
              </span>
            </div>
            <div className="text-right space-y-1">
              <span className="text-[11px] text-[#64748B] block">Paid By</span>
              <div className="flex items-center gap-2 justify-end">
                {expense.paidBy?.avatarUrl ? (
                  <img
                    src={expense.paidBy.avatarUrl}
                    alt={expense.paidBy.name}
                    className="h-6 w-6 rounded-full object-cover border border-[#10B981]/40"
                  />
                ) : (
                  <div className="h-6 w-6 rounded-full bg-[#10B981]/20 flex items-center justify-center text-[10px] font-bold text-[#10B981]">
                    {expense.paidBy?.name?.charAt(0) || 'U'}
                  </div>
                )}
                <span className="text-xs font-bold text-[#F1F5F9]">
                  {expense.paidBy?.name || 'Member'}
                </span>
              </div>
            </div>
          </div>

          {/* Metadata Row */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-[#0F172A] border border-[#1E293B] space-y-1">
              <span className="text-[11px] text-[#64748B] flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-[#10B981]" />
                Expense Date
              </span>
              <p className="font-semibold text-[#F1F5F9]">
                {formatDate(expense.expenseDate || expense.createdAt)}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#0F172A] border border-[#1E293B] space-y-1">
              <span className="text-[11px] text-[#64748B] flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-[#2DD4BF]" />
                Logged By
              </span>
              <p className="font-semibold text-[#F1F5F9]">
                {expense.createdBy?.name || 'Member'}
              </p>
            </div>
          </div>

          {/* Notes */}
          {expense.notes && (
            <div className="p-3.5 rounded-xl bg-[#0F172A] border border-[#1E293B] space-y-1">
              <span className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider block">
                Notes
              </span>
              <p className="text-xs text-[#F1F5F9] leading-relaxed whitespace-pre-wrap">
                {expense.notes}
              </p>
            </div>
          )}

          {/* Receipt Preview */}
          {expense.receiptUrl && (() => {
            const isPdf = isPdfUrl(expense.receiptUrl);
            const viewUrl = getFileViewUrl(expense.receiptUrl);
            const downloadUrl = getFileViewUrl(expense.receiptUrl, { download: true });

            return (
              <div className="p-3.5 rounded-xl bg-[#0F172A] border border-[#1E293B] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">
                    Attached Receipt
                  </span>
                  <div className="flex items-center gap-3">
                    <a
                      href={downloadUrl}
                      download
                      className="text-xs text-[#2DD4BF] hover:underline flex items-center gap-1"
                    >
                      Download <Download className="h-3 w-3" />
                    </a>
                    <a
                      href={viewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-[#10B981] hover:underline flex items-center gap-1"
                    >
                      Open Full <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
                <div className="rounded-lg border border-[#1E293B] bg-black/40 flex items-center justify-center overflow-hidden">
                  {isPdf ? (
                    <iframe
                      src={viewUrl}
                      title={`${expense.title} PDF receipt`}
                      className="w-full h-72 bg-[#0B1120]"
                    />
                  ) : (
                    <img
                      src={viewUrl}
                      alt="Expense receipt"
                      className="max-h-60 w-auto object-contain"
                    />
                  )}
                </div>
              </div>
            );
          })()}

          {/* Participants Breakdown */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-[#F1F5F9] uppercase tracking-wider">
                Split Breakdown ({expense.splits?.length || 0} participants)
              </h4>
              <span className="text-[11px] text-[#94A3B8]">
                {expense.splitType === 'EQUAL'
                  ? 'Evenly divided'
                  : expense.splitType === 'PERCENT'
                  ? 'Percentage allocation'
                  : 'Custom amounts'}
              </span>
            </div>

            <div className="space-y-2">
              {expense.splits?.map((split) => {
                const u = split.user || {};
                const isUserPayer =
                  u._id?.toString() === (expense.paidBy?._id || expense.paidBy)?.toString();
                const isCurrentUserParticipant = u._id?.toString() === currentUserId;

                return (
                  <div
                    key={u._id || Math.random()}
                    className="flex items-center justify-between p-3 rounded-xl bg-[#0F172A] border border-[#1E293B]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {u.avatarUrl ? (
                        <img
                          src={u.avatarUrl}
                          alt={u.name}
                          className="h-8 w-8 rounded-full object-cover border border-[#1E293B]"
                        />
                      ) : (
                        <div className="h-8 w-8 rounded-full bg-[#10B981]/20 flex items-center justify-center text-xs font-bold text-[#10B981]">
                          {u.name?.charAt(0) || 'U'}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-[#F1F5F9] truncate">
                            {u.name || 'Member'}
                          </span>
                          {isCurrentUserParticipant && (
                            <span className="text-[10px] text-[#10B981] font-semibold">
                              (You)
                            </span>
                          )}
                          {isUserPayer && (
                            <Badge variant="teal" className="text-[9px] py-0 px-1">
                              Payer
                            </Badge>
                          )}
                        </div>
                        <span className="text-[11px] text-[#64748B] truncate block">
                          {u.email}
                        </span>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="text-xs font-mono font-bold text-[#F1F5F9]">
                        {formatCurrency(split.owedPaise)}
                      </span>
                      {split.percent > 0 && (
                        <span className="text-[10px] text-[#94A3B8] block">
                          {split.percent}%
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-t border-[#1E293B] bg-[#0F172A]/70 shrink-0">
          <div>
            {canModify && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => onDelete(expense)}
                className="text-[#FB7185] hover:bg-[#FB7185]/15"
              >
                <Trash2 className="h-4 w-4 mr-1.5" />
                Delete
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button size="sm" variant="secondary" onClick={onClose}>
              Close
            </Button>
            {canModify && (
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  onClose();
                  onEdit(expense);
                }}
              >
                <Edit className="h-4 w-4 mr-1.5" />
                Edit Expense
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

