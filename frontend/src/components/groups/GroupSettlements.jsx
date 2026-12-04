import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Coins,
  Plus,
  ArrowRight,
  Filter,
  Calendar,
  RotateCcw,
  Paperclip,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Download,
  ChevronLeft,
  ChevronRight,
  X,
  ShieldAlert,
} from 'lucide-react';
import { toast } from 'sonner';
import { groupExpenseApi } from '../../api/groupExpenseApi';
import { formatCurrency } from '../../lib/formatCurrency';
import { isPdfUrl, getFileViewUrl } from '../../lib/fileUtils';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/Card';
import Button from '../ui/Button';
import Input from '../ui/Input';
import Select from '../ui/Select';
import DateRangePicker from '../ui/DateRangePicker';
import Badge from '../ui/Badge';
import ConfirmDialog from '../personal/ConfirmDialog';
import SettlementModal from './SettlementModal';

const PAYMENT_METHODS_FILTER = [
  { value: '', label: 'All Payment Methods' },
  { value: 'UPI', label: 'UPI' },
  { value: 'Cash', label: 'Cash' },
  { value: 'Bank Transfer', label: 'Bank Transfer' },
  { value: 'Other', label: 'Other' },
];

export default function GroupSettlements({
  groupId,
  members = [],
  currentUserId,
  isAdmin = false,
  canSettle = false,
  onOpenRecordModal,
}) {
  const queryClient = useQueryClient();

  // Filters and pagination
  const [memberId, setMemberId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [includeReversed, setIncludeReversed] = useState(true);
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);

  // Reversal dialog state
  const [settlementToReverse, setSettlementToReverse] = useState(null);
  const [reversalReason, setReversalReason] = useState('');
  const [isReverseLoading, setIsReverseLoading] = useState(false);

  // Proof viewer modal
  const [activeProofUrl, setActiveProofUrl] = useState(null);

  // Fetch settlements
  const {
    data: settlementsData,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: [
      'group-settlements',
      groupId,
      { memberId, paymentMethod, startDate, endDate, includeReversed, page },
    ],
    queryFn: () =>
      groupExpenseApi.getGroupSettlements(groupId, {
        memberId: memberId || undefined,
        paymentMethod: paymentMethod || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        includeReversed: includeReversed ? 'true' : 'false',
        page,
        limit: 10,
      }),
    enabled: Boolean(groupId),
  });

  const settlements = settlementsData?.data?.settlements || [];
  const pagination = settlementsData?.data?.pagination || {
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
  };

  const clearFilters = () => {
    setMemberId('');
    setPaymentMethod('');
    setStartDate('');
    setEndDate('');
    setIncludeReversed(true);
    setPage(1);
  };

  const hasActiveFilters = Boolean(
    memberId || paymentMethod || startDate || endDate || !includeReversed
  );

  // Handle settlement reversal
  const handleReverseSettlement = async () => {
    if (!settlementToReverse) return;
    try {
      setIsReverseLoading(true);
      await groupExpenseApi.reverseSettlement(groupId, settlementToReverse._id, {
        reason: reversalReason.trim() || 'Reversed by user request',
      });
      toast.success('Settlement reversed successfully. Group balances updated.');
      queryClient.invalidateQueries({ queryKey: ['group-settlements', groupId] });
      queryClient.invalidateQueries({ queryKey: ['group-balances', groupId] });
      queryClient.invalidateQueries({ queryKey: ['group-activity', groupId] });
      queryClient.invalidateQueries({ queryKey: ['group', groupId] });
      setSettlementToReverse(null);
      setReversalReason('');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to reverse settlement.');
    } finally {
      setIsReverseLoading(false);
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const memberOptions = [
    { value: '', label: 'All Members' },
    ...members.map((m) => {
      const uId = (m.user?._id || m.user || m._id).toString();
      const uName = m.user?.name || m.name || 'Member';
      return { value: uId, label: uId === currentUserId ? `${uName} (You)` : uName };
    }),
  ];

  return (
    <div className="space-y-6">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#F1F5F9] flex items-center gap-2">
            <Coins className="h-5 w-5 text-[#2DD4BF]" />
            Settlement History
          </h2>
          <p className="text-xs text-[#94A3B8]">
            Audit history of peer-to-peer repayments recorded in this group ledger
          </p>
        </div>

        {canSettle && onOpenRecordModal && (
          <Button
            size="sm"
            variant="primary"
            onClick={() => onOpenRecordModal()}
            className="shadow-lg shadow-[#2DD4BF]/15"
          >
            <Plus className="h-4 w-4 mr-1.5" />
            Pay & Settle
          </Button>
        )}
      </div>

      {/* Advisory Banner */}
      <div className="p-3.5 rounded-xl bg-[#0F172A] border border-[#1E293B] flex items-start gap-2.5 text-xs text-[#94A3B8]">
        <ShieldAlert className="h-4 w-4 text-[#2DD4BF] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          Settlements represent self-reported payments between group members. SettleFlow logs
          the transaction to balance the ledger and does not independently verify banking rails or UPI receipts.
        </p>
      </div>

      {/* Filter Card */}
      <Card className="border-[#1E293B]">
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <Button
                size="sm"
                variant={showFilters || hasActiveFilters ? 'secondary' : 'ghost'}
                onClick={() => setShowFilters(!showFilters)}
                className="text-xs"
              >
                <Filter className="h-3.5 w-3.5 mr-1.5" />
                Filter History
                {hasActiveFilters && (
                  <span className="ml-1.5 px-1.5 py-0.2 rounded-full bg-[#2DD4BF] text-[#0B1120] text-[10px] font-bold">
                    Active
                  </span>
                )}
              </Button>
              {hasActiveFilters && (
                <button
                  onClick={clearFilters}
                  className="text-xs text-[#FB7185] hover:underline cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>

            <label className="flex items-center gap-2 text-xs text-[#94A3B8] cursor-pointer self-start sm:self-auto">
              <input
                type="checkbox"
                checked={includeReversed}
                onChange={(e) => {
                  setIncludeReversed(e.target.checked);
                  setPage(1);
                }}
                className="rounded border-[#1E293B] bg-[#0F172A] text-[#10B981] focus:ring-0"
              />
              <span>Include reversed settlements</span>
            </label>
          </div>

          {showFilters && (
            <div className="pt-3 border-t border-[#1E293B] grid grid-cols-1 sm:grid-cols-3 gap-3 animate-in fade-in duration-150">
              {/* Member */}
              <div>
                <label className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider block mb-1">
                  Member
                </label>
                <Select
                  value={memberId}
                  onChange={(val) => {
                    setMemberId(val?.target ? val.target.value : val);
                    setPage(1);
                  }}
                  options={memberOptions}
                />
              </div>

              {/* Payment Method */}
              <div>
                <label className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider block mb-1">
                  Payment Method
                </label>
                <Select
                  value={paymentMethod}
                  onChange={(val) => {
                    setPaymentMethod(val?.target ? val.target.value : val);
                    setPage(1);
                  }}
                  options={PAYMENT_METHODS_FILTER}
                />
              </div>

              {/* Date Range */}
              <div>
                <label className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider block mb-1">
                  Date Range
                </label>
                <DateRangePicker
                  className="w-full"
                  triggerClassName="h-11 bg-[#0F172A]"
                  startDate={startDate}
                  endDate={endDate}
                  onChange={({ startDate: s, endDate: e }) => {
                    setStartDate(s);
                    setEndDate(e);
                    setPage(1);
                  }}
                  onReset={() => {
                    setStartDate('');
                    setEndDate('');
                    setPage(1);
                  }}
                />
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Settlements List */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-20 rounded-xl bg-[#151F32] border border-[#1E293B] animate-pulse"
            />
          ))}
        </div>
      ) : isError ? (
        <Card className="border-[#FB7185]/30 bg-[#FB7185]/5">
          <CardContent className="p-8 text-center space-y-3">
            <AlertCircle className="h-8 w-8 text-[#FB7185] mx-auto" />
            <h3 className="text-base font-bold text-[#F1F5F9]">Failed to load settlements</h3>
            <p className="text-xs text-[#94A3B8]">
              {error?.response?.data?.message || 'Unable to retrieve group settlement records.'}
            </p>
            <Button size="sm" variant="secondary" onClick={() => refetch()}>
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : settlements.length === 0 ? (
        <Card className="border-dashed border-[#1E293B]">
          <CardContent className="p-12 text-center space-y-4">
            <div className="h-16 w-16 rounded-2xl bg-[#2DD4BF]/15 text-[#2DD4BF] flex items-center justify-center mx-auto border border-[#2DD4BF]/30">
              <Coins className="h-8 w-8" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-[#F1F5F9]">
                {hasActiveFilters ? 'No matching settlements' : 'No settlements recorded yet'}
              </h3>
              <p className="text-xs text-[#94A3B8] max-w-sm mx-auto">
                {hasActiveFilters
                  ? 'Try modifying your filter settings.'
                  : 'When members pay each other back in cash, UPI, or bank transfer, record it here to settle balances.'}
              </p>
            </div>
            {hasActiveFilters ? (
              <Button size="sm" variant="secondary" onClick={clearFilters}>
                Clear Filters
              </Button>
            ) : canSettle && onOpenRecordModal ? (
              <Button
                size="sm"
                variant="primary"
                onClick={() => onOpenRecordModal()}
              >
                <Plus className="h-4 w-4 mr-1.5" />
                Pay & Settle
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {settlements.map((settlement) => {
            const payer = settlement.payerId || {};
            const payee = settlement.payeeId || {};
            const isPayer = payer._id?.toString() === currentUserId;
            const isPayee = payee._id?.toString() === currentUserId;
            const canReverse = (isAdmin || isPayer || isPayee) && !settlement.isReversed;

            return (
              <div
                key={settlement._id}
                className={`p-4 rounded-xl border transition-all space-y-3 ${settlement.isReversed
                    ? 'bg-[#151F32]/50 border-[#1E293B] opacity-75'
                    : 'bg-[#151F32] border-[#1E293B] hover:border-[#2DD4BF]/40'
                  }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  {/* Payer -> Payee Flow */}
                  <div className="flex items-center gap-3 sm:gap-4 flex-1 min-w-0">
                    {/* Payer */}
                    <div className="flex items-center gap-2 min-w-0 max-w-[40%]">
                      {payer.avatarUrl ? (
                        <img
                          src={payer.avatarUrl}
                          alt={payer.name}
                          className="h-8 w-8 rounded-full object-cover border border-[#1E293B] shrink-0"
                        />
                      ) : (
                        <div className="h-8 w-8 rounded-full bg-[#FB7185]/20 text-[#FB7185] border border-[#FB7185]/30 flex items-center justify-center text-xs font-bold shrink-0">
                          {payer.name?.charAt(0) || 'U'}
                        </div>
                      )}
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-[#F1F5F9] truncate block">
                          {payer.name || 'Payer'}
                          {isPayer ? ' (You)' : ''}
                        </span>
                        <span className="text-[10px] text-[#64748B] block truncate">
                          Paid
                        </span>
                      </div>
                    </div>

                    {/* Arrow */}
                    <div className="flex flex-col items-center justify-center px-1 shrink-0">
                      <span className="text-xs sm:text-sm font-black font-mono text-[#2DD4BF]">
                        {formatCurrency(settlement.amountPaise)}
                      </span>
                      <div className="flex items-center text-[#2DD4BF] mt-0.5">
                        <div className="w-6 sm:w-10 h-0.5 bg-[#2DD4BF]/40" />
                        <ArrowRight className="h-3.5 w-3.5 -ml-1 text-[#2DD4BF]" />
                      </div>
                    </div>

                    {/* Payee */}
                    <div className="flex items-center gap-2 min-w-0 max-w-[40%]">
                      {payee.avatarUrl ? (
                        <img
                          src={payee.avatarUrl}
                          alt={payee.name}
                          className="h-8 w-8 rounded-full object-cover border border-[#1E293B] shrink-0"
                        />
                      ) : (
                        <div className="h-8 w-8 rounded-full bg-[#10B981]/20 text-[#10B981] border border-[#10B981]/30 flex items-center justify-center text-xs font-bold shrink-0">
                          {payee.name?.charAt(0) || 'U'}
                        </div>
                      )}
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-[#F1F5F9] truncate block">
                          {payee.name || 'Payee'}
                          {isPayee ? ' (You)' : ''}
                        </span>
                        <span className="text-[10px] text-[#64748B] block truncate">
                          Received
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Status, Badges & Actions */}
                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#1E293B]/70">
                    <div className="flex items-center gap-2">
                      <Badge variant="teal">{settlement.paymentMethod}</Badge>
                      {settlement.isReversed ? (
                        <Badge variant="danger">Reversed</Badge>
                      ) : (
                        <Badge variant="default">Recorded</Badge>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      {settlement.proofUrl && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setActiveProofUrl(settlement.proofUrl)}
                          title="View Proof"
                          className="p-1.5 h-9 w-9 text-[#2DD4BF] hover:bg-[#2DD4BF]/10"
                        >
                          <Paperclip className="h-4 w-4" />
                        </Button>
                      )}

                      {canReverse && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setSettlementToReverse(settlement)}
                          title="Reverse this settlement"
                          className="text-xs text-[#FB7185] hover:bg-[#FB7185]/15 px-3 h-9"
                        >
                          <RotateCcw className="h-3.5 w-3.5 mr-1" />
                          Reverse
                        </Button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Date & Optional Notes / Reversal Reason */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B] pt-2 border-t border-[#1E293B]/60">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-3 w-3 text-[#10B981]" />
                    <span>Settled on {formatDate(settlement.settledAt || settlement.createdAt)}</span>
                    {settlement.notes && (
                      <>
                        <span>•</span>
                        <span className="italic text-[#94A3B8]">"{settlement.notes}"</span>
                      </>
                    )}
                  </div>

                  {settlement.isReversed && (
                    <span className="text-[#FB7185] font-medium">
                      Reversed: {settlement.reversalReason || 'No reason specified'}
                    </span>
                  )}
                </div>
              </div>
            );
          })}

          {/* Pagination Controls */}
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between p-4 rounded-xl bg-[#0F172A] border border-[#1E293B] text-xs">
              <span className="text-[#94A3B8]">
                Showing page <strong className="text-[#F1F5F9]">{pagination.page}</strong> of{' '}
                <strong className="text-[#F1F5F9]">{pagination.totalPages}</strong> (
                {pagination.total} settlements)
              </span>

              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!pagination.hasPrevPage}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1 text-xs"
                >
                  <ChevronLeft className="h-4 w-4 mr-1" />
                  Prev
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!pagination.hasNextPage}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-2.5 py-1 text-xs"
                >
                  Next
                  <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Proof Viewer Modal */}
      {activeProofUrl && (() => {
        const isPdf = isPdfUrl(activeProofUrl);
        const viewUrl = getFileViewUrl(activeProofUrl);
        const downloadUrl = getFileViewUrl(activeProofUrl, { download: true });

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs animate-in fade-in duration-200">
            <div className="bg-[#151F32] border border-[#1E293B] rounded-2xl max-w-2xl w-full p-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#F1F5F9]">Payment Proof</h3>
                <div className="flex items-center gap-2">
                  <a
                    href={downloadUrl}
                    download
                    className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#2DD4BF] hover:bg-[#1E293B] transition-colors"
                    title="Download proof"
                  >
                    <Download className="h-4 w-4" />
                  </a>
                  <a
                    href={viewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#10B981] hover:bg-[#1E293B] transition-colors"
                    title="Open in new tab"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </a>
                  <button
                    type="button"
                    onClick={() => setActiveProofUrl(null)}
                    className="p-1 rounded-lg text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>
              <div className="rounded-xl bg-black/50 flex items-center justify-center overflow-hidden border border-[#1E293B]">
                {isPdf ? (
                  <iframe
                    src={viewUrl}
                    title="Payment Proof PDF"
                    className="w-full h-[60vh] bg-[#0B1120]"
                  />
                ) : (
                  <img
                    src={viewUrl}
                    alt="Proof screenshot"
                    className="max-h-96 w-auto object-contain"
                  />
                )}
              </div>
              <div className="flex justify-end gap-2">
                <a
                  href={viewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2DD4BF]/15 text-[#2DD4BF] text-xs font-semibold hover:bg-[#2DD4BF]/25 transition-colors"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open Full
                </a>
                <Button size="sm" variant="secondary" onClick={() => setActiveProofUrl(null)}>
                  Close
                </Button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Reversal Confirmation Dialog */}
      {settlementToReverse && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-[#151F32] border border-[#1E293B] rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-[#FB7185]/15 border border-[#FB7185]/30 text-[#FB7185] shrink-0">
                <RotateCcw className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-[#F1F5F9]">Reverse Settlement?</h3>
                <p className="text-xs text-[#94A3B8] leading-relaxed">
                  Are you sure you want to reverse this settlement of{' '}
                  <strong className="text-[#F1F5F9]">
                    {formatCurrency(settlementToReverse.amountPaise)}
                  </strong>
                  ? The ledger balances will immediately restore to their previous state.
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#F1F5F9]">
                Reason for Reversal (Optional)
              </label>
              <Input
                placeholder="e.g. Incorrect UPI txn, double entry, payment bounced"
                value={reversalReason}
                onChange={(e) => setReversalReason(e.target.value)}
                maxLength={200}
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#1E293B]">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSettlementToReverse(null)}
                disabled={isReverseLoading}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={handleReverseSettlement}
                isLoading={isReverseLoading}
              >
                Confirm Reversal
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
