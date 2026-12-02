import { useState, useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  X,
  Receipt,
  Upload,
  Calendar,
  Tag,
  User,
  Users,
  Check,
  AlertCircle,
  HelpCircle,
  Percent,
  Calculator,
  Equal,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { groupExpenseApi } from '../../api/groupExpenseApi';
import { formatCurrency, rupeesToPaise, paiseToRupees } from '../../lib/formatCurrency';
import Button from '../ui/Button';
import Input from '../ui/Input';
import Select from '../ui/Select';
import DatePicker from '../ui/DatePicker';
import Badge from '../ui/Badge';
import { getLocalTodayISO, parseISODate } from '../../lib/dateUtils';
import { isPdfUrl } from '../../lib/fileUtils';

const EXPENSE_CATEGORIES = [
  { value: 'Food & Dining', label: 'Food & Dining' },
  { value: 'Travel & Transport', label: 'Travel & Transport' },
  { value: 'Rent & Stay', label: 'Rent & Stay' },
  { value: 'Utilities', label: 'Utilities' },
  { value: 'Entertainment', label: 'Entertainment' },
  { value: 'Groceries', label: 'Groceries' },
  { value: 'Shopping', label: 'Shopping' },
  { value: 'Other', label: 'Other' },
];

const SPLIT_TYPES = [
  { id: 'EQUAL', label: 'Equal Split', icon: Equal, desc: 'Split evenly among selected members' },
  { id: 'EXACT', label: 'Exact Split', icon: Calculator, desc: 'Specify exact rupee amount per member' },
  { id: 'PERCENT', label: 'Percent Split', icon: Percent, desc: 'Allocate specific percentages totaling 100%' },
];

export default function ExpenseModal({
  isOpen,
  groupId,
  members = [],
  currentUserId = '',
  expenseToEdit = null,
  onClose,
  onSuccess,
}) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef(null);
  const isEditing = Boolean(expenseToEdit);

  // Form states
  const [title, setTitle] = useState('');
  const [amountRupees, setAmountRupees] = useState('');
  const [category, setCategory] = useState('Food & Dining');
  const [paidBy, setPaidBy] = useState('');
  const [expenseDate, setExpenseDate] = useState(() => getLocalTodayISO());
  const [notes, setNotes] = useState('');
  const [splitType, setSplitType] = useState('EQUAL');

  // Split-specific states
  // Equal: Set of member user IDs
  const [selectedMemberIds, setSelectedMemberIds] = useState(new Set());

  // Exact: map of { [userId]: rupeeString }
  const [exactAmounts, setExactAmounts] = useState({});

  // Percent: map of { [userId]: percentString }
  const [percentAmounts, setPercentAmounts] = useState({});

  // Receipt
  const [receiptFile, setReceiptFile] = useState(null);
  const [receiptPreview, setReceiptPreview] = useState('');

  // UI / Submission state
  const [isLoading, setIsLoading] = useState(false);
  const [formErrors, setFormErrors] = useState({});

  // Populate or reset form whenever modal opens or expenseToEdit changes
  useEffect(() => {
    if (!isOpen) return;

    const allMemberIds = new Set(
      members.map((m) => (m.user?._id || m.user || m._id).toString())
    );

    if (expenseToEdit) {
      setTitle(expenseToEdit.title || '');
      setAmountRupees(paiseToRupees(expenseToEdit.amountPaise, true));
      setCategory(expenseToEdit.category || 'Food & Dining');

      const payerId = (
        expenseToEdit.paidBy?._id ||
        expenseToEdit.paidBy ||
        currentUserId
      ).toString();
      setPaidBy(payerId);

      const expDate = expenseToEdit.expenseDate
        ? parseISODate(expenseToEdit.expenseDate)?.iso || getLocalTodayISO()
        : getLocalTodayISO();
      setExpenseDate(expDate);

      setNotes(expenseToEdit.notes || '');
      const sType = expenseToEdit.splitType || 'EQUAL';
      setSplitType(sType);

      const splitUsers = new Set();
      const exactMap = {};
      const percentMap = {};

      if (Array.isArray(expenseToEdit.splits)) {
        expenseToEdit.splits.forEach((s) => {
          const uId = (s.user?._id || s.user).toString();
          splitUsers.add(uId);
          exactMap[uId] = paiseToRupees(s.owedPaise, true);
          percentMap[uId] = s.percent ? s.percent.toString() : '';
        });
      }

      setSelectedMemberIds(splitUsers.size > 0 ? splitUsers : allMemberIds);
      setExactAmounts(exactMap);
      setPercentAmounts(percentMap);
      setReceiptPreview(expenseToEdit.receiptUrl || '');
      setReceiptFile(null);
    } else {
      // Create new expense defaults
      setTitle('');
      setAmountRupees('');
      setCategory('Food & Dining');
      const defaultPayer =
        currentUserId ||
        (members[0]?.user?._id || members[0]?.user || members[0]?._id || '').toString();
      setPaidBy(defaultPayer);
      setExpenseDate(getLocalTodayISO());
      setNotes('');
      setSplitType('EQUAL');
      setSelectedMemberIds(allMemberIds);
      setExactAmounts({});
      setPercentAmounts({});
      setReceiptFile(null);
      setReceiptPreview('');
    }

    setFormErrors({});
  }, [isOpen, expenseToEdit, members, currentUserId]);

  if (!isOpen) return null;

  // Active integer paise of entered expense amount
  const totalAmountPaise = rupeesToPaise(amountRupees);

  // Equal Split calculations
  const equalCount = selectedMemberIds.size;
  const equalEstimatedPaise = equalCount > 0 ? Math.floor(totalAmountPaise / equalCount) : 0;

  // Exact Split calculations (in integer paise)
  let sumExactPaise = 0;
  for (const uId of selectedMemberIds) {
    const val = exactAmounts[uId] || '';
    sumExactPaise += rupeesToPaise(val);
  }
  const exactDiffPaise = totalAmountPaise - sumExactPaise;

  // Percent Split calculations
  let sumPercent = 0;
  for (const uId of selectedMemberIds) {
    const val = parseFloat(percentAmounts[uId]) || 0;
    sumPercent += val;
  }
  const percentDiff = Number((100 - sumPercent).toFixed(2));

  // Toggle member participation
  const toggleMember = (uId) => {
    const next = new Set(selectedMemberIds);
    if (next.has(uId)) {
      if (next.size > 1) {
        next.delete(uId);
      } else {
        toast.error('At least one member must participate in the expense.');
        return;
      }
    } else {
      next.add(uId);
    }
    setSelectedMemberIds(next);
  };

  const selectAllMembers = () => {
    const all = new Set(members.map((m) => (m.user?._id || m.user || m._id).toString()));
    setSelectedMemberIds(all);
  };

  // Auto-distribute percentages equally
  const distributePercentagesEqually = () => {
    if (selectedMemberIds.size === 0) return;
    const count = selectedMemberIds.size;
    const basePct = Number((100 / count).toFixed(2));
    const remainder = Number((100 - basePct * count).toFixed(2));

    const updated = { ...percentAmounts };
    let index = 0;
    for (const uId of selectedMemberIds) {
      if (index === 0) {
        updated[uId] = (basePct + remainder).toFixed(2);
      } else {
        updated[uId] = basePct.toFixed(2);
      }
      index++;
    }
    setPercentAmounts(updated);
  };

  // Handle Receipt file upload
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowed.includes(file.type)) {
      toast.error('Only JPEG, PNG, WEBP, or PDF files are allowed.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Receipt attachment size must be less than 5MB.');
      return;
    }

    setReceiptFile(file);
    if (file.type.startsWith('image/')) {
      setReceiptPreview(URL.createObjectURL(file));
    } else {
      setReceiptPreview('pdf');
    }
  };

  const removeReceipt = () => {
    setReceiptFile(null);
    setReceiptPreview('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Form Validation
  const validateForm = () => {
    const errors = {};

    if (!title.trim()) {
      errors.title = 'Expense title is required.';
    } else if (title.trim().length > 120) {
      errors.title = 'Title cannot exceed 120 characters.';
    }

    if (!amountRupees || totalAmountPaise <= 0) {
      errors.amount = 'Please enter a valid positive amount.';
    }

    if (!paidBy) {
      errors.paidBy = 'Please select who paid for the expense.';
    }

    if (selectedMemberIds.size === 0) {
      errors.splits = 'At least one member must participate in the split.';
    }

    if (splitType === 'EXACT') {
      if (sumExactPaise !== totalAmountPaise) {
        errors.exact = `The sum of member shares (${formatCurrency(sumExactPaise)}) must exactly equal the total expense amount (${formatCurrency(totalAmountPaise)}).`;
      }
    } else if (splitType === 'PERCENT') {
      if (Math.abs(sumPercent - 100) > 0.01) {
        errors.percent = `Total percentage shares must equal 100%. Current total: ${sumPercent.toFixed(2)}%.`;
      }
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Form Submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) {
      toast.error('Please resolve the errors highlighted in the form.');
      return;
    }

    try {
      setIsLoading(true);

      // Build participants payload
      let participantsPayload = [];

      if (splitType === 'EQUAL') {
        participantsPayload = Array.from(selectedMemberIds);
      } else if (splitType === 'EXACT') {
        participantsPayload = Array.from(selectedMemberIds).map((uId) => ({
          user: uId,
          owedPaise: rupeesToPaise(exactAmounts[uId] || '0'),
        }));
      } else if (splitType === 'PERCENT') {
        participantsPayload = Array.from(selectedMemberIds).map((uId) => ({
          user: uId,
          percent: parseFloat(percentAmounts[uId]) || 0,
        }));
      }

      if (receiptFile) {
        // Multipart FormData upload
        const formData = new FormData();
        formData.append('title', title.trim());
        formData.append('amountPaise', String(totalAmountPaise));
        formData.append('category', category);
        formData.append('paidBy', paidBy);
        formData.append('splitType', splitType);
        formData.append('participants', JSON.stringify(participantsPayload));
        formData.append('notes', notes.trim());
        formData.append('expenseDate', expenseDate);
        formData.append('receipt', receiptFile);

        if (isEditing) {
          await groupExpenseApi.updateExpense(groupId, expenseToEdit._id, formData);
          toast.success(`Expense "${title}" updated successfully.`);
        } else {
          await groupExpenseApi.createExpense(groupId, formData);
          toast.success(`Expense "${title}" recorded successfully.`);
        }
      } else {
        // Pure JSON payload
        const jsonPayload = {
          title: title.trim(),
          amountPaise: totalAmountPaise,
          category,
          paidBy,
          splitType,
          participants: participantsPayload,
          notes: notes.trim(),
          expenseDate,
          ...(isEditing && !receiptPreview ? { receiptUrl: '' } : {}),
        };

        if (isEditing) {
          await groupExpenseApi.updateExpense(groupId, expenseToEdit._id, jsonPayload);
          toast.success(`Expense "${title}" updated successfully.`);
        } else {
          await groupExpenseApi.createExpense(groupId, jsonPayload);
          toast.success(`Expense "${title}" recorded successfully.`);
        }
      }

      // Invalidate relevant TanStack queries for instant reactivity
      queryClient.invalidateQueries({ queryKey: ['group-expenses', groupId] });
      queryClient.invalidateQueries({ queryKey: ['group-balances', groupId] });
      queryClient.invalidateQueries({ queryKey: ['group-activity', groupId] });
      queryClient.invalidateQueries({ queryKey: ['group', groupId] });

      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      console.error('Expense submit error:', err);
      const apiMessage =
        err.response?.data?.message ||
        err.response?.data?.errors?.[0]?.message ||
        'Failed to save expense. Please check your inputs.';
      toast.error(apiMessage);
      setFormErrors((prev) => ({ ...prev, server: apiMessage }));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-xs animate-in fade-in duration-200 overflow-y-auto">
      <div className="bg-[#151F32] border border-[#1E293B] rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden my-auto flex flex-col max-h-[92dvh]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-[#1E293B] bg-[#0F172A]/70 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#10B981]/15 border border-[#10B981]/30 text-[#10B981]">
              <Receipt className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#F1F5F9]">
                {isEditing ? 'Edit Expense' : 'Add Group Expense'}
              </h2>
              <p className="text-xs text-[#94A3B8]">
                {isEditing
                  ? 'Update details or adjust member shares'
                  : 'Log a shared expense and calculate participant splits'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#1E293B] transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Form Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-5 sm:space-y-6 overflow-y-auto flex-1">
          {formErrors.server && (
            <div className="p-3.5 rounded-xl bg-[#FB7185]/15 border border-[#FB7185]/30 flex items-start gap-3 text-xs text-[#FB7185]">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{formErrors.server}</span>
            </div>
          )}

          {/* Core Info Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Title */}
            <div className="sm:col-span-2 space-y-1.5">
              <label className="text-xs font-semibold text-[#F1F5F9]">
                Expense Title <span className="text-[#FB7185]">*</span>
              </label>
              <Input
                placeholder="e.g. Seafood Dinner, Villa Booking, Fuel"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={120}
                required
              />
              {formErrors.title && (
                <p className="text-[11px] text-[#FB7185] font-medium">{formErrors.title}</p>
              )}
            </div>

            {/* Total Amount in Rupees */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#F1F5F9]">
                Total Amount (₹) <span className="text-[#FB7185]">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-[#94A3B8]">
                  ₹
                </span>
                <Input
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="0.00"
                  value={amountRupees}
                  onChange={(e) => setAmountRupees(e.target.value)}
                  className="pl-8 text-base font-bold text-[#10B981]"
                  required
                />
              </div>
              {formErrors.amount && (
                <p className="text-[11px] text-[#FB7185] font-medium">{formErrors.amount}</p>
              )}
            </div>

            {/* Category */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#F1F5F9]">Category</label>
              <Select
                value={category}
                onChange={(val) => setCategory(val?.target ? val.target.value : val)}
                options={EXPENSE_CATEGORIES}
              />
            </div>

            {/* Paid By */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#F1F5F9]">
                Paid By <span className="text-[#FB7185]">*</span>
              </label>
              <Select
                value={paidBy}
                onChange={(val) => {
                  const selectedId = val?.target ? val.target.value : val;
                  setPaidBy(selectedId);
                  if (formErrors.paidBy) {
                    setFormErrors((prev) => ({ ...prev, paidBy: '' }));
                  }
                }}
                options={members.map((m) => {
                  const uId = (m.user?._id || m.user || m._id).toString();
                  const uName = m.user?.name || m.name || 'Member';
                  const isYou = uId === currentUserId;
                  return {
                    value: uId,
                    label: `${uName} ${isYou ? '(You)' : ''}`.trim(),
                  };
                })}
                placeholder="Select who paid..."
                error={formErrors.paidBy}
              />
              {formErrors.paidBy && (
                <p className="text-[11px] text-[#FB7185] font-medium">{formErrors.paidBy}</p>
              )}
            </div>

            {/* Expense Date */}
            <div className="space-y-1.5">
              <DatePicker
                label="Expense Date"
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                required
              />
            </div>
          </div>

          {/* Split Type Selector */}
          <div className="space-y-3 pt-2 border-t border-[#1E293B]">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[#F1F5F9] flex items-center gap-1.5">
                <Users className="h-4 w-4 text-[#10B981]" />
                Select Splitting Method
              </label>
              <span className="text-[11px] text-[#94A3B8]">
                {selectedMemberIds.size} of {members.length} members involved
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {SPLIT_TYPES.map((type) => {
                const IconComponent = type.icon;
                const isSelected = splitType === type.id;
                return (
                  <button
                    key={type.id}
                    type="button"
                    onClick={() => setSplitType(type.id)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#10B981]/15 border-[#10B981] shadow-xs'
                        : 'bg-[#0F172A] border-[#1E293B] hover:border-[#10B981]/40'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <IconComponent
                        className={`h-4 w-4 shrink-0 ${
                          isSelected ? 'text-[#10B981]' : 'text-[#94A3B8]'
                        }`}
                      />
                      <span
                        className={`text-xs font-bold ${
                          isSelected ? 'text-[#10B981]' : 'text-[#F1F5F9]'
                        }`}
                      >
                        {type.label}
                      </span>
                    </div>
                    <p className="text-[10px] text-[#64748B] mt-1 line-clamp-1 sm:line-clamp-2">
                      {type.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dynamic Splitting Interface */}
          <div className="p-4 rounded-xl bg-[#0F172A] border border-[#1E293B] space-y-4">
            {/* Quick Actions Bar */}
            <div className="flex items-center justify-between text-xs pb-3 border-b border-[#1E293B]/70">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[#94A3B8]">Participants:</span>
                <Badge variant="teal">{selectedMemberIds.size} selected</Badge>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={selectAllMembers}
                  className="text-[11px] text-[#10B981] hover:underline cursor-pointer"
                >
                  Select All
                </button>
                {splitType === 'PERCENT' && (
                  <>
                    <span className="text-[#64748B]">•</span>
                    <button
                      type="button"
                      onClick={distributePercentagesEqually}
                      className="text-[11px] text-[#2DD4BF] hover:underline cursor-pointer"
                    >
                      Split Equally (%)
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Split Type 1: EQUAL SPLIT */}
            {splitType === 'EQUAL' && (
              <div className="space-y-3">
                <div className="p-3 rounded-lg bg-[#151F32] border border-[#1E293B] flex items-center justify-between">
                  <div>
                    <span className="text-xs text-[#94A3B8]">Estimated Share per Member:</span>
                    <p className="text-base font-bold text-[#10B981] mt-0.5">
                      {formatCurrency(equalEstimatedPaise)}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-[11px] text-[#94A3B8]">Total Amount:</span>
                    <p className="text-xs font-semibold text-[#F1F5F9]">
                      {formatCurrency(totalAmountPaise)}
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">
                    Check members sharing this expense:
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {members.map((m) => {
                      const uId = (m.user?._id || m.user || m._id).toString();
                      const uName = m.user?.name || m.name || 'Member';
                      const isSelected = selectedMemberIds.has(uId);
                      return (
                        <div
                          key={uId}
                          onClick={() => toggleMember(uId)}
                          className={`flex items-center justify-between p-2.5 rounded-xl border transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-[#10B981]/10 border-[#10B981]/50'
                              : 'bg-[#151F32]/50 border-[#1E293B] opacity-60 hover:opacity-100'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className={`w-4 h-4 rounded-sm flex items-center justify-center border transition-colors ${
                                isSelected
                                  ? 'bg-[#10B981] border-[#10B981] text-[#0B1120]'
                                  : 'border-[#64748B]'
                              }`}
                            >
                              {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                            </div>
                            <span className="text-xs font-medium text-[#F1F5F9] truncate">
                              {uName} {uId === currentUserId ? '(You)' : ''}
                            </span>
                          </div>
                          {isSelected && (
                            <span className="text-xs font-mono font-semibold text-[#10B981]">
                              ~{formatCurrency(equalEstimatedPaise)}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-[#0B1120]/60 border border-[#1E293B] flex items-start gap-2 text-[11px] text-[#94A3B8]">
                  <HelpCircle className="h-3.5 w-3.5 text-[#2DD4BF] shrink-0 mt-0.5" />
                  <span>
                    Remainder paise are deterministically allocated by the backend so that
                    individual shares sum exactly to ₹{(totalAmountPaise / 100).toFixed(2)} with zero
                    penny loss.
                  </span>
                </div>
              </div>
            )}

            {/* Split Type 2: EXACT SPLIT */}
            {splitType === 'EXACT' && (
              <div className="space-y-3">
                {/* Status Indicator */}
                <div
                  className={`p-3 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 ${
                    exactDiffPaise === 0
                      ? 'bg-[#10B981]/15 border-[#10B981]/40 text-[#10B981]'
                      : exactDiffPaise > 0
                      ? 'bg-[#FBBF24]/15 border-[#FBBF24]/40 text-[#FBBF24]'
                      : 'bg-[#FB7185]/15 border-[#FB7185]/40 text-[#FB7185]'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    <Calculator className="h-4 w-4 shrink-0" />
                    <span>
                      {exactDiffPaise === 0
                        ? 'Exact match! (Total allocated matches expense)'
                        : exactDiffPaise > 0
                        ? `Remaining to allocate: ${formatCurrency(exactDiffPaise)}`
                        : `Over allocated by: ${formatCurrency(Math.abs(exactDiffPaise))}`}
                    </span>
                  </div>
                  <div className="text-xs font-mono font-bold self-end sm:self-auto shrink-0">
                    {formatCurrency(sumExactPaise)} / {formatCurrency(totalAmountPaise)}
                  </div>
                </div>

                <div className="space-y-2">
                  {members.map((m) => {
                    const uId = (m.user?._id || m.user || m._id).toString();
                    const uName = m.user?.name || m.name || 'Member';
                    const isSelected = selectedMemberIds.has(uId);
                    return (
                      <div
                        key={uId}
                        className={`flex items-center justify-between p-2.5 rounded-xl border gap-3 ${
                          isSelected
                            ? 'bg-[#151F32] border-[#1E293B]'
                            : 'bg-[#151F32]/40 border-[#1E293B] opacity-50'
                        }`}
                      >
                        <div
                          onClick={() => toggleMember(uId)}
                          className="flex items-center gap-2.5 cursor-pointer min-w-0 flex-1"
                        >
                          <div
                            className={`w-4 h-4 rounded-sm flex items-center justify-center border transition-colors ${
                              isSelected
                                ? 'bg-[#10B981] border-[#10B981] text-[#0B1120]'
                                : 'border-[#64748B]'
                            }`}
                          >
                            {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                          </div>
                          <span className="text-xs font-medium text-[#F1F5F9] truncate">
                            {uName} {uId === currentUserId ? '(You)' : ''}
                          </span>
                        </div>

                        {isSelected && (
                          <div className="flex items-center gap-1.5 w-32 shrink-0">
                            <span className="text-xs font-bold text-[#94A3B8]">₹</span>
                            <Input
                              type="number"
                              step="0.01"
                              min="0"
                              placeholder="0.00"
                              value={exactAmounts[uId] || ''}
                              onChange={(e) =>
                                setExactAmounts({ ...exactAmounts, [uId]: e.target.value })
                              }
                              className="text-xs font-mono font-bold text-right py-1.5 h-8"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Split Type 3: PERCENT SPLIT */}
            {splitType === 'PERCENT' && (
              <div className="space-y-3">
                {/* Status Indicator */}
                <div
                  className={`p-3 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 ${
                    Math.abs(percentDiff) <= 0.01
                      ? 'bg-[#10B981]/15 border-[#10B981]/40 text-[#10B981]'
                      : 'bg-[#FB7185]/15 border-[#FB7185]/40 text-[#FB7185]'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    <Percent className="h-4 w-4 shrink-0" />
                    <span>
                      {Math.abs(percentDiff) <= 0.01
                        ? 'Percentages sum to 100%!'
                        : percentDiff > 0
                        ? `Remaining percentage: ${percentDiff}% needed`
                        : `Exceeds 100% by ${Math.abs(percentDiff)}%`}
                    </span>
                  </div>
                  <div className="text-xs font-mono font-bold self-end sm:self-auto shrink-0">
                    {sumPercent.toFixed(2)}% / 100%
                  </div>
                </div>

                <div className="space-y-2">
                  {members.map((m) => {
                    const uId = (m.user?._id || m.user || m._id).toString();
                    const uName = m.user?.name || m.name || 'Member';
                    const isSelected = selectedMemberIds.has(uId);
                    const userPct = parseFloat(percentAmounts[uId]) || 0;
                    const estimatedSharePaise = Math.round((totalAmountPaise * userPct) / 100);

                    return (
                      <div
                        key={uId}
                        className={`flex items-center justify-between p-2.5 rounded-xl border gap-3 ${
                          isSelected
                            ? 'bg-[#151F32] border-[#1E293B]'
                            : 'bg-[#151F32]/40 border-[#1E293B] opacity-50'
                        }`}
                      >
                        <div
                          onClick={() => toggleMember(uId)}
                          className="flex items-center gap-2.5 cursor-pointer min-w-0 flex-1"
                        >
                          <div
                            className={`w-4 h-4 rounded-sm flex items-center justify-center border transition-colors ${
                              isSelected
                                ? 'bg-[#10B981] border-[#10B981] text-[#0B1120]'
                                : 'border-[#64748B]'
                            }`}
                          >
                            {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                          </div>
                          <span className="text-xs font-medium text-[#F1F5F9] truncate">
                            {uName} {uId === currentUserId ? '(You)' : ''}
                          </span>
                        </div>

                        {isSelected && (
                          <div className="flex items-center gap-3 shrink-0">
                            <span className="text-[11px] font-mono text-[#94A3B8]">
                              ~{formatCurrency(estimatedSharePaise)}
                            </span>
                            <div className="flex items-center gap-1 w-24">
                              <Input
                                type="number"
                                step="0.01"
                                min="0"
                                max="100"
                                placeholder="0"
                                value={percentAmounts[uId] || ''}
                                onChange={(e) =>
                                  setPercentAmounts({ ...percentAmounts, [uId]: e.target.value })
                                }
                                className="text-xs font-mono font-bold text-right py-1.5 h-8 pr-1"
                              />
                              <span className="text-xs text-[#94A3B8] font-bold">%</span>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Notes & Receipt Upload */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#1E293B]">
            {/* Notes */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#F1F5F9]">Notes (Optional)</label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={500}
                rows={3}
                placeholder="Additional details, itemized breakdown, or context..."
                className="w-full bg-[#0F172A] border border-[#1E293B] rounded-xl p-3 text-xs text-[#F1F5F9] focus:outline-hidden focus:border-[#10B981] resize-none"
              />
            </div>

            {/* Receipt Upload */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#F1F5F9]">
                Receipt / Invoice Attachment
              </label>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept="image/jpeg,image/png,image/webp,application/pdf"
                className="hidden"
              />

              {receiptPreview ? (
                <div className="p-3 rounded-xl bg-[#0F172A] border border-[#1E293B] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    {receiptPreview === 'pdf' || isPdfUrl(receiptPreview) ? (
                      <div className="p-2 rounded-lg bg-[#FB7185]/20 text-[#FB7185] text-xs font-bold">
                        PDF
                      </div>
                    ) : (
                      <img
                        src={receiptPreview}
                        alt="Receipt preview"
                        className="h-10 w-10 object-cover rounded-lg border border-[#1E293B]"
                      />
                    )}
                    <span className="text-xs text-[#F1F5F9] truncate">
                      {receiptFile ? receiptFile.name : 'Attached Receipt'}
                    </span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={removeReceipt}
                    className="text-[#FB7185] hover:bg-[#FB7185]/10 px-2 h-8"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full p-4 rounded-xl border border-dashed border-[#1E293B] hover:border-[#10B981]/50 bg-[#0F172A]/40 flex flex-col items-center justify-center gap-1.5 text-xs text-[#94A3B8] transition-colors cursor-pointer group"
                >
                  <Upload className="h-4 w-4 text-[#64748B] group-hover:text-[#10B981] transition-colors" />
                  <span>Click to attach photo or PDF (max 5MB)</span>
                </button>
              )}
            </div>
          </div>

          {/* Modal Footer */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#1E293B]">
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
              disabled={
                isLoading ||
                (splitType === 'EXACT' && exactDiffPaise !== 0) ||
                (splitType === 'PERCENT' && Math.abs(percentDiff) > 0.01)
              }
            >
              <Sparkles className="h-4 w-4 mr-1.5" />
              {isEditing ? 'Save Changes' : 'Record Expense'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

