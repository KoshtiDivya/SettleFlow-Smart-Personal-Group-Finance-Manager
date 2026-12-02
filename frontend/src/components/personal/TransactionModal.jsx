import { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { X, Upload, Plus, FileText, Image as ImageIcon, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { personalApi } from '../../api/personalApi';
import Button from '../ui/Button';
import Input from '../ui/Input';
import Select from '../ui/Select';
import DatePicker from '../ui/DatePicker';
import CategoryModal from './CategoryModal';
import { getLocalTodayISO, parseISODate } from '../../lib/dateUtils';
import { isPdfUrl } from '../../lib/fileUtils';

const PAYMENT_METHODS = [
  { value: 'UPI', label: 'UPI (GPay / PhonePe / Paytm)' },
  { value: 'Cash', label: 'Cash' },
  { value: 'Credit Card', label: 'Credit Card' },
  { value: 'Debit Card', label: 'Debit Card' },
  { value: 'Net Banking', label: 'Net Banking' },
  { value: 'Other', label: 'Other' },
];

export default function TransactionModal({
  isOpen,
  initialType = 'EXPENSE',
  transactionToEdit = null,
  onClose,
  onSuccess,
}) {
  const queryClient = useQueryClient();

  const isEditing = Boolean(transactionToEdit);

  // Form State
  const [type, setType] = useState(initialType);
  const [title, setTitle] = useState('');
  const [amountRupees, setAmountRupees] = useState('');
  const [category, setCategory] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [date, setDate] = useState(() => getLocalTodayISO());
  const [notes, setNotes] = useState('');
  const [isRecurring, setIsRecurring] = useState(false);
  const [receiptFile, setReceiptFile] = useState(null);
  const [receiptPreview, setReceiptPreview] = useState('');
  const [existingReceiptUrl, setExistingReceiptUrl] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);

  // Fetch categories
  const { data: categoriesData } = useQuery({
    queryKey: ['personal', 'categories'],
    queryFn: personalApi.getCategories,
    staleTime: 5 * 60 * 1000,
  });

  const categories =
    type === 'INCOME'
      ? categoriesData?.data?.income || []
      : categoriesData?.data?.expense || [];

  // Reset or populate state on open/change
  useEffect(() => {
    if (!isOpen) return;

    if (transactionToEdit) {
      setType(transactionToEdit.type || 'EXPENSE');
      setTitle(transactionToEdit.title || '');
      setAmountRupees(
        transactionToEdit.amountPaise ? (transactionToEdit.amountPaise / 100).toString() : ''
      );
      setCategory(transactionToEdit.category || '');
      setPaymentMethod(transactionToEdit.paymentMethod || 'UPI');
      setDate(
        transactionToEdit.date
          ? parseISODate(transactionToEdit.date)?.iso || getLocalTodayISO()
          : getLocalTodayISO()
      );
      setNotes(transactionToEdit.notes || '');
      setIsRecurring(Boolean(transactionToEdit.isRecurring));
      setExistingReceiptUrl(transactionToEdit.receiptUrl || '');
      setReceiptFile(null);
      setReceiptPreview('');
    } else {
      setType(initialType);
      setTitle('');
      setAmountRupees('');
      setCategory('');
      setPaymentMethod('UPI');
      setDate(getLocalTodayISO());
      setNotes('');
      setIsRecurring(false);
      setExistingReceiptUrl('');
      setReceiptFile(null);
      setReceiptPreview('');
    }
    setError('');
  }, [isOpen, transactionToEdit, initialType]);

  // Set default category when categories load if not selected
  useEffect(() => {
    if (categories.length > 0 && !category) {
      setCategory(categories[0].name);
    }
  }, [categories, category]);

  if (!isOpen) return null;

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowed.includes(file.type)) {
      toast.error('Only JPEG, PNG, WEBP, or PDF files are supported for receipts.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Receipt attachment must be under 5MB.');
      return;
    }

    setReceiptFile(file);
    if (file.type === 'application/pdf') {
      setReceiptPreview('pdf');
    } else {
      setReceiptPreview(URL.createObjectURL(file));
    }
  };

  const removeReceipt = () => {
    setReceiptFile(null);
    setReceiptPreview('');
    setExistingReceiptUrl('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const parsedAmount = parseFloat(amountRupees);
    if (!parsedAmount || parsedAmount <= 0) {
      setError('Please enter a valid positive amount.');
      return;
    }

    if (!title.trim()) {
      setError('Title is required.');
      return;
    }

    if (!category.trim()) {
      setError('Please select or create a category.');
      return;
    }

    const amountPaise = Math.round(parsedAmount * 100);

    try {
      setIsLoading(true);

      // Determine if we need multipart FormData (if new file uploaded)
      if (receiptFile) {
        const formData = new FormData();
        formData.append('type', type);
        formData.append('title', title.trim());
        formData.append('amountPaise', amountPaise);
        formData.append('category', category.trim());
        formData.append('paymentMethod', paymentMethod);
        formData.append('date', date);
        formData.append('notes', notes.trim());
        formData.append('isRecurring', isRecurring ? 'true' : 'false');
        formData.append('receipt', receiptFile);

        if (isEditing) {
          await personalApi.updateTransaction(transactionToEdit._id, formData);
        } else {
          await personalApi.createTransaction(formData);
        }
      } else {
        // Plain JSON payload
        const payload = {
          type,
          title: title.trim(),
          amountPaise,
          category: category.trim(),
          paymentMethod,
          date,
          notes: notes.trim(),
          isRecurring,
          receiptUrl: existingReceiptUrl,
        };

        if (isEditing) {
          await personalApi.updateTransaction(transactionToEdit._id, payload);
        } else {
          await personalApi.createTransaction(payload);
        }
      }

      toast.success(
        isEditing
          ? 'Transaction updated successfully!'
          : `${type === 'INCOME' ? 'Income' : 'Expense'} recorded successfully!`
      );

      // Invalidate relevant React Query caches
      queryClient.invalidateQueries({ queryKey: ['personal', 'transactions'] });
      queryClient.invalidateQueries({ queryKey: ['personal', 'analytics'] });
      queryClient.invalidateQueries({ queryKey: ['personal', 'budgets'] });

      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      const msg =
        err.response?.data?.errors?.[0]?.message ||
        err.response?.data?.message ||
        'Failed to save transaction.';
      setError(msg);
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-xs animate-in fade-in duration-200">
        <div className="bg-[#151F32] border border-[#1E293B] rounded-2xl max-w-xl w-full p-4 sm:p-6 shadow-2xl relative max-h-[92dvh] overflow-y-auto">
          {/* Close button */}
          <button
            onClick={onClose}
            className="absolute top-3.5 sm:top-4 right-3.5 sm:right-4 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#1E293B] transition-colors"
            aria-label="Close modal"
          >
            <X className="h-5 w-5 sm:h-4 sm:w-4" />
          </button>

          {/* Title Header */}
          <div className="flex items-center gap-3 mb-5">
            <div
              className={`p-2 rounded-xl border ${
                type === 'INCOME'
                  ? 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/30'
                  : 'bg-[#FB7185]/15 text-[#FB7185] border-[#FB7185]/30'
              }`}
            >
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#F1F5F9]">
                {isEditing ? 'Edit Transaction' : 'Record Transaction'}
              </h3>
              <p className="text-xs text-[#94A3B8]">
                {isEditing ? 'Update transaction details' : 'Add new entry to your personal ledger'}
              </p>
            </div>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-[#FB7185]/15 border border-[#FB7185]/30 text-xs text-[#FB7185]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Income / Expense Switcher */}
            <div>
              <label className="block text-xs font-semibold text-[#94A3B8] uppercase tracking-wider mb-1.5">
                Transaction Type
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setType('EXPENSE');
                    setCategory('');
                  }}
                  className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                    type === 'EXPENSE'
                      ? 'bg-[#FB7185]/20 border-[#FB7185]/50 text-[#FB7185] shadow-sm'
                      : 'bg-[#0B1120] border-[#1E293B] text-[#94A3B8] hover:text-[#F1F5F9]'
                  }`}
                >
                  - Expense
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setType('INCOME');
                    setCategory('');
                  }}
                  className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                    type === 'INCOME'
                      ? 'bg-[#10B981]/20 border-[#10B981]/50 text-[#10B981] shadow-sm'
                      : 'bg-[#0B1120] border-[#1E293B] text-[#94A3B8] hover:text-[#F1F5F9]'
                  }`}
                >
                  + Income
                </button>
              </div>
            </div>

            {/* Title & Amount Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Title / Description"
                placeholder="e.g. Grocery store, Client payment"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />

              <div>
                <label className="block text-xs font-semibold text-[#94A3B8] uppercase tracking-wider mb-1.5">
                  Amount (₹ INR)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-[#10B981]">
                    ₹
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    placeholder="0.00"
                    value={amountRupees}
                    onChange={(e) => setAmountRupees(e.target.value)}
                    required
                    className="w-full h-11 pl-8 pr-4 rounded-xl bg-[#0B1120] border border-[#1E293B] focus:border-[#10B981] focus:ring-1 focus:ring-[#10B981] text-[#F1F5F9] text-sm font-semibold tabular-nums outline-none transition-colors"
                  />
                </div>
              </div>
            </div>

            {/* Category & Payment Method Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-[#94A3B8] uppercase tracking-wider">
                    Category
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsCategoryModalOpen(true)}
                    className="text-[11px] text-[#10B981] hover:underline flex items-center gap-0.5"
                  >
                    <Plus className="h-3 w-3" /> Custom
                  </button>
                </div>
                <Select
                  value={category}
                  onChange={setCategory}
                  placeholder="Select category..."
                  options={categories.map((c) => ({
                    value: c.name,
                    label: c.name,
                    isCustom: c.isCustom,
                  }))}
                />
              </div>

              <div>
                <Select
                  label="Payment Method"
                  value={paymentMethod}
                  onChange={setPaymentMethod}
                  options={PAYMENT_METHODS}
                />
              </div>
            </div>

            {/* Date Picker */}
            <div>
              <DatePicker
                label="Date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>

            {/* Notes */}
            <div>
              <label className="block text-xs font-semibold text-[#94A3B8] uppercase tracking-wider mb-1.5">
                Notes (Optional)
              </label>
              <textarea
                rows={2}
                placeholder="Additional details, tax invoice notes, or context..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full p-3 rounded-xl bg-[#0B1120] border border-[#1E293B] focus:border-[#10B981] focus:ring-1 focus:ring-[#10B981] text-[#F1F5F9] text-xs outline-none transition-colors resize-none"
              />
            </div>

            {/* Receipt Upload & Preview */}
            <div>
              <label className="block text-xs font-semibold text-[#94A3B8] uppercase tracking-wider mb-1.5">
                Receipt Attachment (Optional)
              </label>

              {receiptPreview || existingReceiptUrl ? (
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#0B1120] border border-[#1E293B]">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {receiptPreview === 'pdf' || isPdfUrl(existingReceiptUrl) ? (
                      <div className="h-10 w-10 rounded-lg bg-[#FB7185]/20 border border-[#FB7185]/30 text-[#FB7185] text-xs font-bold flex items-center justify-center shrink-0">
                        PDF
                      </div>
                    ) : (
                      <img
                        src={receiptPreview || existingReceiptUrl}
                        alt="Receipt preview"
                        className="h-10 w-10 rounded-lg object-cover border border-[#1E293B] shrink-0"
                      />
                    )}
                    <div className="text-xs min-w-0">
                      <p className="text-[#F1F5F9] font-medium truncate max-w-[200px]">
                        {receiptFile ? receiptFile.name : 'Attached Receipt'}
                      </p>
                      <p className="text-[10px] text-[#10B981]">
                        {receiptPreview === 'pdf' || isPdfUrl(existingReceiptUrl)
                          ? 'PDF document ready'
                          : 'Image ready'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={removeReceipt}
                    className="p-1 rounded-lg text-[#FB7185] hover:bg-[#FB7185]/15 transition-colors cursor-pointer"
                    title="Remove receipt"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <label className="flex items-center justify-center gap-2 p-3 rounded-xl bg-[#0B1120] border border-dashed border-[#1E293B] hover:border-[#10B981]/50 cursor-pointer transition-colors text-xs text-[#94A3B8] hover:text-[#F1F5F9]">
                  <Upload className="h-4 w-4 text-[#10B981]" />
                  <span>Upload receipt image or PDF (JPG, PNG, PDF up to 5MB)</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            {/* Recurring Checkbox */}
            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="isRecurring"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
                className="h-4 w-4 rounded border-[#1E293B] text-[#10B981] focus:ring-[#10B981] accent-[#10B981] bg-[#0B1120] cursor-pointer"
              />
              <label htmlFor="isRecurring" className="text-xs text-[#94A3B8] select-none cursor-pointer">
                This is a regular / recurring monthly transaction (e.g. Rent, Salary, Netflix)
              </label>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-[#1E293B]">
              <Button type="button" variant="ghost" size="sm" onClick={onClose} disabled={isLoading}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" isLoading={isLoading}>
                {isEditing ? 'Save Changes' : 'Record Transaction'}
              </Button>
            </div>
          </form>
        </div>
      </div>

      {/* Inline Category Modal */}
      <CategoryModal
        isOpen={isCategoryModalOpen}
        initialType={type}
        onClose={() => setIsCategoryModalOpen(false)}
        onCategoryCreated={(newCat) => {
          queryClient.invalidateQueries({ queryKey: ['personal', 'categories'] });
          setCategory(newCat.name);
        }}
      />
    </>
  );
}

