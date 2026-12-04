import { useQuery } from '@tanstack/react-query';
import {
  Wallet,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ArrowRight,
  ArrowUpRight,
  ArrowDownLeft,
  Sparkles,
  Coins,
  Receipt,
} from 'lucide-react';
import { groupExpenseApi } from '../../api/groupExpenseApi';
import { formatCurrency } from '../../lib/formatCurrency';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/Card';
import Button from '../ui/Button';

export default function GroupBalances({
  groupId,
  currentUserId,
  onOpenSettleModal,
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

  // Fetch recent active settlements so users can immediately see payments already settled by others
  const { data: settlementsData, refetch: refetchSettlements } = useQuery({
    queryKey: ['group-settlements', groupId, 'summary'],
    queryFn: () =>
      groupExpenseApi.getGroupSettlements(groupId, {
        limit: 5,
        includeReversed: 'false',
      }),
    enabled: Boolean(groupId),
  });

  const balances = balanceData?.data?.balances || [];
  const simplifiedDebts = balanceData?.data?.simplifiedDebts || [];
  const recentSettlements = settlementsData?.data?.settlements || [];
  const summary = balanceData?.data?.summary || {
    totalGroupSpendingPaise: 0,
    totalSettledPaise: 0,
    activeExpenseCount: 0,
    settlementCount: 0,
    memberCount: 0,
  };

  const handleRefresh = () => {
    refetch();
    refetchSettlements();
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-24 rounded-2xl bg-[#151F32] border border-[#1E293B] animate-pulse"
            />
          ))}
        </div>
        <div className="h-64 rounded-2xl bg-[#151F32] border border-[#1E293B] animate-pulse" />
      </div>
    );
  }

  if (isError) {
    return (
      <Card className="border-[#FB7185]/30 bg-[#FB7185]/5">
        <CardContent className="p-8 text-center space-y-3">
          <AlertCircle className="h-8 w-8 text-[#FB7185] mx-auto" />
          <h3 className="text-base font-bold text-[#F1F5F9]">Failed to load balances</h3>
          <p className="text-xs text-[#94A3B8]">
            {error?.response?.data?.message || 'Unable to retrieve group balance summary.'}
          </p>
          <Button size="sm" variant="secondary" onClick={handleRefresh}>
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  // Compute clear personal metrics for current user
  const myBalance = balances.find((b) => b.user?._id?.toString() === currentUserId);
  const myBillsPaid = myBalance?.totalPaidPaise || 0;
  const mySettledPaid = myBalance?.settledPaidPaise || 0;
  const mySettledReceived = myBalance?.settledReceivedPaise || 0;
  const myFinalNetPaid = myBillsPaid + mySettledPaid - mySettledReceived;
  const myShare = myBalance?.totalOwedPaise || 0;
  const myNet = myBalance?.netBalancePaise || 0;

  // Personal direct debts involving current user
  const myToPay = simplifiedDebts.filter((d) => d.from?._id?.toString() === currentUserId);
  const myToReceive = simplifiedDebts.filter((d) => d.to?._id?.toString() === currentUserId);
  const myPrimaryDebt = myToPay[0] || null;
  const hasAmountToPay = myNet < 0 || Boolean(myPrimaryDebt);

  const renderSettlementBadge = (member) => {
    const paid = member.settledPaidPaise || 0;
    const received = member.settledReceivedPaise || 0;

    if (paid === 0 && received === 0) {
      return <span className="text-[#64748B]">—</span>;
    }

    return (
      <div className="flex flex-col items-end gap-0.5">
        {received > 0 && (
          <span className="text-[11px] font-mono font-semibold text-[#2DD4BF]">
            Got {formatCurrency(received)} back
          </span>
        )}
        {paid > 0 && (
          <span className="text-[11px] font-mono font-semibold text-[#FBBF24]">
            Paid {formatCurrency(paid)} settle
          </span>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#F1F5F9] flex items-center gap-2">
            <Wallet className="h-5 w-5 text-[#10B981]" />
            Group Balances & Ledger
          </h2>
          <p className="text-xs text-[#94A3B8]">
            Clear summary of total group spending, what you paid, settlements received, and pending balances
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="ghost"
            onClick={handleRefresh}
            disabled={isFetching}
            className="text-xs text-[#94A3B8] hover:text-[#10B981]"
          >
            <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${isFetching ? 'animate-spin' : ''}`} />
            Refresh
          </Button>

          {onOpenSettleModal && hasAmountToPay && (
            <Button
              size="sm"
              variant="primary"
              onClick={() =>
                onOpenSettleModal(
                  myPrimaryDebt
                    ? {
                        payerId: currentUserId,
                        payeeId: myPrimaryDebt.to?._id,
                        amountPaise: myPrimaryDebt.amountPaise,
                      }
                    : { payerId: currentUserId, amountPaise: Math.abs(myNet) }
                )
              }
              className="text-xs shadow-md shadow-[#10B981]/15"
            >
              <Sparkles className="h-3.5 w-3.5 mr-1.5" />
              Settle Up
            </Button>
          )}
        </div>
      </div>

      {/* 4 Easy-to-Understand Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 1. Total Group Spending */}
        <Card className="border-[#1E293B] relative overflow-hidden">
          <div className="absolute top-0 inset-x-0 h-1 bg-[#10B981]" />
          <CardContent className="p-4 sm:p-5 space-y-1">
            <span className="text-[11px] uppercase font-bold text-[#64748B] tracking-wider block">
              Total Group Spend
            </span>
            <div className="text-xl sm:text-2xl font-black text-[#F1F5F9] tabular-nums">
              {formatCurrency(summary.totalGroupSpendingPaise)}
            </div>
            <p className="text-[11px] text-[#94A3B8]">
              Across {summary.activeExpenseCount} expense{summary.activeExpenseCount === 1 ? '' : 's'}
            </p>
          </CardContent>
        </Card>

        {/* 2. Your Final Net Paid (Bills + Settle Paid - Settle Received) */}
        <Card className="border-[#1E293B] relative overflow-hidden">
          <div className="absolute top-0 inset-x-0 h-1 bg-[#2DD4BF]" />
          <CardContent className="p-4 sm:p-5 space-y-1">
            <span className="text-[11px] uppercase font-bold text-[#64748B] tracking-wider block">
              Your Net Paid
            </span>
            <div className="text-xl sm:text-2xl font-black text-[#2DD4BF] tabular-nums">
              {formatCurrency(myFinalNetPaid)}
            </div>
            <p className="text-[11px] text-[#94A3B8]">
              {mySettledReceived > 0
                ? `Paid ${formatCurrency(myBillsPaid)} · Got ${formatCurrency(mySettledReceived)} back`
                : mySettledPaid > 0
                ? `Bills ${formatCurrency(myBillsPaid)} + Settled ${formatCurrency(mySettledPaid)}`
                : `Bills paid directly: ${formatCurrency(myBillsPaid)}`}
            </p>
          </CardContent>
        </Card>

        {/* 3. Your Actual Expense Share */}
        <Card className="border-[#1E293B] relative overflow-hidden">
          <div className="absolute top-0 inset-x-0 h-1 bg-[#FBBF24]" />
          <CardContent className="p-4 sm:p-5 space-y-1">
            <span className="text-[11px] uppercase font-bold text-[#64748B] tracking-wider block">
              Your Share (Cost)
            </span>
            <div className="text-xl sm:text-2xl font-black text-[#F1F5F9] tabular-nums">
              {formatCurrency(myShare)}
            </div>
            <p className="text-[11px] text-[#94A3B8]">
              Your total share of all group bills
            </p>
          </CardContent>
        </Card>

        {/* 4. Your Remaining Status */}
        <Card className="border-[#1E293B] relative overflow-hidden">
          <div
            className={`absolute top-0 inset-x-0 h-1 ${
              myNet > 0 ? 'bg-[#10B981]' : myNet < 0 ? 'bg-[#FB7185]' : 'bg-[#64748B]'
            }`}
          />
          <CardContent className="p-4 sm:p-5 space-y-1">
            <span className="text-[11px] uppercase font-bold text-[#64748B] tracking-wider block">
              {myNet > 0 ? 'You Will Receive' : myNet < 0 ? 'You Need to Pay' : 'Your Status'}
            </span>
            <div
              className={`text-xl sm:text-2xl font-black tabular-nums ${
                myNet > 0 ? 'text-[#10B981]' : myNet < 0 ? 'text-[#FB7185]' : 'text-[#10B981]'
              }`}
            >
              {myNet > 0
                ? `+${formatCurrency(myNet)}`
                : myNet < 0
                ? formatCurrency(Math.abs(myNet))
                : 'Settled ✓'}
            </div>
            <p className="text-[11px] text-[#94A3B8]">
              {myNet > 0
                ? myToReceive.length > 0
                  ? `From ${myToReceive.map((d) => d.from?.name?.split(' ')[0]).join(', ')}`
                  : 'Owed to you by group'
                : myNet < 0
                ? myToPay.length > 0
                  ? `Pay to ${myToPay.map((d) => d.to?.name?.split(' ')[0]).join(', ')}`
                  : 'Pending payment'
                : 'You are completely settled'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Who Pays Whom + Recent Completed Settlements */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Pending Payments: Who Owes Whom */}
        <Card className="border-[#1E293B]">
          <CardHeader className="border-b border-[#1E293B] bg-[#0F172A]/50 py-3.5 px-4 sm:px-5">
            <CardTitle className="text-sm font-bold text-[#F1F5F9] flex items-center gap-2">
              <Receipt className="h-4 w-4 text-[#10B981]" />
              Pending Payments (Who Owes Whom)
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 space-y-2.5">
            {simplifiedDebts.length === 0 ? (
              <div className="p-5 rounded-xl bg-[#10B981]/5 border border-[#10B981]/20 text-center space-y-1">
                <CheckCircle2 className="h-6 w-6 text-[#10B981] mx-auto" />
                <p className="text-xs font-bold text-[#10B981]">All Settled Up!</p>
                <p className="text-[11px] text-[#94A3B8]">
                  No pending payments left in this group.
                </p>
              </div>
            ) : (
              simplifiedDebts.map((debt, idx) => {
                const fromUser = debt.from || {};
                const toUser = debt.to || {};
                const isFromYou = fromUser._id?.toString() === currentUserId;
                const isToYou = toUser._id?.toString() === currentUserId;

                return (
                  <div
                    key={idx}
                    className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                      isFromYou
                        ? 'bg-[#FB7185]/5 border-[#FB7185]/30'
                        : isToYou
                        ? 'bg-[#10B981]/5 border-[#10B981]/30'
                        : 'bg-[#0F172A] border-[#1E293B]'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs min-w-0 flex-wrap">
                      <span className="font-bold text-[#F1F5F9]">
                        {isFromYou ? 'You' : fromUser.name || 'Member'}
                      </span>
                      <span className="text-[#94A3B8] flex items-center gap-1">
                        {isFromYou ? 'owe' : 'owes'}
                        <ArrowRight className="h-3.5 w-3.5 text-[#2DD4BF]" />
                      </span>
                      <span className="font-bold text-[#F1F5F9]">
                        {isToYou ? 'You' : toUser.name || 'Member'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                      <span
                        className={`font-mono font-bold text-sm ${
                          isToYou ? 'text-[#10B981]' : isFromYou ? 'text-[#FB7185]' : 'text-[#F1F5F9]'
                        }`}
                      >
                        {formatCurrency(debt.amountPaise)}
                      </span>

                      {onOpenSettleModal && isFromYou ? (
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() =>
                            onOpenSettleModal({
                              payerId: fromUser._id,
                              payeeId: toUser._id,
                              amountPaise: debt.amountPaise,
                            })
                          }
                          className="text-[11px] h-7 px-2.5"
                        >
                          Pay & Settle
                        </Button>
                      ) : (
                        <span className="text-[10px] font-medium text-[#64748B] px-2 py-0.5 rounded-md bg-[#151F32] border border-[#1E293B]">
                          View only
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        {/* Completed Settlements (Shows when others paid/settled) */}
        <Card className="border-[#1E293B]">
          <CardHeader className="border-b border-[#1E293B] bg-[#0F172A]/50 py-3.5 px-4 sm:px-5 flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-bold text-[#F1F5F9] flex items-center gap-2">
              <Coins className="h-4 w-4 text-[#2DD4BF]" />
              Completed Settlements ({summary.settlementCount})
            </CardTitle>
            <span className="text-[11px] font-mono font-semibold text-[#2DD4BF]">
              Total: {formatCurrency(summary.totalSettledPaise)}
            </span>
          </CardHeader>
          <CardContent className="p-4 space-y-2.5">
            {recentSettlements.length === 0 ? (
              <div className="p-5 rounded-xl bg-[#0F172A] border border-[#1E293B] text-center space-y-1">
                <Coins className="h-6 w-6 text-[#64748B] mx-auto" />
                <p className="text-xs font-semibold text-[#94A3B8]">No settlements recorded yet</p>
                <p className="text-[11px] text-[#64748B]">
                  When someone pays back their share, it appears here right away.
                </p>
              </div>
            ) : (
              recentSettlements.map((s) => {
                const payer = s.payerId || {};
                const payee = s.payeeId || {};
                const isPayerYou = payer._id?.toString() === currentUserId;
                const isPayeeYou = payee._id?.toString() === currentUserId;

                return (
                  <div
                    key={s._id}
                    className="p-3 rounded-xl bg-[#0F172A] border border-[#1E293B] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs text-[#F1F5F9] flex items-center gap-1.5 flex-wrap">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981] shrink-0" />
                        <span className="font-bold">
                          {isPayerYou ? 'You' : payer.name || 'Member'}
                        </span>
                        <span className="text-[#94A3B8]">paid</span>
                        <span className="font-bold">
                          {isPayeeYou ? 'You' : payee.name || 'Member'}
                        </span>
                      </p>
                      <p className="text-[10px] text-[#64748B] pl-5">
                        via {s.paymentMethod || 'UPI'} ·{' '}
                        {new Date(s.settledAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                        })}
                      </p>
                    </div>
                    <span className="font-mono font-bold text-xs text-[#2DD4BF] shrink-0">
                      {formatCurrency(s.amountPaise)}
                    </span>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      {/* Member-by-Member Clear Breakdown */}
      <Card className="border-[#1E293B] overflow-hidden">
        <CardHeader className="border-b border-[#1E293B] bg-[#0F172A]/50 py-4 px-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base font-bold text-[#F1F5F9]">
              Member Spending & Balance Breakdown
            </CardTitle>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Net Paid = Bills Paid + Settlements Paid − Settlements Got Back. Compare Net Paid against Group Share to see pending balance.
            </p>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {balances.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#94A3B8]">
              No members found in this group.
            </div>
          ) : (
            <>
              {/* Mobile Cards (< md) */}
              <div className="block md:hidden divide-y divide-[#1E293B]">
                {balances.map((member) => {
                  const u = member.user || {};
                  const isYou = u._id?.toString() === currentUserId;
                  const net = member.netBalancePaise || 0;
                  const isCreditor = net > 0;
                  const isDebtor = net < 0;
                  const isSettled = net === 0;
                  const netPaidPaise =
                    (member.totalPaidPaise || 0) +
                    (member.settledPaidPaise || 0) -
                    (member.settledReceivedPaise || 0);

                  return (
                    <div
                      key={u._id || Math.random()}
                      className={`p-4 space-y-3 ${isYou ? 'bg-[#10B981]/5' : ''}`}
                    >
                      {/* Member Name + Final Balance */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {u.avatarUrl ? (
                            <img
                              src={u.avatarUrl}
                              alt={u.name}
                              className="h-9 w-9 rounded-full object-cover border border-[#1E293B] shrink-0"
                            />
                          ) : (
                            <div className="h-9 w-9 rounded-full bg-gradient-to-tr from-[#10B981]/20 to-[#2DD4BF]/10 border border-[#10B981]/30 flex items-center justify-center text-xs font-bold text-[#10B981] shrink-0">
                              {u.name?.charAt(0) || 'U'}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-[#F1F5F9] text-xs truncate">
                                {u.name || 'Member'}
                              </span>
                              {isYou && (
                                <span className="text-[10px] text-[#10B981] font-semibold shrink-0">
                                  (You)
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-[#64748B] truncate block">
                              {u.email}
                            </span>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span
                            className={`font-mono font-bold text-sm block ${
                              isCreditor
                                ? 'text-[#10B981]'
                                : isDebtor
                                ? 'text-[#FB7185]'
                                : 'text-[#10B981]'
                            }`}
                          >
                            {isCreditor
                              ? `+${formatCurrency(net)}`
                              : isDebtor
                              ? `-${formatCurrency(Math.abs(net))}`
                              : 'Settled ✓'}
                          </span>
                          <span className="text-[10px] text-[#64748B]">
                            {isCreditor ? 'Gets back' : isDebtor ? 'Needs to pay' : 'Balanced'}
                          </span>
                        </div>
                      </div>

                      {/* Clear 4-stat grid */}
                      <div className="grid grid-cols-2 gap-2 text-xs bg-[#0B1120] p-3 rounded-xl border border-[#1E293B]/70">
                        <div>
                          <span className="text-[10px] text-[#64748B] block uppercase font-medium">
                            Bills Paid
                          </span>
                          <span className="font-mono font-semibold text-[#F1F5F9] text-xs">
                            {formatCurrency(member.totalPaidPaise)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-[#64748B] block uppercase font-medium">
                            Settlements
                          </span>
                          <div className="text-xs font-mono">
                            {member.settledReceivedPaise > 0 ? (
                              <span className="text-[#2DD4BF] font-semibold">
                                -{formatCurrency(member.settledReceivedPaise)} got
                              </span>
                            ) : member.settledPaidPaise > 0 ? (
                              <span className="text-[#FBBF24] font-semibold">
                                +{formatCurrency(member.settledPaidPaise)} paid
                              </span>
                            ) : (
                              <span className="text-[#64748B]">—</span>
                            )}
                          </div>
                        </div>
                        <div>
                          <span className="text-[10px] text-[#64748B] block uppercase font-medium">
                            Final Net Paid
                          </span>
                          <span className="font-mono font-bold text-[#2DD4BF] text-xs">
                            {formatCurrency(netPaidPaise)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-[#64748B] block uppercase font-medium">
                            Group Share (Cost)
                          </span>
                          <span className="font-mono font-semibold text-[#F1F5F9] text-xs">
                            {formatCurrency(member.totalOwedPaise)}
                          </span>
                        </div>
                      </div>

                      {/* Status & Settle Button */}
                      <div className="flex items-center justify-between pt-0.5">
                        <div>
                          {isCreditor ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/30">
                              <ArrowDownLeft className="h-3 w-3" />
                              Receives {formatCurrency(member.amountToReceive)}
                            </span>
                          ) : isDebtor ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#FB7185]/15 text-[#FB7185] border border-[#FB7185]/30">
                              <ArrowUpRight className="h-3 w-3" />
                              Owes {formatCurrency(member.amountToPay)}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#10B981]/10 text-[#10B981] border border-[#10B981]/25">
                              <CheckCircle2 className="h-3 w-3" />
                              All Settled
                            </span>
                          )}
                        </div>

                        {onOpenSettleModal && isYou && isDebtor ? (
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => {
                              onOpenSettleModal(
                                myPrimaryDebt
                                  ? {
                                      payerId: currentUserId,
                                      payeeId: myPrimaryDebt.to?._id,
                                      amountPaise: myPrimaryDebt.amountPaise,
                                    }
                                  : { payerId: currentUserId, amountPaise: member.amountToPay }
                              );
                            }}
                            className="text-xs h-8 px-3"
                          >
                            Pay & Settle
                          </Button>
                        ) : !isSettled ? (
                          <span className="text-[10px] font-medium text-[#64748B]">
                            View only
                          </span>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Tablet & Desktop Table (>= md) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#0F172A] text-[#64748B] uppercase font-bold text-[10px] tracking-wider border-b border-[#1E293B]">
                    <tr>
                      <th className="px-6 py-3.5">Member</th>
                      <th className="px-4 py-3.5 text-right">Bills Paid</th>
                      <th className="px-4 py-3.5 text-right">Settlements</th>
                      <th className="px-4 py-3.5 text-right">Final Net Paid</th>
                      <th className="px-4 py-3.5 text-right">Group Share</th>
                      <th className="px-4 py-3.5 text-center">Remaining Status</th>
                      <th className="px-6 py-3.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E293B]">
                    {balances.map((member) => {
                      const u = member.user || {};
                      const isYou = u._id?.toString() === currentUserId;
                      const net = member.netBalancePaise || 0;
                      const isCreditor = net > 0;
                      const isDebtor = net < 0;
                      const isSettled = net === 0;
                      const netPaidPaise =
                        (member.totalPaidPaise || 0) +
                        (member.settledPaidPaise || 0) -
                        (member.settledReceivedPaise || 0);

                      return (
                        <tr
                          key={u._id || Math.random()}
                          className={`hover:bg-[#1A2744]/40 transition-colors ${
                            isYou ? 'bg-[#10B981]/5' : ''
                          }`}
                        >
                          {/* Member Identity */}
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              {u.avatarUrl ? (
                                <img
                                  src={u.avatarUrl}
                                  alt={u.name}
                                  className="h-9 w-9 rounded-full object-cover border border-[#1E293B]"
                                />
                              ) : (
                                <div className="h-9 w-9 rounded-full bg-gradient-to-tr from-[#10B981]/20 to-[#2DD4BF]/10 border border-[#10B981]/30 flex items-center justify-center text-xs font-bold text-[#10B981]">
                                  {u.name?.charAt(0) || 'U'}
                                </div>
                              )}
                              <div>
                                <div className="flex items-center gap-1.5">
                                  <span className="font-bold text-[#F1F5F9] text-xs">
                                    {u.name || 'Member'}
                                  </span>
                                  {isYou && (
                                    <span className="text-[10px] text-[#10B981] font-semibold">
                                      (You)
                                    </span>
                                  )}
                                </div>
                                <span className="text-[11px] text-[#64748B] block">
                                  {u.email}
                                </span>
                              </div>
                            </div>
                          </td>

                          {/* Bills Paid */}
                          <td className="px-4 py-4 text-right font-mono font-medium text-[#F1F5F9]">
                            {formatCurrency(member.totalPaidPaise)}
                          </td>

                          {/* Settlements Paid/Received */}
                          <td className="px-4 py-4 text-right">
                            {renderSettlementBadge(member)}
                          </td>

                          {/* Final Net Paid (Actual Out-of-Pocket) */}
                          <td className="px-4 py-4 text-right font-mono font-bold text-[#2DD4BF]">
                            {formatCurrency(netPaidPaise)}
                          </td>

                          {/* Share (Actual Expense in Group) */}
                          <td className="px-4 py-4 text-right font-mono font-medium text-[#F1F5F9]">
                            {formatCurrency(member.totalOwedPaise)}
                          </td>

                          {/* Remaining Status Badge */}
                          <td className="px-4 py-4 text-center">
                            {isCreditor ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/30">
                                <ArrowDownLeft className="h-3 w-3" />
                                Gets {formatCurrency(member.amountToReceive)}
                              </span>
                            ) : isDebtor ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#FB7185]/15 text-[#FB7185] border border-[#FB7185]/30">
                                <ArrowUpRight className="h-3 w-3" />
                                Owes {formatCurrency(member.amountToPay)}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#10B981]/10 text-[#10B981] border border-[#10B981]/25">
                                <CheckCircle2 className="h-3 w-3" />
                                Settled ✓
                              </span>
                            )}
                          </td>

                          {/* Settle Action (Only shown for logged-in user's own dues) */}
                          <td className="px-6 py-4 text-right">
                            {onOpenSettleModal && isYou && isDebtor ? (
                              <Button
                                size="sm"
                                variant="primary"
                                onClick={() => {
                                  onOpenSettleModal(
                                    myPrimaryDebt
                                      ? {
                                          payerId: currentUserId,
                                          payeeId: myPrimaryDebt.to?._id,
                                          amountPaise: myPrimaryDebt.amountPaise,
                                        }
                                      : { payerId: currentUserId, amountPaise: member.amountToPay }
                                  );
                                }}
                                className="text-[11px] py-1 px-2.5"
                              >
                                Pay & Settle
                              </Button>
                            ) : !isSettled ? (
                              <span className="text-[11px] text-[#64748B]">View only</span>
                            ) : (
                              <span className="text-[11px] text-[#64748B]">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
