import { useState, useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  X,
  Coins,
  ArrowRight,
  Upload,
  Calendar,
  AlertCircle,
  HelpCircle,
  Sparkles,
  ShieldAlert,
  Check,
} from 'lucide-react';
import { toast } from 'sonner';
import { groupExpenseApi } from '../../api/groupExpenseApi';
import { formatCurrency, rupeesToPaise, paiseToRupees } from '../../lib/formatCurrency';
import Button from '../ui/Button';
import Input from '../ui/Input';
import Select from '../ui/Select';
import DatePicker from '../ui/DatePicker';
import Badge from '../ui/Badge';
import ConfirmDialog from '../personal/ConfirmDialog';
import { getLocalTodayISO } from '../../lib/dateUtils';

const PAYMENT_METHODS = [
  { value: 'UPI', label: 'UPI (GPay / PhonePe / Paytm)' },
  { value: 'Cash', label: 'Cash' },
  { value: 'Bank Transfer', label: 'Bank Transfer / IMPS / NEFT' },
  { value: 'Other', label: 'Other' },
];

export default function SettlementModal({
  isOpen,
  groupId,
  members = [],
  currentUserId = '',
  initialData = null,
  onClose,
  onSuccess,
}) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef(null);

  // Form state
  const [payerId, setPayerId] = useState('');
  const [payeeId, setPayeeId] = useState('');
  const [amountRupees, setAmountRupees] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [settledAt, setSettledAt] = useState(() => getLocalTodayISO());
  const [notes, setNotes] = useState('');
  const [proofFile, setProofFile] = useState(null);
  const [proofPreview, setProofPreview] = useState('');

  // Confirmation step state
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!isOpen) return;

    if (initialData) {
      if (initialData.payerId) setPayerId(initialData.payerId.toString());
      else setPayerId(currentUserId);

      if (initialData.payeeId) setPayeeId(initialData.payeeId.toString());
      else {
        const other = members.find(
          (m) => (m.user?._id || m.user || m._id).toString() !== (initialData.payerId || currentUserId)
        );
        setPayeeId(other ? (other.user?._id || other.user || other._id).toString() : '');
      }

      if (initialData.amountPaise) {
        setAmountRupees(paiseToRupees(initialData.amountPaise, true));
      } else {
        setAmountRupees('');
      }
    } else {
      setPayerId(currentUserId);
      const other = members.find(
        (m) => (m.user?._id || m.user || m._id).toString() !== currentUserId
      );
      setPayeeId(other ? (other.user?._id || other.user || other._id).toString() : '');
      setAmountRupees('');
    }

    setPaymentMethod('UPI');
    setSettledAt(getLocalTodayISO());
    setNotes('');
    setProofFile(null);
    setProofPreview('');
    setErrors({});
  }, [isOpen, initialData, members, currentUserId]);

  if (!isOpen) return null;

  const totalAmountPaise = rupeesToPaise(amountRupees);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowed.includes(file.type)) {
      toast.error('Only JPEG, PNG, WEBP, or PDF files are allowed.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Proof file size must be less than 5MB.');
      return;
    }

    setProofFile(file);
    if (file.type.startsWith('image/')) {
      setProofPreview(URL.createObjectURL(file));
    } else {
      setProofPreview('pdf');
    }
  };

  const removeProof = () => {
    setProofFile(null);
    setProofPreview('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const validate = () => {
    const errs = {};

    if (!payerId) {
      errs.payerId = 'Please select a paying member.';
    }

    if (!payeeId) {
      errs.payeeId = 'Please select a receiving member.';
    }

    if (payerId && payeeId && payerId === payeeId) {
      errs.payeeId = 'Payer and receiver cannot be the same user.';
    }

    if (!amountRupees || totalAmountPaise <= 0) {
      errs.amount = 'Please enter a valid positive settlement amount.';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handlePromptSubmit = (e) => {
    e.preventDefault();
    if (!validate()) {
      toast.error('Please resolve the errors highlighted in the form.');
      return;
    }
    // Open confirmation dialog before actual API call
    setIsConfirmOpen(true);
  };

  const executeRecordSettlement = async () => {
    try {
      setIsLoading(true);

      if (proofFile) {
        const formData = new FormData();
        formData.append('payerId', payerId);
        formData.append('payeeId', payeeId);
        formData.append('amountPaise', String(totalAmountPaise));
        formData.append('paymentMethod', paymentMethod);
        formData.append('settledAt', settledAt);
        formData.append('notes', notes.trim());
        formData.append('proof', proofFile);

        await groupExpenseApi.recordSettlement(groupId, formData);
      } else {
        const jsonPayload = {
          payerId,
          payeeId,
          amountPaise: totalAmountPaise,
          paymentMethod,
          settledAt,
          notes: notes.trim(),
        };

        await groupExpenseApi.recordSettlement(groupId, jsonPayload);
      }

      toast.success(
        `Settlement of ${formatCurrency(totalAmountPaise)} recorded successfully!`
      );

      // Invalidate relevant queries
      queryClient.invalidateQueries({ queryKey: ['group-balances', groupId] });
      queryClient.invalidateQueries({ queryKey: ['group-settlements', groupId] });
      queryClient.invalidateQueries({ queryKey: ['group-activity', groupId] });
      queryClient.invalidateQueries({ queryKey: ['group', groupId] });

      setIsConfirmOpen(false);
      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      console.error('Record settlement error:', err);
      const apiMessage =
        err.response?.data?.message ||
        err.response?.data?.errors?.[0]?.message ||
        'Failed to record settlement.';
      toast.error(apiMessage);
      setErrors((prev) => ({ ...prev, server: apiMessage }));
      setIsConfirmOpen(false);
    } finally {
      setIsLoading(false);
    }
  };

  const payerMember = members.find(
    (m) => (m.user?._id || m.user || m._id).toString() === payerId
  );
  const payeeMember = members.find(
    (m) => (m.user?._id || m.user || m._id).toString() === payeeId
  );

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-xs animate-in fade-in duration-200 overflow-y-auto">
        <div className="bg-[#151F32] border border-[#1E293B] rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden my-auto flex flex-col max-h-[92dvh]">
          {/* Header */}
          <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-[#1E293B] bg-[#0F172A]/70 shrink-0">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-[#2DD4BF]/15 border border-[#2DD4BF]/30 text-[#2DD4BF]">
                <Coins className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[#F1F5F9]">Record Settlement</h2>
                <p className="text-xs text-[#94A3B8]">
                  Log an off-platform payment between members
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

          {/* Form */}
          <form onSubmit={handlePromptSubmit} className="p-4 sm:p-6 space-y-4 sm:space-y-5 overflow-y-auto flex-1">
            {errors.server && (
              <div className="p-3.5 rounded-xl bg-[#FB7185]/15 border border-[#FB7185]/30 flex items-start gap-3 text-xs text-[#FB7185]">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{errors.server}</span>
              </div>
            )}

            {/* Crucial Banking / Verification Advisory */}
            <div className="p-3.5 rounded-xl bg-[#0F172A] border border-[#1E293B] flex items-start gap-2.5 text-xs text-[#94A3B8]">
              <ShieldAlert className="h-4 w-4 text-[#FBBF24] shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                Recording a settlement marks outstanding debt as resolved in this group ledger.
                SettleFlow <strong>does not verify</strong> bank accounts or process actual
                money transfers.
              </p>
            </div>

            {/* Payer and Payee Selection */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Payer */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#F1F5F9]">
                  Who Paid? (Payer) <span className="text-[#FB7185]">*</span>
                </label>
                <Select
                  value={payerId}
                  onChange={(val) => {
                    const id = val?.target ? val.target.value : val;
                    setPayerId(id);
                    if (errors.payerId) setErrors((prev) => ({ ...prev, payerId: '' }));
                  }}
                  placeholder="Select payer..."
                  options={members.map((m) => {
                    const uId = (m.user?._id || m.user || m._id).toString();
                    const uName = m.user?.name || m.name || 'Member';
                    return {
                      value: uId,
                      label: `${uName} ${uId === currentUserId ? '(You)' : ''}`.trim(),
                    };
                  })}
                  error={errors.payerId}
                />
                {errors.payerId && (
                  <p className="text-[11px] text-[#FB7185]">{errors.payerId}</p>
                )}
              </div>

              {/* Payee */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#F1F5F9]">
                  Who Received? (Payee) <span className="text-[#FB7185]">*</span>
                </label>
                <Select
                  value={payeeId}
                  onChange={(val) => {
                    const id = val?.target ? val.target.value : val;
                    setPayeeId(id);
                    if (errors.payeeId) setErrors((prev) => ({ ...prev, payeeId: '' }));
                  }}
                  placeholder="Select payee..."
                  options={members
                    .filter((m) => (m.user?._id || m.user || m._id).toString() !== payerId)
                    .map((m) => {
                      const uId = (m.user?._id || m.user || m._id).toString();
                      const uName = m.user?.name || m.name || 'Member';
                      return {
                        value: uId,
                        label: `${uName} ${uId === currentUserId ? '(You)' : ''}`.trim(),
                      };
                    })}
                  error={errors.payeeId}
                />
                {errors.payeeId && (
                  <p className="text-[11px] text-[#FB7185]">{errors.payeeId}</p>
                )}
              </div>
            </div>

            {/* Amount and Payment Method */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Amount */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#F1F5F9]">
                  Settlement Amount (₹) <span className="text-[#FB7185]">*</span>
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
                    className="pl-8 text-base font-bold text-[#2DD4BF]"
                    required
                  />
                </div>
                {errors.amount && (
                  <p className="text-[11px] text-[#FB7185]">{errors.amount}</p>
                )}
              </div>

              {/* Payment Method */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#F1F5F9]">Payment Method</label>
                <Select
                  value={paymentMethod}
                  onChange={(val) => setPaymentMethod(val?.target ? val.target.value : val)}
                  options={PAYMENT_METHODS}
                />
              </div>
            </div>

            {/* Settlement Date */}
            <div className="space-y-1.5">
              <DatePicker
                label="Settlement Date"
                value={settledAt}
                onChange={(e) => setSettledAt(e.target.value)}
                required
              />
            </div>

            {/* Notes */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#F1F5F9]">
                Notes / Reference ID (Optional)
              </label>
              <Input
                placeholder="e.g. GPay UPI Txn #123456789, Hand cash"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={300}
              />
            </div>

            {/* Proof Attachment */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#F1F5F9]">
                Payment Screenshot / Receipt (Optional)
              </label>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept="image/jpeg,image/png,image/webp,application/pdf"
                className="hidden"
              />

              {proofPreview ? (
                <div className="p-3 rounded-xl bg-[#0F172A] border border-[#1E293B] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    {proofPreview === 'pdf' ? (
                      <div className="p-2 rounded-lg bg-[#FB7185]/20 text-[#FB7185] text-xs font-bold">
                        PDF
                      </div>
                    ) : (
                      <img
                        src={proofPreview}
                        alt="Proof preview"
                        className="h-10 w-10 object-cover rounded-lg border border-[#1E293B]"
                      />
                    )}
                    <span className="text-xs text-[#F1F5F9] truncate">
                      {proofFile?.name || 'Attached Proof'}
                    </span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={removeProof}
                    className="text-[#FB7185] hover:bg-[#FB7185]/10 px-2 h-8"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full p-4 rounded-xl border border-dashed border-[#1E293B] hover:border-[#2DD4BF]/50 bg-[#0F172A]/40 flex flex-col items-center justify-center gap-1 text-xs text-[#94A3B8] transition-colors cursor-pointer group"
                >
                  <Upload className="h-4 w-4 text-[#64748B] group-hover:text-[#2DD4BF] transition-colors" />
                  <span>Click to attach payment screenshot (max 5MB)</span>
                </button>
              )}
            </div>

            {/* Footer Actions */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#1E293B]">
              <Button type="button" variant="ghost" size="sm" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm">
                <Coins className="h-4 w-4 mr-1.5" />
                Record Settlement
              </Button>
            </div>
          </form>
        </div>
      </div>

      {/* Confirmation Step Dialog */}
      <ConfirmDialog
        isOpen={isConfirmOpen}
        title="Confirm Settlement Record"
        message={`Record that ${payerMember?.user?.name || 'Payer'} paid ${formatCurrency(
          totalAmountPaise
        )} to ${payeeMember?.user?.name || 'Payee'} via ${paymentMethod}? Both member balances will update immediately.`}
        confirmLabel="Confirm & Record"
        isDestructive={false}
        isLoading={isLoading}
        onConfirm={executeRecordSettlement}
        onCancel={() => setIsConfirmOpen(false)}
      />
    </>
  );
}

