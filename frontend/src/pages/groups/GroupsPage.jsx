import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Users,
  Plus,
  UserPlus,
  Search,
  Copy,
  Check,
  Share2,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Wallet,
  Settings,
  Calendar,
  Layers,
} from 'lucide-react';
import { toast } from 'sonner';
import { groupApi } from '../../api/groupApi';
import { Card, CardContent } from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import GroupModal from '../../components/groups/GroupModal';
import JoinGroupModal from '../../components/groups/JoinGroupModal';

const CATEGORIES = ['All', 'Trip', 'Home', 'Office', 'Event', 'Couple', 'Other'];

export default function GroupsPage() {
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isJoinOpen, setIsJoinOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState(null);
  const [copiedCodeId, setCopiedCodeId] = useState(null);

  // Fetch all groups belonging to the user
  const {
    data: groupsData,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['groups'],
    queryFn: () => groupApi.getGroups(),
  });

  const groups = groupsData?.data?.groups || [];

  // Filter groups by search query and category
  const filteredGroups = useMemo(() => {
    return groups.filter((g) => {
      const matchesCategory =
        selectedCategory === 'All' || g.category === selectedCategory;

      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        g.name?.toLowerCase().includes(q) ||
        g.description?.toLowerCase().includes(q);

      return matchesCategory && matchesSearch;
    });
  }, [groups, search, selectedCategory]);

  const handleCopyInvite = (e, group) => {
    e.stopPropagation();
    if (!group.inviteCode) return;

    navigator.clipboard.writeText(group.inviteCode);
    setCopiedCodeId(group._id);
    toast.success(`Invite code "${group.inviteCode}" copied to clipboard!`);
    setTimeout(() => setCopiedCodeId(null), 2000);
  };

  const handleShareInvite = async (e, group) => {
    e.stopPropagation();
    if (!group.inviteCode) return;

    const shareData = {
      title: `Join ${group.name} on SettleFlow`,
      text: `Join our group "${group.name}" on SettleFlow using invite code: ${group.inviteCode}`,
      url: window.location.origin + `/groups/join?code=${group.inviteCode}`,
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
        toast.success('Invitation shared successfully!');
      } catch (err) {
        if (err.name !== 'AbortError') {
          handleCopyInvite(e, group);
        }
      }
    } else {
      handleCopyInvite(e, group);
    }
  };

  const formatCurrency = (paise) => {
    if (!paise) return 'No Budget Set';
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(paise / 100);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Top Banner & Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-[#F1F5F9] tracking-tight">
            Group Ledger
          </h2>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Collaborative shared expenses, pooled budgets, and group balance settlements.
          </p>
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setIsJoinOpen(true)}
            className="flex-1 sm:flex-none text-xs"
          >
            <UserPlus className="h-3.5 w-3.5 mr-1.5 text-[#2DD4BF]" />
            Join with Code
          </Button>
          <Button
            size="sm"
            variant="primary"
            onClick={() => setIsCreateOpen(true)}
            className="flex-1 sm:flex-none text-xs"
          >
            <Plus className="h-4 w-4 mr-1" />
            Create Group
          </Button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search groups by name or description..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#0B1120] border border-[#1E293B] focus:border-[#10B981] text-xs text-[#F1F5F9] placeholder:text-[#64748B] outline-none transition-all"
              />
            </div>

            {/* Category Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-[#10B981]/20 text-[#10B981] border border-[#10B981]/40 shadow-xs'
                      : 'text-[#94A3B8] bg-[#0B1120] border border-[#1E293B] hover:text-[#F1F5F9] hover:border-[#334155]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Loading Skeletons */}
      {isLoading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="h-48 rounded-2xl bg-[#151F32]/50 border border-[#1E293B] animate-pulse p-5 space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-xl bg-[#1E293B]" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-3/4 bg-[#1E293B] rounded" />
                  <div className="h-3 w-1/2 bg-[#1E293B] rounded" />
                </div>
              </div>
              <div className="h-8 bg-[#1E293B] rounded" />
              <div className="h-6 w-1/3 bg-[#1E293B] rounded" />
            </div>
          ))}
        </div>
      )}

      {/* Error State */}
      {isError && (
        <Card className="border-[#FB7185]/30 bg-[#FB7185]/10">
          <CardContent className="p-8 text-center space-y-3">
            <p className="text-sm text-[#FB7185] font-semibold">
              Failed to load your groups. Please check your network connection.
            </p>
            <Button size="sm" variant="secondary" onClick={() => refetch()}>
              Try Again
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Empty State */}
      {!isLoading && !isError && filteredGroups.length === 0 && (
        <Card className="border-dashed border-[#1E293B] bg-[#151F32]/30">
          <CardContent className="p-12 text-center max-w-md mx-auto space-y-4">
            <div className="h-16 w-16 mx-auto rounded-2xl bg-gradient-to-tr from-[#10B981]/20 to-[#2DD4BF]/10 border border-[#10B981]/30 flex items-center justify-center text-[#10B981]">
              <Users className="h-8 w-8" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#F1F5F9]">
                {search || selectedCategory !== 'All'
                  ? 'No matching groups found'
                  : 'No groups yet'}
              </h3>
              <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">
                {search || selectedCategory !== 'All'
                  ? 'Try clearing your search query or choosing another category.'
                  : 'Create a shared group ledger for your trips, roommates, or team projects to easily split costs and settle up.'}
              </p>
            </div>
            <div className="flex items-center justify-center gap-3 pt-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setIsJoinOpen(true)}
              >
                <UserPlus className="h-3.5 w-3.5 mr-1 text-[#2DD4BF]" />
                Join with Code
              </Button>
              <Button
                size="sm"
                variant="primary"
                onClick={() => setIsCreateOpen(true)}
              >
                <Plus className="h-3.5 w-3.5 mr-1" />
                Create Group
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Groups Grid */}
      {!isLoading && !isError && filteredGroups.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredGroups.map((group) => {
            const isAdmin = group.userRole === 'admin';
            return (
              <div
                key={group._id}
                onClick={() => navigate(`/groups/${group._id}`)}
                className="group relative bg-[#151F32] hover:bg-[#182338] border border-[#1E293B] hover:border-[#10B981]/40 rounded-2xl p-5 shadow-lg shadow-black/20 transition-all duration-200 cursor-pointer flex flex-col justify-between"
              >
                <div>
                  {/* Card Header: Avatar, Name, Badges */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {group.avatarUrl ? (
                        <img
                          src={group.avatarUrl}
                          alt={group.name}
                          className="h-12 w-12 rounded-xl object-cover border border-[#10B981]/40 shrink-0 shadow-sm"
                        />
                      ) : (
                        <div className="h-12 w-12 rounded-xl bg-gradient-to-tr from-[#10B981]/25 to-[#2DD4BF]/15 border border-[#10B981]/40 flex items-center justify-center text-base font-extrabold text-[#10B981] shrink-0">
                          {group.name?.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <h3 className="text-base font-bold text-[#F1F5F9] truncate group-hover:text-[#10B981] transition-colors">
                          {group.name}
                        </h3>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <Badge variant="teal" className="text-[10px] py-0">
                            {group.category}
                          </Badge>
                          {isAdmin ? (
                            <Badge variant="amber" className="text-[10px] py-0">
                              <ShieldCheck className="h-2.5 w-2.5 mr-0.5" />
                              Admin
                            </Badge>
                          ) : (
                            <Badge variant="default" className="text-[10px] py-0">
                              Member
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Quick Invite Code Copy Icon */}
                    <div className="flex items-center gap-1">
                      {group.inviteCode && (
                        <button
                          type="button"
                          onClick={(e) => handleCopyInvite(e, group)}
                          title={`Copy invite code: ${group.inviteCode}`}
                          className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#10B981] hover:bg-[#0B1120] transition-colors"
                        >
                          {copiedCodeId === group._id ? (
                            <Check className="h-4 w-4 text-[#10B981]" />
                          ) : (
                            <Copy className="h-4 w-4" />
                          )}
                        </button>
                      )}
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingGroup(group);
                          }}
                          title="Edit Group Settings"
                          className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#0B1120] transition-colors"
                        >
                          <Settings className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Description */}
                  <p className="text-xs text-[#94A3B8] mt-3 line-clamp-2 leading-relaxed min-h-[32px]">
                    {group.description || (
                      <span className="italic text-[#64748B]">No description provided</span>
                    )}
                  </p>
                </div>

                {/* Card Footer: Members Count, Budget & Open CTA */}
                <div className="pt-4 mt-3 border-t border-[#1E293B]/70 flex items-center justify-between text-xs">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 text-[#94A3B8]">
                      <Users className="h-3.5 w-3.5 text-[#10B981]" />
                      <span className="font-medium text-[#F1F5F9]">
                        {group.memberCount ?? group.members?.length ?? 1}
                      </span>
                      <span>members</span>
                    </div>
                    {group.monthlyBudgetPaise > 0 && (
                      <div className="flex items-center gap-1.5 text-[11px] text-[#64748B]">
                        <Wallet className="h-3 w-3 text-[#2DD4BF]" />
                        <span>Budget: {formatCurrency(group.monthlyBudgetPaise)}</span>
                      </div>
                    )}
                  </div>

                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#10B981] group-hover:translate-x-1 transition-transform">
                    View
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modals */}
      <GroupModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSuccess={(newGroup) => {
          if (newGroup?._id) {
            navigate(`/groups/${newGroup._id}`);
          }
        }}
      />

      <GroupModal
        isOpen={Boolean(editingGroup)}
        groupToEdit={editingGroup}
        onClose={() => setEditingGroup(null)}
      />

      <JoinGroupModal
        isOpen={isJoinOpen}
        onClose={() => setIsJoinOpen(false)}
      />
    </div>
  );
}

