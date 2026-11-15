import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  UserPlus,
  Users,
  Sparkles,
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ShieldCheck,
  Search,
} from 'lucide-react';
import { toast } from 'sonner';
import { groupApi } from '../../api/groupApi';
import { Card, CardContent } from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';

export default function JoinGroupPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const initialCode = (searchParams.get('code') || '').toUpperCase().slice(0, 8);

  const [inviteCode, setInviteCode] = useState(initialCode);
  const [previewGroup, setPreviewGroup] = useState(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [error, setError] = useState('');

  // Auto-fetch preview if code provided in query param
  useEffect(() => {
    if (initialCode && initialCode.length === 8) {
      fetchPreview(initialCode);
    }
  }, [initialCode]);

  const handleCodeChange = (e) => {
    const val = e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 8);
    setInviteCode(val);
    setError('');
    setPreviewGroup(null);
  };

  const fetchPreview = async (codeToPreview) => {
    setError('');
    setPreviewGroup(null);

    const trimmed = (codeToPreview || inviteCode).trim();
    if (trimmed.length !== 8) {
      setError('Invitation code must be exactly 8 characters.');
      return;
    }

    try {
      setIsLoadingPreview(true);
      const res = await groupApi.previewGroupByInviteCode(trimmed);
      setPreviewGroup(res.data?.group);
    } catch (err) {
      const msg = err.response?.data?.message || 'Invalid or expired invitation code.';
      setError(msg);
      toast.error(msg);
    } finally {
      setIsLoadingPreview(false);
    }
  };

  const handleJoin = async () => {
    setError('');
    const trimmed = inviteCode.trim();
    if (!trimmed || trimmed.length !== 8) {
      setError('Please enter a valid 8-character invitation code.');
      return;
    }

    try {
      setIsJoining(true);
      const res = await groupApi.joinGroup(trimmed);
      const joinedGroup = res.data?.group;

      toast.success(`Welcome to "${joinedGroup?.name || 'the group'}"!`);
      queryClient.invalidateQueries({ queryKey: ['groups'] });

      if (joinedGroup?._id) {
        navigate(`/groups/${joinedGroup._id}`);
      } else {
        navigate('/groups');
      }
    } catch (err) {
      const status = err.response?.status;
      const msg = err.response?.data?.message || 'Failed to join group.';

      if (status === 409) {
        toast.info('You are already a member of this group!');
        if (previewGroup?._id) {
          navigate(`/groups/${previewGroup._id}`);
          return;
        }
      }

      setError(msg);
      toast.error(msg);
    } finally {
      setIsJoining(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto space-y-6 animate-in fade-in duration-300">
      {/* Back Button */}
      <button
        onClick={() => navigate('/groups')}
        className="inline-flex items-center gap-2 text-xs font-semibold text-[#94A3B8] hover:text-[#10B981] transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Groups
      </button>

      {/* Main Join Card */}
      <Card>
        <CardContent className="p-6 md:p-8 space-y-6">
          <div className="text-center space-y-2">
            <div className="h-14 w-14 mx-auto rounded-2xl bg-gradient-to-tr from-[#2DD4BF]/20 to-[#10B981]/20 border border-[#2DD4BF]/30 flex items-center justify-center text-[#2DD4BF] shadow-lg shadow-[#2DD4BF]/10">
              <UserPlus className="h-7 w-7" />
            </div>
            <h2 className="text-2xl font-black text-[#F1F5F9] tracking-tight">
              Join a Group
            </h2>
            <p className="text-xs text-[#94A3B8] max-w-sm mx-auto">
              Enter the 8-character invite code shared by your friend, flatmate, or trip
              organizer.
            </p>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-[#FB7185]/10 border border-[#FB7185]/30 text-[#FB7185] text-xs flex items-center gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Code Input Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchPreview();
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-xs font-semibold text-[#94A3B8] uppercase tracking-wider mb-2 text-center">
                Invitation Code
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="e.g. 7X9K2P4Q"
                  value={inviteCode}
                  onChange={handleCodeChange}
                  maxLength={8}
                  className="flex-1 h-12 px-4 rounded-xl bg-[#0F172A] border border-[#1E293B] text-lg font-mono tracking-widest text-[#F1F5F9] uppercase placeholder:text-[#64748B] focus:border-[#10B981] focus:ring-2 focus:ring-[#10B981]/20 outline-none text-center transition-all"
                  autoFocus
                />
                <Button
                  type="submit"
                  variant="secondary"
                  size="default"
                  isLoading={isLoadingPreview}
                  disabled={inviteCode.trim().length !== 8}
                  className="px-5"
                >
                  <Search className="h-4 w-4 mr-1.5" />
                  Search
                </Button>
              </div>
            </div>
          </form>

          {/* Group Preview Card */}
          {previewGroup && (
            <div className="p-5 rounded-2xl bg-[#0F172A] border border-[#10B981]/50 space-y-4 animate-in fade-in zoom-in-95 duration-200">
              <div className="flex items-center gap-3.5">
                {previewGroup.avatarUrl ? (
                  <img
                    src={previewGroup.avatarUrl}
                    alt={previewGroup.name}
                    className="h-14 w-14 rounded-2xl object-cover border border-[#10B981]/40 shrink-0 shadow-md"
                  />
                ) : (
                  <div className="h-14 w-14 rounded-2xl bg-gradient-to-tr from-[#10B981]/30 to-[#2DD4BF]/20 border border-[#10B981]/40 flex items-center justify-center text-xl font-black text-[#10B981] shrink-0">
                    {previewGroup.name?.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-[#F1F5F9] truncate">
                      {previewGroup.name}
                    </h3>
                    <Badge variant="teal" className="text-[10px]">
                      {previewGroup.category}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-[#94A3B8] mt-1">
                    <Users className="h-3.5 w-3.5 text-[#10B981]" />
                    <span>{previewGroup.memberCount} active members</span>
                    {previewGroup.createdBy?.name && (
                      <>
                        <span>•</span>
                        <span>Created by {previewGroup.createdBy.name}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {previewGroup.description && (
                <p className="text-xs text-[#94A3B8] leading-relaxed bg-[#151F32] p-3 rounded-xl border border-[#1E293B]">
                  {previewGroup.description}
                </p>
              )}

              <Button
                type="button"
                variant="primary"
                size="lg"
                className="w-full font-bold"
                isLoading={isJoining}
                onClick={handleJoin}
              >
                <CheckCircle2 className="h-5 w-5 mr-2" />
                Join &ldquo;{previewGroup.name}&rdquo; Now
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

