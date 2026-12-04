import { useQuery } from '@tanstack/react-query';
import {
  Sparkles,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  HelpCircle,
  Coins,
} from 'lucide-react';
import { groupExpenseApi } from '../../api/groupExpenseApi';
import { formatCurrency } from '../../lib/formatCurrency';
import { Card, CardContent } from '../ui/Card';
import Button from '../ui/Button';

export default function DebtSummary({
  groupId,
  currentUserId,
  onRecordSettlement,
}) {
  const {
    data: balanceData,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ['group-balances', groupId],
    queryFn: () => groupExpenseApi.getGroupBalances(groupId),
    enabled: Boolean(groupId),
  });

  const simplifiedDebts = balanceData?.data?.simplifiedDebts || [];

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((n) => (
          <div
            key={n}
            className="h-20 rounded-2xl bg-[#151F32] border border-[#1E293B] animate-pulse"
          />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <Card className="border-[#FB7185]/30 bg-[#FB7185]/5">
        <CardContent className="p-8 text-center space-y-3">
          <AlertCircle className="h-8 w-8 text-[#FB7185] mx-auto" />
          <h3 className="text-base font-bold text-[#F1F5F9]">Failed to load pending payments</h3>
          <p className="text-xs text-[#94A3B8]">
            {error?.response?.data?.message || 'Unable to retrieve settlement plan.'}
          </p>
          <Button size="sm" variant="secondary" onClick={() => refetch()}>
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header and Refresh */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#F1F5F9] flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[#2DD4BF]" />
            Who Pays Whom (Settle Plan)
          </h2>
          <p className="text-xs text-[#94A3B8]">
            Simplest direct payments needed to clear everyone&apos;s remaining balance
          </p>
        </div>

        <Button
          size="sm"
          variant="ghost"
          onClick={() => refetch()}
          disabled={isFetching}
          className="text-xs text-[#94A3B8] hover:text-[#2DD4BF] self-start sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${isFetching ? 'animate-spin' : ''}`} />
          Refresh Plan
        </Button>
      </div>

      {/* Friendly Note */}
      <div className="p-3.5 rounded-xl bg-[#0F172A] border border-[#1E293B] flex items-start gap-2.5 text-xs text-[#94A3B8]">
        <HelpCircle className="h-4 w-4 text-[#2DD4BF] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          Once you pay or receive cash/UPI outside the app, click <strong className="text-[#F1F5F9]">Record Payment</strong> so everyone&apos;s net spending and balances update automatically.
        </p>
      </div>

      {/* Simplified Debts List */}
      {simplifiedDebts.length === 0 ? (
        <Card className="border-dashed border-[#1E293B]">
          <CardContent className="p-12 text-center space-y-4">
            <div className="h-16 w-16 rounded-2xl bg-[#10B981]/15 text-[#10B981] flex items-center justify-center mx-auto border border-[#10B981]/30">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-[#F1F5F9]">All Settled Up!</h3>
              <p className="text-xs text-[#94A3B8] max-w-sm mx-auto">
                There are no pending payments in this group. Everyone is even!
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-[#94A3B8] px-1">
            <span>
              Only <strong>{simplifiedDebts.length}</strong> payment
              {simplifiedDebts.length === 1 ? '' : 's'} left to settle the whole group
            </span>
          </div>

          {simplifiedDebts.map((debt, index) => {
            const fromUser = debt.from || {};
            const toUser = debt.to || {};
            const isYouPayer = fromUser._id?.toString() === currentUserId;
            const isYouReceiver = toUser._id?.toString() === currentUserId;

            return (
              <div
                key={index}
                className={`p-4 rounded-xl border transition-all shadow-sm space-y-3 ${
                  isYouPayer
                    ? 'bg-[#FB7185]/5 border-[#FB7185]/30'
                    : isYouReceiver
                    ? 'bg-[#10B981]/5 border-[#10B981]/30'
                    : 'bg-[#151F32] border-[#1E293B] hover:border-[#2DD4BF]/40'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  {/* Flow: From -> Amount -> To */}
                  <div className="flex items-center gap-3 sm:gap-4 flex-1 min-w-0">
                    {/* Payer Avatar & Info */}
                    <div className="flex items-center gap-2.5 min-w-0 max-w-[38%]">
                      {fromUser.avatarUrl ? (
                        <img
                          src={fromUser.avatarUrl}
                          alt={fromUser.name}
                          className="h-9 w-9 rounded-full object-cover border border-[#1E293B] shrink-0"
                        />
                      ) : (
                        <div className="h-9 w-9 rounded-full bg-[#FB7185]/20 text-[#FB7185] border border-[#FB7185]/30 flex items-center justify-center text-xs font-bold shrink-0">
                          {fromUser.name?.charAt(0) || 'U'}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="text-xs font-bold text-[#F1F5F9] truncate">
                            {isYouPayer ? 'You' : fromUser.name || 'Member'}
                          </span>
                        </div>
                        <span className="text-[10px] text-[#FB7185] block truncate">
                          {isYouPayer ? 'You need to pay' : 'Needs to pay'}
                        </span>
                      </div>
                    </div>

                    {/* Arrow with Amount */}
                    <div className="flex flex-col items-center justify-center px-2 shrink-0">
                      <span className="text-sm sm:text-base font-black font-mono text-[#10B981]">
                        {formatCurrency(debt.amountPaise)}
                      </span>
                      <div className="flex items-center text-[#2DD4BF] mt-0.5">
                        <div className="w-8 sm:w-12 h-0.5 bg-[#2DD4BF]/40" />
                        <ArrowRight className="h-4 w-4 -ml-1 text-[#2DD4BF]" />
                      </div>
                    </div>

                    {/* Receiver Avatar & Info */}
                    <div className="flex items-center gap-2.5 min-w-0 max-w-[38%]">
                      {toUser.avatarUrl ? (
                        <img
                          src={toUser.avatarUrl}
                          alt={toUser.name}
                          className="h-9 w-9 rounded-full object-cover border border-[#1E293B] shrink-0"
                        />
                      ) : (
                        <div className="h-9 w-9 rounded-full bg-[#10B981]/20 text-[#10B981] border border-[#10B981]/30 flex items-center justify-center text-xs font-bold shrink-0">
                          {toUser.name?.charAt(0) || 'U'}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="text-xs font-bold text-[#F1F5F9] truncate">
                            {isYouReceiver ? 'You' : toUser.name || 'Member'}
                          </span>
                        </div>
                        <span className="text-[10px] text-[#10B981] block truncate">
                          {isYouReceiver ? 'You will receive' : 'Will receive'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Action Button (Only for payments logged-in user needs to pay; others view-only) */}
                  <div className="shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#1E293B]/70 flex justify-end w-full sm:w-auto">
                    {onRecordSettlement && isYouPayer ? (
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() =>
                          onRecordSettlement({
                            payerId: fromUser._id,
                            payeeId: toUser._id,
                            amountPaise: debt.amountPaise,
                          })
                        }
                        className="text-xs w-full sm:w-auto h-9"
                      >
                        <Coins className="h-3.5 w-3.5 mr-1.5" />
                        Pay & Settle
                      </Button>
                    ) : (
                      <span className="text-[11px] font-medium text-[#64748B] px-3 py-1.5 rounded-lg bg-[#0F172A] border border-[#1E293B]">
                        View only
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
