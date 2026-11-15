import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { X, UserPlus, Users, Sparkles, AlertCircle, ArrowRight, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { groupApi } from '../../api/groupApi';
import Button from '../ui/Button';
import Input from '../ui/Input';
import Badge from '../ui/Badge';

export default function JoinGroupModal({ isOpen, onClose, onSuccess }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [inviteCode, setInviteCode] = useState('');
  const [previewGroup, setPreviewGroup] = useState(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleCodeChange = (e) => {
    const val = e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 8);
    setInviteCode(val);
    setError('');
    setPreviewGroup(null);
  };

  const handlePreview = async (e) => {
    if (e) e.preventDefault();
    setError('');
    setPreviewGroup(null);

    const trimmed = inviteCode.trim();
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

      if (onSuccess) {
        onSuccess(joinedGroup);
      }
      onClose();
      if (joinedGroup?._id) {
        navigate(`/groups/${joinedGroup._id}`);
      }
    } catch (err) {
      const status = err.response?.status;
      const msg = err.response?.data?.message || 'Failed to join group.';

      if (status === 409) {
        toast.info('You are already a member of this group!');
        // If preview has group id, redirect there
        if (previewGroup?._id) {
          onClose();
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-[#151F32] border border-[#1E293B] rounded-2xl p-4 sm:p-6 max-w-md w-full shadow-2xl relative space-y-4 sm:space-y-5 max-h-[92dvh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#1E293B]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#2DD4BF]/15 border border-[#2DD4BF]/30 text-[#2DD4BF]">
              <UserPlus className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-[#F1F5F9]">Join Group</h3>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Enter an 8-character invite code to join a group.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#1E293B] transition-colors"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-[#FB7185]/10 border border-[#FB7185]/30 text-[#FB7185] text-xs flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Input & Preview Form */}
        <form onSubmit={handlePreview} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#94A3B8] uppercase tracking-wider mb-1.5">
              8-Character Invitation Code
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="e.g. 7X9K2P4Q"
                value={inviteCode}
                onChange={handleCodeChange}
                maxLength={8}
                className="flex-1 h-11 px-3.5 rounded-xl bg-[#0F172A] border border-[#1E293B] text-base font-mono tracking-widest text-[#F1F5F9] uppercase placeholder:text-[#64748B] focus:border-[#10B981] focus:ring-2 focus:ring-[#10B981]/20 outline-none transition-all text-center"
                autoFocus
              />
              <Button
                type="submit"
                variant="secondary"
                size="default"
                isLoading={isLoadingPreview}
                disabled={inviteCode.trim().length !== 8}
              >
                Find Group
              </Button>
            </div>
            <p className="text-[11px] text-[#64748B] mt-1.5 text-center">
              Invite codes are shared by group admins.
            </p>
          </div>
        </form>

        {/* Preview Group Card */}
        {previewGroup && (
          <div className="p-4 rounded-xl bg-[#0F172A] border border-[#10B981]/40 space-y-3 animate-in fade-in slide-in-from-top-2 duration-200">
            <div className="flex items-center gap-3">
              {previewGroup.avatarUrl ? (
                <img
                  src={previewGroup.avatarUrl}
                  alt={previewGroup.name}
                  className="h-12 w-12 rounded-xl object-cover border border-[#10B981]/40 shrink-0"
                />
              ) : (
                <div className="h-12 w-12 rounded-xl bg-gradient-to-tr from-[#10B981]/30 to-[#2DD4BF]/20 border border-[#10B981]/40 flex items-center justify-center text-base font-bold text-[#10B981] shrink-0">
                  {previewGroup.name?.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-bold text-[#F1F5F9] truncate">
                    {previewGroup.name}
                  </h4>
                  <Badge variant="teal" className="text-[10px]">
                    {previewGroup.category}
                  </Badge>
                </div>
                <div className="flex items-center gap-2 text-xs text-[#94A3B8] mt-0.5">
                  <Users className="h-3.5 w-3.5 text-[#10B981]" />
                  <span>{previewGroup.memberCount} members</span>
                  {previewGroup.createdBy?.name && (
                    <>
                      <span>•</span>
                      <span>By {previewGroup.createdBy.name}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {previewGroup.description && (
              <p className="text-xs text-[#94A3B8] line-clamp-2 bg-[#151F32] p-2.5 rounded-lg border border-[#1E293B]">
                {previewGroup.description}
              </p>
            )}

            <Button
              type="button"
              variant="primary"
              size="default"
              className="w-full"
              isLoading={isJoining}
              onClick={handleJoin}
            >
              <CheckCircle2 className="h-4 w-4 mr-2" />
              Join &ldquo;{previewGroup.name}&rdquo; Now
            </Button>
          </div>
        )}

        {/* Modal Footer (Cancel button) */}
        {!previewGroup && (
          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#1E293B]">
            <Button type="button" variant="ghost" size="sm" onClick={onClose}>
              Cancel
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

