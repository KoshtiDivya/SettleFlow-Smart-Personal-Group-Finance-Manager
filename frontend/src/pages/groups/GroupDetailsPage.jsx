import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Users,
  Shield,
  ShieldCheck,
  Crown,
  Share2,
  Copy,
  Check,
  RefreshCw,
  Settings,
  ArrowLeft,
  Calendar,
  Wallet,
  Clock,
  UserPlus,
  UserMinus,
  LogOut,
  AlertTriangle,
  Sparkles,
  FileText,
  Trash2,
  Edit,
  Activity,
  ChevronLeft,
  ChevronRight,
  Receipt,
  Coins,
  Scale,
  RotateCcw,
  ArrowRight,
  TrendingUp,
  TrendingDown,
  CheckCircle2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../hooks/useAuth';
import { groupApi } from '../../api/groupApi';
import { groupExpenseApi } from '../../api/groupExpenseApi';
import { formatCurrency } from '../../lib/formatCurrency';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import ConfirmDialog from '../../components/personal/ConfirmDialog';
import GroupModal from '../../components/groups/GroupModal';
import TransferOwnershipModal from '../../components/groups/TransferOwnershipModal';
import GroupExpenses from '../../components/groups/GroupExpenses';
import GroupBalances from '../../components/groups/GroupBalances';
import DebtSummary from '../../components/groups/DebtSummary';
import GroupSettlements from '../../components/groups/GroupSettlements';
import SettlementModal from '../../components/groups/SettlementModal';
import ExpenseModal from '../../components/groups/ExpenseModal';

export default function GroupDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const currentUserId = user?._id?.toString() || '';

  // Active Tab: 'overview' | 'expenses' | 'balances' | 'debts' | 'settlements' | 'activity' | 'members' | 'settings'
  const [activeTab, setActiveTab] = useState('overview');

  // Activity Feed pagination
  const [activityPage, setActivityPage] = useState(1);

  // Modals & Confirmation States
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [settleModalConfig, setSettleModalConfig] = useState({ isOpen: false, initialData: null });
  const [copiedCode, setCopiedCode] = useState(false);

  // Confirm Dialog states
  const [confirmDialog, setConfirmDialog] = useState({
    isOpen: false,
    title: '',
    message: '',
    confirmLabel: '',
    isDestructive: true,
    action: null,
  });
  const [isActionLoading, setIsActionLoading] = useState(false);

  // 1. Fetch Group Details
  const {
    data: groupData,
    isLoading: isGroupLoading,
    isError: isGroupError,
    error: groupFetchError,
  } = useQuery({
    queryKey: ['group', id],
    queryFn: () => groupApi.getGroupById(id),
    retry: 1,
  });

  const group = groupData?.data?.group;
  const userRole = groupData?.data?.userRole || 'member';
  const isAdmin = userRole === 'admin';

  // 2. Fetch Group Members
  const {
    data: membersData,
    isLoading: isMembersLoading,
  } = useQuery({
    queryKey: ['group-members', id],
    queryFn: () => groupApi.getGroupMembers(id),
    enabled: Boolean(id),
  });

  const members = membersData?.data?.members || [];
  const currentMember = members.find((m) => m.isCurrentUser);

  // 3. Fetch Group Balance Overview for Hero & Header Badges
  const { data: balanceData } = useQuery({
    queryKey: ['group-balances', id],
    queryFn: () => groupExpenseApi.getGroupBalances(id),
    enabled: Boolean(id),
  });

  const balanceSummary = balanceData?.data?.summary || {
    totalGroupSpendingPaise: 0,
    totalSettledPaise: 0,
    activeExpenseCount: 0,
    settlementCount: 0,
  };
  const memberBalances = balanceData?.data?.balances || [];
  const simplifiedDebts = balanceData?.data?.simplifiedDebts || [];
  const myBalance = memberBalances.find((b) => b.user?._id?.toString() === currentUserId);

  const myBillsPaid = myBalance?.totalPaidPaise || 0;
  const mySettledPaid = myBalance?.settledPaidPaise || 0;
  const mySettledReceived = myBalance?.settledReceivedPaise || 0;
  const myFinalNetPaid = myBillsPaid + mySettledPaid - mySettledReceived;
  const myShare = myBalance?.totalOwedPaise || 0;
  const myNet = myBalance?.netBalancePaise || 0;
  const myPrimaryDebt = simplifiedDebts.find((d) => d.from?._id?.toString() === currentUserId);
  const hasAmountToPay = myNet < 0 || Boolean(myPrimaryDebt);

  // Fetch recent active settlements for Overview visibility
  const { data: recentSettlementsData } = useQuery({
    queryKey: ['group-settlements', id, 'overview'],
    queryFn: () =>
      groupExpenseApi.getGroupSettlements(id, {
        limit: 4,
        includeReversed: 'false',
      }),
    enabled: Boolean(id),
  });
  const recentSettlements = recentSettlementsData?.data?.settlements || [];

  // 4. Fetch Group Activity Logs
  const {
    data: activityData,
    isLoading: isActivityLoading,
  } = useQuery({
    queryKey: ['group-activity', id, activityPage],
    queryFn: () => groupExpenseApi.getGroupExpenses ? groupApi.getGroupActivityLogs(id, { page: activityPage, limit: 12 }) : null,
    enabled: Boolean(id) && activeTab === 'activity',
  });

  const activityLogs = activityData?.data?.logs || [];
  const activityPagination = activityData?.data?.pagination || {
    page: 1,
    totalPages: 1,
    total: 0,
  };

  // --- Handlers ---
  const handleCopyInviteCode = () => {
    if (!group?.inviteCode) return;
    navigator.clipboard.writeText(group.inviteCode);
    setCopiedCode(true);
    toast.success(`Invite code "${group.inviteCode}" copied to clipboard!`);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleShareInvite = async () => {
    if (!group?.inviteCode) return;
    const shareData = {
      title: `Join ${group.name} on SettleFlow`,
      text: `Join our group "${group.name}" on SettleFlow using invite code: ${group.inviteCode}`,
      url: window.location.origin + `/groups/join?code=${group.inviteCode}`,
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
        toast.success('Invitation link shared successfully!');
      } catch (err) {
        if (err.name !== 'AbortError') {
          handleCopyInviteCode();
        }
      }
    } else {
      handleCopyInviteCode();
    }
  };

  // Regenerate Invite Code (Admin Only)
  const promptRegenerateInviteCode = () => {
    setConfirmDialog({
      isOpen: true,
      title: 'Regenerate Invite Code?',
      message:
        'This will invalidate the current invitation code immediately. Any previously shared links will no longer allow new members to join.',
      confirmLabel: 'Regenerate Code',
      isDestructive: false,
      action: async () => {
        try {
          setIsActionLoading(true);
          const res = await groupApi.regenerateInviteCode(id);
          toast.success(`New invite code generated: ${res.data?.inviteCode}`);
          queryClient.invalidateQueries({ queryKey: ['group', id] });
          setConfirmDialog({ isOpen: false, title: '', message: '', action: null });
        } catch (err) {
          toast.error(err.response?.data?.message || 'Failed to regenerate code.');
        } finally {
          setIsActionLoading(false);
        }
      },
    });
  };

  // Role Promotion / Demotion (Admin Only)
  const handleToggleMemberRole = (member) => {
    const targetUserId = member.user?._id;
    const newRole = member.role === 'admin' ? 'member' : 'admin';

    setConfirmDialog({
      isOpen: true,
      title: newRole === 'admin' ? 'Promote to Admin?' : 'Demote to Member?',
      message:
        newRole === 'admin'
          ? `Grant administrator privileges to ${member.user?.name}? They will be able to edit settings and manage members.`
          : `Remove administrator privileges from ${member.user?.name}?`,
      confirmLabel: newRole === 'admin' ? 'Promote' : 'Demote',
      isDestructive: newRole === 'member',
      action: async () => {
        try {
          setIsActionLoading(true);
          await groupApi.updateMemberRole(id, targetUserId, newRole);
          toast.success(`${member.user?.name}'s role updated to ${newRole}.`);
          queryClient.invalidateQueries({ queryKey: ['group-members', id] });
          queryClient.invalidateQueries({ queryKey: ['group-activity', id] });
          setConfirmDialog({ isOpen: false, title: '', message: '', action: null });
        } catch (err) {
          toast.error(err.response?.data?.message || 'Failed to update member role.');
        } finally {
          setIsActionLoading(false);
        }
      },
    });
  };

  // Remove Member (Admin Only)
  const promptRemoveMember = (member) => {
    const targetUserId = member.user?._id;
    setConfirmDialog({
      isOpen: true,
      title: `Remove ${member.user?.name}?`,
      message: `Are you sure you want to remove ${member.user?.name} from "${group.name}"? They will lose access to all group activities.`,
      confirmLabel: 'Remove Member',
      isDestructive: true,
      action: async () => {
        try {
          setIsActionLoading(true);
          await groupApi.removeMember(id, targetUserId);
          toast.success(`${member.user?.name} has been removed from the group.`);
          queryClient.invalidateQueries({ queryKey: ['group', id] });
          queryClient.invalidateQueries({ queryKey: ['group-members', id] });
          queryClient.invalidateQueries({ queryKey: ['group-activity', id] });
          setConfirmDialog({ isOpen: false, title: '', message: '', action: null });
        } catch (err) {
          toast.error(err.response?.data?.message || 'Failed to remove member.');
        } finally {
          setIsActionLoading(false);
        }
      },
    });
  };

  // Leave Group (Any Member)
  const promptLeaveGroup = () => {
    const adminCount = members.filter((m) => m.role === 'admin').length;
    const isSoleAdmin = isAdmin && adminCount <= 1 && members.length > 1;

    if (isSoleAdmin) {
      toast.error(
        'You are the only administrator. Please promote another member to admin before leaving, or archive the group.'
      );
      return;
    }

    setConfirmDialog({
      isOpen: true,
      title: 'Leave Group?',
      message: `Are you sure you want to leave "${group.name}"? You will need a new invite code to rejoin.`,
      confirmLabel: 'Leave Group',
      isDestructive: true,
      action: async () => {
        try {
          setIsActionLoading(true);
          await groupApi.leaveGroup(id);
          toast.success(`You have left "${group.name}".`);
          queryClient.invalidateQueries({ queryKey: ['groups'] });
          navigate('/groups');
        } catch (err) {
          toast.error(err.response?.data?.message || 'Failed to leave group.');
        } finally {
          setIsActionLoading(false);
        }
      },
    });
  };

  // Archive Group (Admin Only)
  const promptArchiveGroup = () => {
    setConfirmDialog({
      isOpen: true,
      title: 'Archive Group?',
      message: `Archiving "${group.name}" will make it read-only and prevent new members from joining. You can safely restore or reference it anytime.`,
      confirmLabel: 'Archive Group',
      isDestructive: true,
      action: async () => {
        try {
          setIsActionLoading(true);
          await groupApi.deleteGroup(id, false);
          toast.success(`Group "${group.name}" archived successfully.`);
          queryClient.invalidateQueries({ queryKey: ['groups'] });
          navigate('/groups');
        } catch (err) {
          toast.error(err.response?.data?.message || 'Failed to archive group.');
        } finally {
          setIsActionLoading(false);
        }
      },
    });
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const formatTime = (dateStr) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return d.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  // Activity Icon Helper
  const getActivityIcon = (action) => {
    switch (action) {
      case 'EXPENSE_CREATED':
      case 'EXPENSE_ADDED':
        return <Receipt className="h-4 w-4 text-[#10B981]" />;
      case 'EXPENSE_UPDATED':
        return <Edit className="h-4 w-4 text-[#2DD4BF]" />;
      case 'EXPENSE_DELETED':
        return <Trash2 className="h-4 w-4 text-[#FB7185]" />;
      case 'SETTLEMENT_RECORDED':
      case 'SETTLED':
        return <Coins className="h-4 w-4 text-[#10B981]" />;
      case 'SETTLEMENT_REVERSED':
        return <RotateCcw className="h-4 w-4 text-[#FB7185]" />;
      case 'GROUP_CREATED':
        return <Sparkles className="h-4 w-4 text-[#10B981]" />;
      case 'MEMBER_JOINED':
        return <UserPlus className="h-4 w-4 text-[#2DD4BF]" />;
      case 'MEMBER_REMOVED':
        return <UserMinus className="h-4 w-4 text-[#FB7185]" />;
      case 'MEMBER_LEFT':
        return <LogOut className="h-4 w-4 text-[#FBBF24]" />;
      case 'ROLE_UPDATED':
        return <ShieldCheck className="h-4 w-4 text-[#10B981]" />;
      case 'ADMIN_TRANSFERRED':
        return <Crown className="h-4 w-4 text-[#FBBF24]" />;
      case 'INVITE_CODE_REGENERATED':
        return <RefreshCw className="h-4 w-4 text-[#2DD4BF]" />;
      case 'BUDGET_UPDATED':
        return <Wallet className="h-4 w-4 text-[#10B981]" />;
      default:
        return <Activity className="h-4 w-4 text-[#94A3B8]" />;
    }
  };

  if (isGroupLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-40 bg-[#1E293B] rounded-lg" />
        <div className="h-48 rounded-2xl bg-[#151F32]/50 border border-[#1E293B]" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 rounded-2xl bg-[#151F32]/50 border border-[#1E293B]" />
          ))}
        </div>
      </div>
    );
  }

  if (isGroupError || !group) {
    const errorMsg =
      groupFetchError?.response?.data?.message || 'Failed to load group details.';
    return (
      <div className="max-w-md mx-auto text-center py-12 space-y-4">
        <div className="h-16 w-16 mx-auto rounded-2xl bg-[#FB7185]/10 border border-[#FB7185]/30 flex items-center justify-center text-[#FB7185]">
          <AlertTriangle className="h-8 w-8" />
        </div>
        <h3 className="text-lg font-bold text-[#F1F5F9]">{errorMsg}</h3>
        <p className="text-xs text-[#94A3B8]">
          You may not be a member of this group, or it may have been archived.
        </p>
        <Button size="sm" variant="primary" onClick={() => navigate('/groups')}>
          Back to Groups
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb & Actions Bar */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => navigate('/groups')}
          className="flex items-center gap-2 text-xs font-semibold text-[#94A3B8] hover:text-[#10B981] transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Groups
        </button>

        {/* Header Actions */}
        <div className="flex items-center gap-2">
          {isAdmin && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setIsEditModalOpen(true)}
              className="text-xs"
            >
              <Settings className="h-3.5 w-3.5 mr-1.5" />
              Settings
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            onClick={promptLeaveGroup}
            className="text-xs text-[#FB7185] hover:bg-[#FB7185]/15"
          >
            <LogOut className="h-3.5 w-3.5 mr-1.5" />
            Leave Group
          </Button>
        </div>
      </div>

      {/* Main Hero Header Card */}
      <Card className="overflow-hidden border-[#1E293B] relative">
        <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-[#10B981] via-[#2DD4BF] to-[#0EA5E9]" />
        <CardContent className="p-6 md:p-8 space-y-6">
          <div className="flex flex-col xl:flex-row items-start xl:items-center justify-between gap-6">
            {/* Avatar & Title Info */}
            <div className="flex items-center gap-4 min-w-0 flex-1">
              {group.avatarUrl ? (
                <img
                  src={group.avatarUrl}
                  alt={group.name}
                  className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl object-cover border-2 border-[#10B981]/50 shadow-xl shadow-black/40 shrink-0"
                />
              ) : (
                <div className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl bg-gradient-to-tr from-[#10B981]/25 to-[#2DD4BF]/20 border-2 border-[#10B981]/40 flex items-center justify-center text-2xl font-black text-[#10B981] shrink-0 shadow-lg">
                  {group.name?.charAt(0).toUpperCase()}
                </div>
              )}

              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl sm:text-2xl md:text-3xl font-black text-[#F1F5F9] tracking-tight break-words">
                    {group.name}
                  </h1>
                  <Badge variant="teal">{group.category}</Badge>
                  {isAdmin ? (
                    <Badge variant="amber">
                      <ShieldCheck className="h-3 w-3 mr-1" />
                      Admin
                    </Badge>
                  ) : (
                    <Badge variant="default">Member</Badge>
                  )}
                </div>

                <p className="text-xs text-[#94A3B8] max-w-xl leading-relaxed">
                  {group.description || (
                    <span className="italic text-[#64748B]">No description provided</span>
                  )}
                </p>

                <div className="flex flex-wrap items-center gap-3 text-xs text-[#64748B] pt-1">
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 text-[#10B981]" />
                    Created {formatDate(group.createdAt)}
                  </span>
                  {group.createdBy?.name && (
                    <>
                      <span>•</span>
                      <span>By {group.createdBy.name}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Quick Invitation Pill Card */}
            <div className="w-full sm:w-auto shrink-0 p-4 rounded-xl bg-[#0F172A] border border-[#1E293B] space-y-2">
              <div className="text-[11px] font-semibold text-[#94A3B8] uppercase tracking-wider">
                Invitation Code
              </div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-mono font-bold tracking-widest text-[#10B981] bg-[#151F32] px-3 py-1 rounded-lg border border-[#1E293B]">
                  {group.inviteCode}
                </span>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={handleCopyInviteCode}
                  title="Copy Code"
                  className="px-2.5"
                >
                  {copiedCode ? (
                    <Check className="h-4 w-4 text-[#10B981]" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={handleShareInvite}
                  title="Share Invite"
                  className="px-2.5"
                >
                  <Share2 className="h-4 w-4" />
                </Button>
                {isAdmin && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={promptRegenerateInviteCode}
                    title="Regenerate Code"
                    className="px-2.5 hover:text-[#2DD4BF]"
                  >
                    <RefreshCw className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* Quick Metrics Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t border-[#1E293B]/70">
            <div className="p-3.5 rounded-xl bg-[#0F172A]/80 border border-[#1E293B]">
              <span className="text-[10px] uppercase font-bold text-[#64748B] tracking-wider block">
                Total Group Spend
              </span>
              <div className="flex items-center gap-2 mt-1">
                <Receipt className="h-4 w-4 text-[#10B981]" />
                <span className="text-base sm:text-lg font-black text-[#F1F5F9]">
                  {formatCurrency(balanceSummary.totalGroupSpendingPaise)}
                </span>
              </div>
              <span className="text-[10px] text-[#64748B] block mt-0.5">
                {balanceSummary.activeExpenseCount || 0} expense{balanceSummary.activeExpenseCount === 1 ? '' : 's'}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-[#0F172A]/80 border border-[#1E293B]">
              <span className="text-[10px] uppercase font-bold text-[#64748B] tracking-wider block">
                Your Net Paid
              </span>
              <div className="flex items-center gap-2 mt-1">
                <Wallet className="h-4 w-4 text-[#2DD4BF]" />
                <span className="text-base sm:text-lg font-black text-[#2DD4BF]">
                  {formatCurrency(myFinalNetPaid)}
                </span>
              </div>
              <span className="text-[10px] text-[#94A3B8] block mt-0.5 truncate">
                {mySettledReceived > 0
                  ? `Bills ${formatCurrency(myBillsPaid)} · Got ${formatCurrency(mySettledReceived)}`
                  : mySettledPaid > 0
                  ? `Bills ${formatCurrency(myBillsPaid)} + ${formatCurrency(mySettledPaid)} settled`
                  : `Share: ${formatCurrency(myShare)}`}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-[#0F172A]/80 border border-[#1E293B]">
              <span className="text-[10px] uppercase font-bold text-[#64748B] tracking-wider block">
                {myNet > 0 ? 'To Receive' : myNet < 0 ? 'To Pay' : 'Pending Balance'}
              </span>
              <div className="flex items-center gap-2 mt-1">
                <Scale className="h-4 w-4 text-[#2DD4BF]" />
                <span
                  className={`text-sm sm:text-base font-bold ${
                    myNet > 0
                      ? 'text-[#10B981]'
                      : myNet < 0
                      ? 'text-[#FB7185]'
                      : 'text-[#10B981]'
                  }`}
                >
                  {myNet > 0
                    ? `+${formatCurrency(myNet)}`
                    : myNet < 0
                    ? `-${formatCurrency(Math.abs(myNet))}`
                    : 'Settled ✓'}
                </span>
              </div>
              <span className="text-[10px] text-[#94A3B8] block mt-0.5 truncate">
                Your share: {formatCurrency(myShare)}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-[#0F172A]/80 border border-[#1E293B]">
              <span className="text-[10px] uppercase font-bold text-[#64748B] tracking-wider block">
                Members & Budget
              </span>
              <div className="flex items-center gap-2 mt-1">
                <Users className="h-4 w-4 text-[#10B981]" />
                <span className="text-base font-bold text-[#F1F5F9]">
                  {members.length || group.members?.length || 1} Members
                </span>
              </div>
              <span className="text-[10px] text-[#94A3B8] block mt-0.5 truncate">
                Budget: {group.monthlyBudgetPaise ? formatCurrency(group.monthlyBudgetPaise) : 'Not set'}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Navigation Tabs Bar */}
      <div className="flex items-center gap-1.5 border-b border-[#1E293B] pb-1 overflow-x-auto no-scrollbar">
        <button
          onClick={() => setActiveTab('overview')}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'overview'
              ? 'bg-[#10B981]/20 text-[#10B981] border border-[#10B981]/40 shadow-xs'
              : 'text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#151F32]'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          Overview
        </button>

        <button
          onClick={() => setActiveTab('expenses')}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'expenses'
              ? 'bg-[#10B981]/20 text-[#10B981] border border-[#10B981]/40 shadow-xs'
              : 'text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#151F32]'
          }`}
        >
          <Receipt className="h-3.5 w-3.5" />
          Expenses ({balanceSummary.activeExpenseCount || 0})
        </button>

        <button
          onClick={() => setActiveTab('balances')}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'balances'
              ? 'bg-[#10B981]/20 text-[#10B981] border border-[#10B981]/40 shadow-xs'
              : 'text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#151F32]'
          }`}
        >
          <Wallet className="h-3.5 w-3.5" />
          Balances
        </button>

        <button
          onClick={() => setActiveTab('debts')}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'debts'
              ? 'bg-[#10B981]/20 text-[#10B981] border border-[#10B981]/40 shadow-xs'
              : 'text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#151F32]'
          }`}
        >
          <Scale className="h-3.5 w-3.5" />
          Simplified Debts
        </button>

        <button
          onClick={() => setActiveTab('settlements')}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'settlements'
              ? 'bg-[#10B981]/20 text-[#10B981] border border-[#10B981]/40 shadow-xs'
              : 'text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#151F32]'
          }`}
        >
          <Coins className="h-3.5 w-3.5" />
          Settlements ({balanceSummary.settlementCount || 0})
        </button>

        <button
          onClick={() => setActiveTab('activity')}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'activity'
              ? 'bg-[#10B981]/20 text-[#10B981] border border-[#10B981]/40 shadow-xs'
              : 'text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#151F32]'
          }`}
        >
          <Clock className="h-3.5 w-3.5" />
          Activity
        </button>

        <button
          onClick={() => setActiveTab('members')}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'members'
              ? 'bg-[#10B981]/20 text-[#10B981] border border-[#10B981]/40 shadow-xs'
              : 'text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#151F32]'
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          Members ({members.length})
        </button>

        {isAdmin && (
          <button
            onClick={() => setActiveTab('settings')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
              activeTab === 'settings'
                ? 'bg-[#10B981]/20 text-[#10B981] border border-[#10B981]/40 shadow-xs'
                : 'text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#151F32]'
            }`}
          >
            <Settings className="h-3.5 w-3.5" />
            Settings
          </button>
        )}
      </div>

      {/* --- TAB CONTENT 1: OVERVIEW --- */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: Quick Ledger Actions & About */}
          <div className="lg:col-span-2 space-y-6">
            {/* Quick Ledger Action Card */}
            <Card className="border-[#1E293B] bg-gradient-to-br from-[#151F32] to-[#0F172A]">
              <CardContent className="p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="text-base font-bold text-[#F1F5F9]">
                      Group Ledger & Splitting
                    </h3>
                    <p className="text-xs text-[#94A3B8] max-w-md">
                      Log shared group expenses with equal, exact, or percentage splits. SettleFlow
                      tracks who paid, calculates each member's exact share, and suggests minimum repayment transfers.
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5 w-full sm:w-auto">
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => setIsExpenseModalOpen(true)}
                      className="flex-1 sm:flex-none text-xs h-10 sm:h-9"
                    >
                      <Receipt className="h-3.5 w-3.5 mr-1.5" />
                      Add Expense
                    </Button>
                    {hasAmountToPay && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          setSettleModalConfig({
                            isOpen: true,
                            initialData: myPrimaryDebt
                              ? {
                                  payerId: currentUserId,
                                  payeeId: myPrimaryDebt.to?._id,
                                  amountPaise: myPrimaryDebt.amountPaise,
                                }
                              : { payerId: currentUserId, amountPaise: Math.abs(myNet) },
                          })
                        }
                        className="flex-1 sm:flex-none text-xs h-10 sm:h-9"
                      >
                        <Coins className="h-3.5 w-3.5 mr-1.5" />
                        Settle Up
                      </Button>
                    )}
                  </div>
                </div>

                {/* Ledger Quick Stats Progress */}
                <div className="pt-4 border-t border-[#1E293B] grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                  <div className="p-3 rounded-xl bg-[#0F172A] border border-[#1E293B]">
                    <span className="text-[10px] text-[#64748B] uppercase font-bold block">
                      Total Group Spend
                    </span>
                    <span className="text-sm font-bold text-[#F1F5F9] mt-0.5 block">
                      {formatCurrency(balanceSummary.totalGroupSpendingPaise)}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-[#0F172A] border border-[#1E293B]">
                    <span className="text-[10px] text-[#64748B] uppercase font-bold block">
                      Your Final Paid
                    </span>
                    <span className="text-sm font-bold text-[#2DD4BF] mt-0.5 block">
                      {formatCurrency(myFinalNetPaid)}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-[#0F172A] border border-[#1E293B]">
                    <span className="text-[10px] text-[#64748B] uppercase font-bold block">
                      Your Share
                    </span>
                    <span className="text-sm font-bold text-[#F1F5F9] mt-0.5 block">
                      {formatCurrency(myShare)}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-[#0F172A] border border-[#1E293B]">
                    <span className="text-[10px] text-[#64748B] uppercase font-bold block">
                      {myNet > 0 ? 'You Get Back' : myNet < 0 ? 'You Need to Pay' : 'Status'}
                    </span>
                    <span
                      className={`text-sm font-bold mt-0.5 block ${
                        myNet > 0
                          ? 'text-[#10B981]'
                          : myNet < 0
                          ? 'text-[#FB7185]'
                          : 'text-[#10B981]'
                      }`}
                    >
                      {myNet > 0
                        ? `+${formatCurrency(myNet)}`
                        : myNet < 0
                        ? formatCurrency(Math.abs(myNet))
                        : 'Settled ✓'}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Clear Summary: Who Pays Whom & Member Spending */}
            <Card className="border-[#1E293B]">
              <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3 border-b border-[#1E293B]">
                <div>
                  <CardTitle className="text-base">Who Owes Whom & Member Spend</CardTitle>
                  <p className="text-xs text-[#94A3B8] mt-0.5">
                    Easy breakdown of pending payments, completed settlements, and each member&apos;s share
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setActiveTab('balances')}
                  className="text-xs text-[#10B981] shrink-0"
                >
                  Full Ledger
                </Button>
              </CardHeader>
              <CardContent className="pt-4 space-y-5">
                {/* 1. Pending Payments */}
                <div className="space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] block">
                    Pending Payments
                  </span>
                  {simplifiedDebts.length === 0 ? (
                    <div className="p-3.5 rounded-xl bg-[#10B981]/5 border border-[#10B981]/20 flex items-center gap-2.5 text-xs text-[#10B981] font-semibold">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>All settled! Nobody owes anything right now.</span>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {simplifiedDebts.map((debt, idx) => {
                        const fromUser = debt.from || {};
                        const toUser = debt.to || {};
                        const isFromYou = fromUser._id?.toString() === currentUserId;
                        const isToYou = toUser._id?.toString() === currentUserId;

                        return (
                          <div
                            key={idx}
                            className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                              isFromYou
                                ? 'bg-[#FB7185]/5 border-[#FB7185]/30'
                                : isToYou
                                ? 'bg-[#10B981]/5 border-[#10B981]/30'
                                : 'bg-[#0F172A] border-[#1E293B]'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 text-xs flex-wrap">
                              <span className="font-bold text-[#F1F5F9]">
                                {isFromYou ? 'You' : fromUser.name || 'Member'}
                              </span>
                              <span className="text-[#94A3B8]">
                                {isFromYou ? 'need to pay' : 'needs to pay'}
                              </span>
                              <span
                                className={`font-mono font-bold ${
                                  isToYou ? 'text-[#10B981]' : isFromYou ? 'text-[#FB7185]' : 'text-[#F1F5F9]'
                                }`}
                              >
                                {formatCurrency(debt.amountPaise)}
                              </span>
                              <span className="text-[#94A3B8]">to</span>
                              <span className="font-bold text-[#F1F5F9]">
                                {isToYou ? 'You' : toUser.name || 'Member'}
                              </span>
                            </div>

                            {isFromYou ? (
                              <Button
                                size="sm"
                                variant="primary"
                                onClick={() =>
                                  setSettleModalConfig({
                                    isOpen: true,
                                    initialData: {
                                      payerId: fromUser._id,
                                      payeeId: toUser._id,
                                      amountPaise: debt.amountPaise,
                                    },
                                  })
                                }
                                className="text-[11px] h-7 px-2.5 self-end sm:self-auto"
                              >
                                Pay & Settle
                              </Button>
                            ) : (
                              <span className="text-[10px] font-medium text-[#64748B] px-2 py-0.5 rounded-md bg-[#151F32] border border-[#1E293B] self-end sm:self-auto">
                                View only
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* 2. Recent Completed Settlements (so you see if a friend settled!) */}
                {recentSettlements.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-[#1E293B]/60">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                        Already Settled Payments
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveTab('settlements')}
                        className="text-[11px] text-[#2DD4BF] hover:underline cursor-pointer"
                      >
                        View all ({balanceSummary.settlementCount})
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {recentSettlements.map((s) => {
                        const payer = s.payerId || {};
                        const payee = s.payeeId || {};
                        const isPayerYou = payer._id?.toString() === currentUserId;
                        const isPayeeYou = payee._id?.toString() === currentUserId;
                        return (
                          <div
                            key={s._id}
                            className="p-2.5 rounded-xl bg-[#0F172A] border border-[#1E293B] flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0 truncate">
                              <span className="font-semibold text-[#F1F5F9]">
                                {isPayerYou ? 'You' : payer.name?.split(' ')[0] || 'Member'}
                              </span>
                              <span className="text-[#94A3B8]"> paid </span>
                              <span className="font-semibold text-[#F1F5F9]">
                                {isPayeeYou ? 'You' : payee.name?.split(' ')[0] || 'Member'}
                              </span>
                            </div>
                            <span className="font-mono font-bold text-[#2DD4BF] shrink-0">
                              {formatCurrency(s.amountPaise)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 3. Member-wise Net Paid & Share */}
                {memberBalances.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-[#1E293B]/60">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] block">
                      Each Member&apos;s Spending & Share
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {memberBalances.map((mb) => {
                        const u = mb.user || {};
                        const isYou = u._id?.toString() === currentUserId;
                        const netPaid =
                          (mb.totalPaidPaise || 0) +
                          (mb.settledPaidPaise || 0) -
                          (mb.settledReceivedPaise || 0);
                        const net = mb.netBalancePaise || 0;

                        return (
                          <div
                            key={u._id || Math.random()}
                            className={`p-3 rounded-xl border ${
                              isYou
                                ? 'bg-[#10B981]/5 border-[#10B981]/25'
                                : 'bg-[#0F172A] border-[#1E293B]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                              <span className="text-xs font-bold text-[#F1F5F9] truncate">
                                {u.name || 'Member'} {isYou ? '(You)' : ''}
                              </span>
                              <span
                                className={`text-[11px] font-mono font-bold shrink-0 ${
                                  net > 0
                                    ? 'text-[#10B981]'
                                    : net < 0
                                    ? 'text-[#FB7185]'
                                    : 'text-[#10B981]'
                                }`}
                              >
                                {net > 0
                                  ? `Gets ${formatCurrency(net)}`
                                  : net < 0
                                  ? `Owes ${formatCurrency(Math.abs(net))}`
                                  : 'Settled ✓'}
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
                              <span>
                                Net Paid:{' '}
                                <strong className="text-[#2DD4BF] font-mono">
                                  {formatCurrency(netPaid)}
                                </strong>
                              </span>
                              <span>
                                Share:{' '}
                                <strong className="text-[#F1F5F9] font-mono">
                                  {formatCurrency(mb.totalOwedPaise)}
                                </strong>
                              </span>
                            </div>
                            {(mb.settledReceivedPaise > 0 || mb.settledPaidPaise > 0) && (
                              <p className="text-[10px] text-[#64748B] mt-1">
                                Bills {formatCurrency(mb.totalPaidPaise)}
                                {mb.settledReceivedPaise > 0 &&
                                  ` · Got ${formatCurrency(mb.settledReceivedPaise)} back`}
                                {mb.settledPaidPaise > 0 &&
                                  ` · Paid ${formatCurrency(mb.settledPaidPaise)} settle`}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* About & Ground Rules */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">About & Ground Rules</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-[#F1F5F9] leading-relaxed">
                  {group.description ||
                    'Welcome to your group ledger. Shared expenses and peer repayments logged here are automatically balanced by SettleFlow.'}
                </p>

                <div className="p-4 rounded-xl bg-[#0F172A] border border-[#1E293B] flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-[#F1F5F9]">
                      Invite Friends & Flatmates
                    </h4>
                    <p className="text-[11px] text-[#94A3B8] mt-0.5">
                      Share the 8-character invitation code with others so they can join this group.
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={handleShareInvite}
                    className="text-xs"
                  >
                    <Share2 className="h-3.5 w-3.5 mr-1.5" />
                    Share Code
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Quick Members Preview Card */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base">Group Members</CardTitle>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setActiveTab('members')}
                  className="text-xs text-[#10B981]"
                >
                  View All ({members.length})
                </Button>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {members.slice(0, 6).map((m) => (
                    <div
                      key={m.user?._id || Math.random()}
                      className="flex items-center gap-3 p-3 rounded-xl bg-[#0F172A] border border-[#1E293B]"
                    >
                      {m.user?.avatarUrl ? (
                        <img
                          src={m.user.avatarUrl}
                          alt={m.user.name}
                          className="h-10 w-10 rounded-full object-cover border border-[#10B981]/40 shrink-0"
                        />
                      ) : (
                        <div className="h-10 w-10 rounded-full bg-gradient-to-tr from-[#10B981]/20 to-[#2DD4BF]/10 border border-[#10B981]/30 flex items-center justify-center text-xs font-bold text-[#10B981] shrink-0">
                          {m.user?.name ? m.user.name.charAt(0).toUpperCase() : 'U'}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs font-bold text-[#F1F5F9] truncate">
                            {m.user?.name || 'Member'}
                          </p>
                          {m.isCurrentUser && (
                            <span className="text-[10px] text-[#10B981] font-semibold">
                              (You)
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#94A3B8] truncate">
                          {m.user?.email}
                        </p>
                      </div>
                      {m.role === 'admin' ? (
                        <Badge variant="amber" className="text-[10px] py-0">
                          Admin
                        </Badge>
                      ) : (
                        <Badge variant="default" className="text-[10px] py-0">
                          Member
                        </Badge>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right Column: Fast Shortcuts & Tabs Preview */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Quick Access</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <button
                  onClick={() => setActiveTab('expenses')}
                  className="w-full p-3.5 rounded-xl bg-[#0F172A] border border-[#1E293B] hover:border-[#10B981]/50 flex items-center justify-between text-left transition-all cursor-pointer group"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-[#10B981]/15 text-[#10B981] group-hover:scale-105 transition-transform">
                      <Receipt className="h-4 w-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-[#F1F5F9]">Expenses List</h4>
                      <p className="text-[11px] text-[#94A3B8]">
                        View all {balanceSummary.activeExpenseCount} logged expenses
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-[#64748B] group-hover:text-[#10B981] group-hover:translate-x-0.5 transition-all" />
                </button>

                <button
                  onClick={() => setActiveTab('balances')}
                  className="w-full p-3.5 rounded-xl bg-[#0F172A] border border-[#1E293B] hover:border-[#10B981]/50 flex items-center justify-between text-left transition-all cursor-pointer group"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-[#2DD4BF]/15 text-[#2DD4BF] group-hover:scale-105 transition-transform">
                      <Wallet className="h-4 w-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-[#F1F5F9]">Balances Dashboard</h4>
                      <p className="text-[11px] text-[#94A3B8]">
                        Check member standing and who owes who
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-[#64748B] group-hover:text-[#2DD4BF] group-hover:translate-x-0.5 transition-all" />
                </button>

                <button
                  onClick={() => setActiveTab('debts')}
                  className="w-full p-3.5 rounded-xl bg-[#0F172A] border border-[#1E293B] hover:border-[#10B981]/50 flex items-center justify-between text-left transition-all cursor-pointer group"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-[#FBBF24]/15 text-[#FBBF24] group-hover:scale-105 transition-transform">
                      <Scale className="h-4 w-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-[#F1F5F9]">Simplified Debts</h4>
                      <p className="text-[11px] text-[#94A3B8]">
                        Fewest payments to settle everyone
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-[#64748B] group-hover:text-[#FBBF24] group-hover:translate-x-0.5 transition-all" />
                </button>

                <button
                  onClick={() => setActiveTab('settlements')}
                  className="w-full p-3.5 rounded-xl bg-[#0F172A] border border-[#1E293B] hover:border-[#10B981]/50 flex items-center justify-between text-left transition-all cursor-pointer group"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-[#10B981]/15 text-[#10B981] group-hover:scale-105 transition-transform">
                      <Coins className="h-4 w-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-[#F1F5F9]">Settlement History</h4>
                      <p className="text-[11px] text-[#94A3B8]">
                        {balanceSummary.settlementCount} peer payments recorded
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-[#64748B] group-hover:text-[#10B981] group-hover:translate-x-0.5 transition-all" />
                </button>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* --- TAB CONTENT 2: EXPENSES --- */}
      {activeTab === 'expenses' && (
        <GroupExpenses
          groupId={id}
          members={members}
          currentUserId={currentUserId}
          isAdmin={isAdmin}
        />
      )}

      {/* --- TAB CONTENT 3: BALANCES --- */}
      {activeTab === 'balances' && (
        <GroupBalances
          groupId={id}
          currentUserId={currentUserId}
          onOpenSettleModal={(data) => setSettleModalConfig({ isOpen: true, initialData: data })}
        />
      )}

      {/* --- TAB CONTENT 4: SIMPLIFIED DEBTS --- */}
      {activeTab === 'debts' && (
        <DebtSummary
          groupId={id}
          currentUserId={currentUserId}
          onRecordSettlement={(data) => setSettleModalConfig({ isOpen: true, initialData: data })}
        />
      )}

      {/* --- TAB CONTENT 5: SETTLEMENTS --- */}
      {activeTab === 'settlements' && (
        <GroupSettlements
          groupId={id}
          members={members}
          currentUserId={currentUserId}
          isAdmin={isAdmin}
          canSettle={hasAmountToPay}
          onOpenRecordModal={() =>
            setSettleModalConfig({
              isOpen: true,
              initialData: myPrimaryDebt
                ? {
                    payerId: currentUserId,
                    payeeId: myPrimaryDebt.to?._id,
                    amountPaise: myPrimaryDebt.amountPaise,
                  }
                : { payerId: currentUserId },
            })
          }
        />
      )}

      {/* --- TAB CONTENT 6: ACTIVITY FEED --- */}
      {activeTab === 'activity' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-bold text-[#F1F5F9]">
              Group Audit Trail & Activity Feed
            </CardTitle>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Immutable chronological log of expenses, settlements, and member changes
            </p>
          </CardHeader>
          <CardContent className="p-0">
            {isActivityLoading ? (
              <div className="p-8 text-center text-xs text-[#94A3B8]">
                Loading activity logs...
              </div>
            ) : activityLogs.length === 0 ? (
              <div className="p-12 text-center text-xs text-[#64748B]">
                No recorded activity for this group yet.
              </div>
            ) : (
              <div className="divide-y divide-[#1E293B]">
                {activityLogs.map((log) => {
                  const actor = log.actorId || {};
                  return (
                    <div
                      key={log._id || Math.random()}
                      className="p-4 md:p-5 flex items-start gap-4 hover:bg-[#0F172A]/40 transition-colors"
                    >
                      <div className="p-2.5 rounded-xl bg-[#0F172A] border border-[#1E293B] shrink-0 mt-0.5">
                        {getActivityIcon(log.action)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-bold text-[#F1F5F9]">
                            {log.summary}
                          </p>
                          <span className="text-[11px] text-[#64748B]">
                            {formatDate(log.createdAt)} at {formatTime(log.createdAt)}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#94A3B8] mt-1">
                          {actor.name && (
                            <span className="flex items-center gap-1">
                              <span>Actor:</span>
                              <strong className="text-[#10B981]">{actor.name}</strong>
                            </span>
                          )}
                          <Badge variant="default" className="text-[9px] py-0 px-1.5">
                            {log.action}
                          </Badge>
                          {log.metadata?.amountPaise && (
                            <span className="font-mono text-[#2DD4BF] font-semibold">
                              {formatCurrency(log.metadata.amountPaise)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Pagination Controls */}
            {activityPagination.totalPages > 1 && (
              <div className="p-4 border-t border-[#1E293B] flex items-center justify-between text-xs text-[#94A3B8]">
                <span>
                  Page {activityPagination.page} of {activityPagination.totalPages} (
                  {activityPagination.total} total events)
                </span>
                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={activityPagination.page <= 1}
                    onClick={() => setActivityPage((p) => Math.max(1, p - 1))}
                    className="h-8 px-2.5"
                  >
                    <ChevronLeft className="h-4 w-4 mr-1" />
                    Prev
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={activityPagination.page >= activityPagination.totalPages}
                    onClick={() =>
                      setActivityPage((p) =>
                        Math.min(activityPagination.totalPages, p + 1)
                      )
                    }
                    className="h-8 px-2.5"
                  >
                    Next
                    <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* --- TAB CONTENT 7: MEMBERS --- */}
      {activeTab === 'members' && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">Group Members</CardTitle>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Active participants who can log expenses and settle debts
              </p>
            </div>
            <Button size="sm" variant="primary" onClick={handleShareInvite} className="text-xs">
              <UserPlus className="h-3.5 w-3.5 mr-1.5" />
              Invite Member
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {isMembersLoading ? (
              <div className="p-8 text-center text-xs text-[#94A3B8]">Loading members...</div>
            ) : (
              <div className="divide-y divide-[#1E293B]">
                {members.map((member) => {
                  const mUser = member.user || {};
                  const isMemberAdmin = member.role === 'admin';
                  return (
                    <div
                      key={mUser._id || Math.random()}
                      className="p-4 md:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:bg-[#0F172A]/40 transition-colors"
                    >
                      {/* User Info */}
                      <div className="flex items-center gap-3 min-w-0">
                        {mUser.avatarUrl ? (
                          <img
                            src={mUser.avatarUrl}
                            alt={mUser.name}
                            className="h-10 w-10 rounded-full object-cover border border-[#10B981]/40 shrink-0"
                          />
                        ) : (
                          <div className="h-10 w-10 rounded-full bg-gradient-to-tr from-[#10B981]/20 to-[#2DD4BF]/10 border border-[#10B981]/30 flex items-center justify-center text-xs font-bold text-[#10B981] shrink-0">
                            {mUser.name ? mUser.name.charAt(0).toUpperCase() : 'U'}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h4 className="text-xs font-bold text-[#F1F5F9] truncate">
                              {mUser.name || 'Member'}
                            </h4>
                            {member.isCurrentUser && (
                              <span className="text-[10px] text-[#10B981] font-semibold">
                                (You)
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#94A3B8] truncate">{mUser.email}</p>
                          {mUser.upiId && (
                            <p className="text-[11px] text-[#2DD4BF] truncate mt-0.5">
                              UPI: {mUser.upiId}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Role & Admin Actions */}
                      <div className="flex items-center gap-3 self-end sm:self-center">
                        <div className="text-right">
                          {isMemberAdmin ? (
                            <Badge variant="amber">
                              <ShieldCheck className="h-3 w-3 mr-1" />
                              Admin
                            </Badge>
                          ) : (
                            <Badge variant="default">Member</Badge>
                          )}
                          <span className="block text-[10px] text-[#64748B] mt-0.5">
                            Joined {formatDate(member.joinedAt)}
                          </span>
                        </div>

                        {/* Admin Action Menu for other members */}
                        {isAdmin && !member.isCurrentUser && (
                          <div className="flex items-center gap-1 border-l border-[#1E293B] pl-3">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleToggleMemberRole(member)}
                              title={isMemberAdmin ? 'Demote to Member' : 'Promote to Admin'}
                              className="text-xs px-2"
                            >
                              <Shield className="h-3.5 w-3.5 mr-1" />
                              {isMemberAdmin ? 'Demote' : 'Make Admin'}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => promptRemoveMember(member)}
                              title="Remove member"
                              className="text-xs text-[#FB7185] hover:bg-[#FB7185]/15 px-2"
                            >
                              <UserMinus className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* --- TAB CONTENT 8: SETTINGS (ADMIN ONLY) --- */}
      {activeTab === 'settings' && isAdmin && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Group Configuration</CardTitle>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Update group branding, details, and monthly financial targets.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 rounded-xl bg-[#0F172A] border border-[#1E293B] flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-[#F1F5F9]">
                    Edit Group Information
                  </h4>
                  <p className="text-[11px] text-[#94A3B8] mt-0.5">
                    Modify group name, category, avatar, or monthly budget.
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => setIsEditModalOpen(true)}
                  className="text-xs"
                >
                  <Edit className="h-3.5 w-3.5 mr-1.5" />
                  Edit Group
                </Button>
              </div>

              <div className="p-4 rounded-xl bg-[#0F172A] border border-[#1E293B] flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-[#F1F5F9]">
                    Regenerate Invitation Code
                  </h4>
                  <p className="text-[11px] text-[#94A3B8] mt-0.5">
                    Invalidate current code ({group.inviteCode}) and generate a new one.
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={promptRegenerateInviteCode}
                  className="text-xs"
                >
                  <RefreshCw className="h-3.5 w-3.5 mr-1.5 text-[#2DD4BF]" />
                  Regenerate
                </Button>
              </div>

              <div className="p-4 rounded-xl bg-[#0F172A] border border-[#1E293B] flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-[#F1F5F9]">
                    Transfer Ownership
                  </h4>
                  <p className="text-[11px] text-[#94A3B8] mt-0.5">
                    Pass full creator ownership of &ldquo;{group.name}&rdquo; to another member.
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setIsTransferModalOpen(true)}
                  className="text-xs"
                >
                  <Crown className="h-3.5 w-3.5 mr-1.5 text-[#FBBF24]" />
                  Transfer
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Danger Zone */}
          <Card className="border-[#FB7185]/30">
            <CardHeader className="border-[#FB7185]/20">
              <CardTitle className="text-base text-[#FB7185]">Danger Zone</CardTitle>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Destructive actions affecting all group members.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 rounded-xl bg-[#FB7185]/10 border border-[#FB7185]/20 flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-[#FB7185]">Archive Group</h4>
                  <p className="text-[11px] text-[#94A3B8] mt-0.5">
                    Closes the group and makes it read-only. Members cannot post new entries.
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={promptArchiveGroup}
                  className="text-xs"
                >
                  <Trash2 className="h-3.5 w-3.5 mr-1.5" />
                  Archive Group
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* --- GLOBAL MODALS --- */}
      <ExpenseModal
        isOpen={isExpenseModalOpen}
        groupId={id}
        members={members}
        currentUserId={currentUserId}
        onClose={() => setIsExpenseModalOpen(false)}
      />

      <SettlementModal
        isOpen={settleModalConfig.isOpen}
        groupId={id}
        members={members}
        currentUserId={currentUserId}
        initialData={settleModalConfig.initialData}
        onClose={() => setSettleModalConfig({ isOpen: false, initialData: null })}
      />

      <GroupModal
        isOpen={isEditModalOpen}
        groupToEdit={group}
        onClose={() => setIsEditModalOpen(false)}
      />

      <TransferOwnershipModal
        isOpen={isTransferModalOpen}
        groupId={id}
        groupName={group.name}
        members={members}
        currentUserId={currentMember?.user?._id}
        onClose={() => setIsTransferModalOpen(false)}
      />

      <ConfirmDialog
        isOpen={confirmDialog.isOpen}
        title={confirmDialog.title}
        message={confirmDialog.message}
        confirmLabel={confirmDialog.confirmLabel}
        isDestructive={confirmDialog.isDestructive}
        isLoading={isActionLoading}
        onConfirm={confirmDialog.action}
        onCancel={() =>
          setConfirmDialog({ isOpen: false, title: '', message: '', action: null })
        }
      />
    </div>
  );
}
