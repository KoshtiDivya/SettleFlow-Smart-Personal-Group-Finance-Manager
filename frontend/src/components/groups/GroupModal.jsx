import { useState, useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { X, Users, Upload, Sparkles, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { groupApi } from '../../api/groupApi';
import Button from '../ui/Button';
import Input from '../ui/Input';
import Select from '../ui/Select';

const GROUP_CATEGORIES = [
  { value: 'Trip', label: 'Trip / Vacation' },
  { value: 'Home', label: 'Home / Flatmates' },
  { value: 'Office', label: 'Office / Projects' },
  { value: 'Event', label: 'Event / Party' },
  { value: 'Couple', label: 'Couple' },
  { value: 'Other', label: 'Other / General' },
];

export default function GroupModal({
  isOpen,
  groupToEdit = null,
  onClose,
  onSuccess,
}) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef(null);
  const isEditing = Boolean(groupToEdit);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Trip');
  const [monthlyBudgetRupees, setMonthlyBudgetRupees] = useState('');
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;

    if (groupToEdit) {
      setName(groupToEdit.name || '');
      setDescription(groupToEdit.description || '');
      setCategory(groupToEdit.category || 'Trip');
      setMonthlyBudgetRupees(
        groupToEdit.monthlyBudgetPaise
          ? (groupToEdit.monthlyBudgetPaise / 100).toString()
          : ''
      );
      setAvatarPreview(groupToEdit.avatarUrl || '');
      setAvatarFile(null);
    } else {
      setName('');
      setDescription('');
      setCategory('Trip');
      setMonthlyBudgetRupees('');
      setAvatarFile(null);
      setAvatarPreview('');
    }
    setError('');
  }, [isOpen, groupToEdit]);

  if (!isOpen) return null;

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Please select an image file (PNG, JPG, WEBP).');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('Avatar image size must be less than 5MB.');
      return;
    }

    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedName = name.trim();
    if (!trimmedName || trimmedName.length < 2) {
      setError('Group name must be at least 2 characters long.');
      return;
    }

    if (trimmedName.length > 60) {
      setError('Group name cannot exceed 60 characters.');
      return;
    }

    if (description.length > 250) {
      setError('Description cannot exceed 250 characters.');
      return;
    }

    let budgetPaise = 0;
    if (monthlyBudgetRupees) {
      const parsed = parseFloat(monthlyBudgetRupees);
      if (isNaN(parsed) || parsed < 0) {
        setError('Please enter a valid non-negative monthly budget.');
        return;
      }
      budgetPaise = Math.round(parsed * 100);
    }

    try {
      setIsLoading(true);

      const formData = new FormData();
      formData.append('name', trimmedName);
      formData.append('description', description.trim());
      formData.append('category', category);
      formData.append('monthlyBudgetPaise', budgetPaise.toString());

      if (avatarFile) {
        formData.append('avatar', avatarFile);
      }

      let res;
      if (isEditing) {
        res = await groupApi.updateGroup(groupToEdit._id, formData);
        toast.success('Group updated successfully.');
      } else {
        res = await groupApi.createGroup(formData);
        toast.success(`Group "${trimmedName}" created!`);
      }

      queryClient.invalidateQueries({ queryKey: ['groups'] });
      if (isEditing) {
        queryClient.invalidateQueries({ queryKey: ['group', groupToEdit._id] });
      }

      if (onSuccess) {
        onSuccess(res.data?.group || res.data);
      }
      onClose();
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to save group.';
      setError(msg);
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-[#151F32] border border-[#1E293B] rounded-2xl p-4 sm:p-6 max-w-lg w-full shadow-2xl relative space-y-4 sm:space-y-5 max-h-[92dvh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#1E293B]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#10B981]/15 border border-[#10B981]/30 text-[#10B981]">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-[#F1F5F9]">
                {isEditing ? 'Edit Group Settings' : 'Create New Group'}
              </h3>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                {isEditing
                  ? 'Update group information, budget, and branding.'
                  : 'Set up a shared group ledger to track pooled expenses.'}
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

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Avatar Upload / Preview */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-3 rounded-xl bg-[#0F172A] border border-[#1E293B]">
            <div className="relative shrink-0">
              {avatarPreview ? (
                <img
                  src={avatarPreview}
                  alt="Group Avatar"
                  className="h-16 w-16 rounded-2xl object-cover border-2 border-[#10B981]/50 shadow-md"
                />
              ) : (
                <div className="h-16 w-16 rounded-2xl bg-gradient-to-tr from-[#10B981]/20 to-[#2DD4BF]/10 border border-[#10B981]/30 flex items-center justify-center text-lg font-black text-[#10B981]">
                  {name ? name.charAt(0).toUpperCase() : <Users className="h-6 w-6" />}
                </div>
              )}
            </div>

            <div className="flex-1">
              <label className="block text-xs font-semibold text-[#94A3B8] uppercase tracking-wider mb-1">
                Group Avatar (Optional)
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                className="text-xs"
              >
                <Upload className="h-3.5 w-3.5 mr-1.5" />
                {avatarPreview ? 'Change Avatar' : 'Upload Image'}
              </Button>
              <p className="text-[10px] text-[#64748B] mt-1">PNG, JPG or WEBP up to 5MB</p>
            </div>
          </div>

          {/* Group Name */}
          <Input
            label="Group Name *"
            placeholder="e.g. Goa Trip 2026, Flat 402, Office Lunch"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={60}
          />

          {/* Category */}
          <Select
            label="Category *"
            value={category}
            onChange={setCategory}
            options={GROUP_CATEGORIES}
          />

          {/* Monthly Budget in Rupees */}
          <Input
            label="Monthly Budget (₹ INR) - Optional"
            type="number"
            step="1"
            min="0"
            placeholder="e.g. 25000"
            value={monthlyBudgetRupees}
            onChange={(e) => setMonthlyBudgetRupees(e.target.value)}
          />

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-[#94A3B8] uppercase tracking-wider mb-1.5">
              Description (Optional)
            </label>
            <textarea
              rows={3}
              placeholder="Brief description of the group's purpose or ground rules..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={250}
              className="w-full p-3 rounded-xl bg-[#0F172A] border border-[#1E293B] text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#10B981] focus:ring-2 focus:ring-[#10B981]/20 outline-none resize-none transition-all"
            />
            <div className="text-right text-[10px] text-[#64748B] mt-1">
              {description.length}/250
            </div>
          </div>

          {/* Action Buttons */}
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
              variant="primary"
              size="sm"
              isLoading={isLoading}
            >
              <Sparkles className="h-4 w-4 mr-1.5" />
              {isEditing ? 'Save Changes' : 'Create Group'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

