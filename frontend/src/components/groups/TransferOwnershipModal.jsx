import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { X, Crown, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { groupApi } from '../../api/groupApi';
import Button from '../ui/Button';
import Select from '../ui/Select';

export default function TransferOwnershipModal({
  isOpen,
  groupId,
  groupName,
  members = [],
  currentUserId,
  onClose,
  onSuccess,
}) {
  const queryClient = useQueryClient();
  const [selectedUserId, setSelectedUserId] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  // Filter out the current user
  const eligibleMembers = members
    .filter((m) => {
      const uId = m.user?._id || m.user?.id || m.user;
      return String(uId) !== String(currentUserId);
    })
    .map((m) => ({
      value: m.user?._id || m.user?.id || m.user,
      label: `${m.user?.name || 'Member'} (${m.user?.email || ''})`,
    }));

  const handleTransfer = async (e) => {
    e.preventDefault();
    setError('');

    if (!selectedUserId) {
      setError('Please select a member to transfer ownership to.');
      return;
    }

    try {
      setIsLoading(true);
      await groupApi.transferOwnership(groupId, selectedUserId);

      toast.success('Group ownership transferred successfully.');
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      queryClient.invalidateQueries({ queryKey: ['group', groupId] });
      queryClient.invalidateQueries({ queryKey: ['group-members', groupId] });

      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to transfer ownership.';
      setError(msg);
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-[#151F32] border border-[#1E293B] rounded-2xl p-6 max-w-md w-full shadow-2xl relative space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-[#1E293B]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#FBBF24]/15 border border-[#FBBF24]/30 text-[#FBBF24]">
              <Crown className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#F1F5F9]">Transfer Ownership</h3>
              <p className="text-xs text-[#94A3B8] mt-0.5">{groupName}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#1E293B] transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-3.5 rounded-xl bg-[#FB7185]/10 border border-[#FB7185]/30 text-xs text-[#FB7185] flex items-start gap-2.5">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <strong className="font-bold">Permanent Action:</strong> Once transferred, the
            selected member becomes the primary owner of &ldquo;{groupName}&rdquo;. You will
            remain an administrator until demoted or you leave.
          </div>
        </div>

        {error && (
          <p className="text-xs text-[#FB7185] bg-[#FB7185]/10 p-2.5 rounded-lg border border-[#FB7185]/20">
            {error}
          </p>
        )}

        <form onSubmit={handleTransfer} className="space-y-4">
          <Select
            label="Select New Owner *"
            placeholder="Choose an active member..."
            value={selectedUserId}
            onChange={setSelectedUserId}
            options={eligibleMembers}
          />

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#1E293B]">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onClose}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="danger"
              size="sm"
              isLoading={isLoading}
              disabled={!selectedUserId}
            >
              Confirm Transfer
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

