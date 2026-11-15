import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ArrowRight,
  ShieldCheck,
  Check,
  ArrowUpRight,
  ArrowDownLeft,
  DollarSign,
  Sparkles,
} from 'lucide-react';
import { groupExpenseApi } from '../../api/groupExpenseApi';
import { formatCurrency } from '../../lib/formatCurrency';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/Card';
import Button from '../ui/Button';
import Badge from '../ui/Badge';

export default function GroupBalances({
  groupId,
  currentUserId,
  onOpenSettleModal,
}) {
  const queryClient = useQueryClient();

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

  const balances = balanceData?.data?.balances || [];
  const summary = balanceData?.data?.summary || {
    totalGroupSpendingPaise: 0,
    totalSettledPaise: 0,
    activeExpenseCount: 0,
    settlementCount: 0,
    memberCount: 0,
  };

  const handleRefresh = () => {
    refetch();
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[1, 2, 3].map((n) => (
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
            {error?.response?.data?.message || 'Unable to retrieve group financial balance state.'}
          </p>
          <Button size="sm" variant="secondary" onClick={handleRefresh}>
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  // Find current user's balance
  const myBalance = balances.find((b) => b.user?._id?.toString() === currentUserId);

  return (
    <div className="space-y-6">
      {/* Header and Refresh */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#F1F5F9] flex items-center gap-2">
            <Wallet className="h-5 w-5 text-[#10B981]" />
            Group Balances
          </h2>
          <p className="text-xs text-[#94A3B8]">
            Authoritative net balance standings calculated by the backend engine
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

          {onOpenSettleModal && (
            <Button
              size="sm"
              variant="primary"
              onClick={() => onOpenSettleModal()}
              className="text-xs shadow-md shadow-[#10B981]/15"
            >
              <Sparkles className="h-3.5 w-3.5 mr-1.5" />
              Settle Up
            </Button>
          )}
        </div>
      </div>

      {/* Summary Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Total Group Spending */}
        <Card className="border-[#1E293B] relative overflow-hidden">
          <div className="absolute top-0 inset-x-0 h-1 bg-[#10B981]" />
          <CardContent className="p-5 space-y-1">
            <span className="text-[11px] uppercase font-bold text-[#64748B] tracking-wider block">
              Total Group Expenses
            </span>
            <div className="text-2xl font-black text-[#F1F5F9] mt-1">
              {formatCurrency(summary.totalGroupSpendingPaise)}
            </div>
            <p className="text-[11px] text-[#94A3B8]">
              Across {summary.activeExpenseCount} logged active expense{summary.activeExpenseCount === 1 ? '' : 's'}
            </p>
          </CardContent>
        </Card>

        {/* Total Settled Payments */}
        <Card className="border-[#1E293B] relative overflow-hidden">
          <div className="absolute top-0 inset-x-0 h-1 bg-[#2DD4BF]" />
          <CardContent className="p-5 space-y-1">
            <span className="text-[11px] uppercase font-bold text-[#64748B] tracking-wider block">
              Total Settled Payments
            </span>
            <div className="text-2xl font-black text-[#2DD4BF] mt-1">
              {formatCurrency(summary.totalSettledPaise)}
            </div>
            <p className="text-[11px] text-[#94A3B8]">
              {summary.settlementCount} peer settlement{summary.settlementCount === 1 ? '' : 's'} recorded
            </p>
          </CardContent>
        </Card>

        {/* Your Net Standing */}
        <Card className="border-[#1E293B] relative overflow-hidden">
          <div
            className={`absolute top-0 inset-x-0 h-1 ${
              (myBalance?.netBalancePaise || 0) > 0
                ? 'bg-[#10B981]'
                : (myBalance?.netBalancePaise || 0) < 0
                ? 'bg-[#FB7185]'
                : 'bg-[#64748B]'
            }`}
          />
          <CardContent className="p-5 space-y-1">
            <span className="text-[11px] uppercase font-bold text-[#64748B] tracking-wider block">
              Your Personal Standing
            </span>
            <div
              className={`text-2xl font-black mt-1 ${
                (myBalance?.netBalancePaise || 0) > 0
                  ? 'text-[#10B981]'
                  : (myBalance?.netBalancePaise || 0) < 0
                  ? 'text-[#FB7185]'
                  : 'text-[#94A3B8]'
              }`}
            >
              {(myBalance?.netBalancePaise || 0) > 0
                ? `+${formatCurrency(myBalance.netBalancePaise)}`
                : (myBalance?.netBalancePaise || 0) < 0
                ? `-${formatCurrency(Math.abs(myBalance.netBalancePaise))}`
                : '₹0.00 (Settled)'}
            </div>
            <p className="text-[11px] text-[#94A3B8]">
              {(myBalance?.netBalancePaise || 0) > 0
                ? 'You are owed money by group members'
                : (myBalance?.netBalancePaise || 0) < 0
                ? 'You owe money to group members'
                : 'All your shares are currently settled'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Member Balances Table & Cards */}
      <Card className="border-[#1E293B] overflow-hidden">
        <CardHeader className="border-b border-[#1E293B] bg-[#0F172A]/50 py-4 px-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base font-bold text-[#F1F5F9]">
              Member Balances
            </CardTitle>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Breakdown of total paid, total share owed, and overall net standing
            </p>
          </div>
          <span className="text-[11px] text-[#64748B] font-mono self-start sm:self-auto">
            Zero-Sum Invariant Guaranteed
          </span>
        </CardHeader>

        <CardContent className="p-0">
          {balances.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#94A3B8]">
              No members found in this group.
            </div>
          ) : (
            <>
              {/* Mobile Member Balances Cards (< md) */}
              <div className="block md:hidden divide-y divide-[#1E293B]">
                {balances.map((member) => {
                  const u = member.user || {};
                  const isYou = u._id?.toString() === currentUserId;
                  const net = member.netBalancePaise || 0;
                  const isCreditor = net > 0;
                  const isDebtor = net < 0;
                  const isSettled = net === 0;

                  return (
                    <div
                      key={u._id || Math.random()}
                      className={`p-4 space-y-3 ${isYou ? 'bg-[#10B981]/5' : ''}`}
                    >
                      {/* Top Row: User Avatar/Name and Status/Net */}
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

                        {/* Net balance figure */}
                        <div className="text-right shrink-0">
                          <span
                            className={`font-mono font-bold text-sm block ${
                              isCreditor
                                ? 'text-[#10B981]'
                                : isDebtor
                                ? 'text-[#FB7185]'
                                : 'text-[#64748B]'
                            }`}
                          >
                            {isCreditor
                              ? `+${formatCurrency(net)}`
                              : isDebtor
                              ? `-${formatCurrency(Math.abs(net))}`
                              : '₹0.00'}
                          </span>
                          <span className="text-[10px] text-[#64748B]">Net</span>
                        </div>
                      </div>

                      {/* Stat Breakdown Grid */}
                      <div className="grid grid-cols-2 gap-2 text-xs bg-[#0B1120] p-2.5 rounded-xl border border-[#1E293B]/70">
                        <div>
                          <span className="text-[10px] text-[#64748B] block uppercase font-medium">Total Paid</span>
                          <span className="font-mono font-semibold text-[#F1F5F9] text-xs">
                            {formatCurrency(member.totalPaidPaise)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-[#64748B] block uppercase font-medium">Share Owed</span>
                          <span className="font-mono font-semibold text-[#94A3B8] text-xs">
                            {formatCurrency(member.totalOwedPaise)}
                          </span>
                        </div>
                      </div>

                      {/* Status & Settle Action */}
                      <div className="flex items-center justify-between pt-1">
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
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#64748B]/15 text-[#94A3B8] border border-[#64748B]/30">
                              <CheckCircle2 className="h-3 w-3 text-[#10B981]" />
                              Settled
                            </span>
                          )}
                        </div>

                        {onOpenSettleModal && !isSettled && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              if (isDebtor) {
                                onOpenSettleModal({ payerId: u._id, amountPaise: member.amountToPay });
                              } else {
                                onOpenSettleModal({ payeeId: u._id, amountPaise: member.amountToReceive });
                              }
                            }}
                            className="text-xs h-8 px-3"
                          >
                            Settle
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Tablet & Desktop Balances Table (>= md) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#0F172A] text-[#64748B] uppercase font-bold text-[10px] tracking-wider border-b border-[#1E293B]">
                    <tr>
                      <th className="px-6 py-3.5">Member</th>
                      <th className="px-4 py-3.5 text-right">Total Paid</th>
                      <th className="px-4 py-3.5 text-right">Share Owed</th>
                      <th className="px-4 py-3.5 text-right">Net Balance</th>
                      <th className="px-4 py-3.5 text-center">Status</th>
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

                          {/* Total Paid */}
                          <td className="px-4 py-4 text-right font-mono font-medium text-[#F1F5F9]">
                            {formatCurrency(member.totalPaidPaise)}
                          </td>

                          {/* Share Owed */}
                          <td className="px-4 py-4 text-right font-mono font-medium text-[#94A3B8]">
                            {formatCurrency(member.totalOwedPaise)}
                          </td>

                          {/* Net Balance */}
                          <td className="px-4 py-4 text-right">
                            <span
                              className={`font-mono font-bold text-sm ${
                                isCreditor
                                  ? 'text-[#10B981]'
                                  : isDebtor
                                  ? 'text-[#FB7185]'
                                  : 'text-[#64748B]'
                              }`}
                            >
                              {isCreditor
                                ? `+${formatCurrency(net)}`
                                : isDebtor
                                ? `-${formatCurrency(Math.abs(net))}`
                                : '₹0.00'}
                            </span>
                          </td>

                          {/* Status Badge */}
                          <td className="px-4 py-4 text-center">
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
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#64748B]/15 text-[#94A3B8] border border-[#64748B]/30">
                                <CheckCircle2 className="h-3 w-3 text-[#10B981]" />
                                Settled
                              </span>
                            )}
                          </td>

                          {/* Settle Action */}
                          <td className="px-6 py-4 text-right">
                            {onOpenSettleModal && !isSettled && (
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => {
                                  // If member owes, they are payer. If member is owed, they are payee.
                                  if (isDebtor) {
                                    onOpenSettleModal({ payerId: u._id, amountPaise: member.amountToPay });
                                  } else {
                                    onOpenSettleModal({ payeeId: u._id, amountPaise: member.amountToReceive });
                                  }
                                }}
                                className="text-[11px] py-1 px-2.5"
                              >
                                Settle
                              </Button>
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

