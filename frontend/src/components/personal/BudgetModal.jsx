import { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { X, PiggyBank, Percent, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { personalApi } from '../../api/personalApi';
import Button from '../ui/Button';
import Input from '../ui/Input';
import Select from '../ui/Select';

export default function BudgetModal({
  isOpen,
  budgetToEdit = null,
  initialMonth = new Date().getMonth() + 1,
  initialYear = new Date().getFullYear(),
  existingBudgetCategories = [],
  onClose,
  onSuccess,
}) {
  const queryClient = useQueryClient();
  const isEditing = Boolean(budgetToEdit);

  const [category, setCategory] = useState('');
  const [budgetRupees, setBudgetRupees] = useState('');
  const [month, setMonth] = useState(initialMonth);
  const [year, setYear] = useState(initialYear);
  const [alertThresholdPercent, setAlertThresholdPercent] = useState(80);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  // Fetch expense categories
  const { data: categoriesData } = useQuery({
    queryKey: ['personal', 'categories'],
    queryFn: personalApi.getCategories,
    staleTime: 5 * 60 * 1000,
  });

  const expenseCategories = categoriesData?.data?.expense || [];

  // Filter out categories that already have a budget for this month/year (unless editing)
  const availableCategories = isEditing
    ? expenseCategories
    : expenseCategories.filter((c) => !existingBudgetCategories.includes(c.name));

  useEffect(() => {
    if (!isOpen) return;

    if (budgetToEdit) {
      setCategory(budgetToEdit.category || '');
      setBudgetRupees(
        budgetToEdit.monthlyBudgetPaise
          ? (budgetToEdit.monthlyBudgetPaise / 100).toString()
          : ''
      );
      setMonth(budgetToEdit.month || initialMonth);
      setYear(budgetToEdit.year || initialYear);
      setAlertThresholdPercent(budgetToEdit.alertThresholdPercent || 80);
    } else {
      setCategory(availableCategories[0]?.name || '');
      setBudgetRupees('');
      setMonth(initialMonth);
      setYear(initialYear);
      setAlertThresholdPercent(80);
    }
    setError('');
  }, [isOpen, budgetToEdit, initialMonth, initialYear, availableCategories.length]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const parsedBudget = parseFloat(budgetRupees);
    if (!parsedBudget || parsedBudget <= 0) {
      setError('Please enter a valid monthly budget amount.');
      return;
    }

    if (!category.trim()) {
      setError('Please select a category.');
      return;
    }

    const monthlyBudgetPaise = Math.round(parsedBudget * 100);

    try {
      setIsLoading(true);

      if (isEditing) {
        await personalApi.updateBudget(budgetToEdit._id, {
          monthlyBudgetPaise,
          alertThresholdPercent: Number(alertThresholdPercent),
        });
        toast.success(`Budget for "${category}" updated!`);
      } else {
        await personalApi.createBudget({
          category: category.trim(),
          monthlyBudgetPaise,
          month: Number(month),
          year: Number(year),
          alertThresholdPercent: Number(alertThresholdPercent),
        });
        toast.success(`Budget for "${category}" created!`);
      }

      queryClient.invalidateQueries({ queryKey: ['personal', 'budgets'] });
      queryClient.invalidateQueries({ queryKey: ['personal', 'analytics'] });

      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to save budget.';
      setError(msg);
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-[#151F32] border border-[#1E293B] rounded-2xl max-w-md w-full p-6 shadow-2xl relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#1E293B]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2.5 mb-5">
          <div className="p-2 rounded-xl bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/30">
            <PiggyBank className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#F1F5F9]">
              {isEditing ? 'Edit Monthly Budget' : 'Set Category Budget'}
            </h3>
            <p className="text-xs text-[#94A3B8]">
              Target limit for {month}/{year}
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-[#FB7185]/15 border border-[#FB7185]/30 text-xs text-[#FB7185]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Category Select */}
          <div>
            {isEditing ? (
              <div>
                <label className="block text-xs font-semibold text-[#94A3B8] uppercase tracking-wider mb-1.5">
                  Expense Category
                </label>
                <div className="p-3 rounded-xl bg-[#0B1120] border border-[#1E293B] text-sm font-semibold text-[#F1F5F9]">
                  {category}
                </div>
              </div>
            ) : (
              <Select
                label="Expense Category"
                value={category}
                onChange={setCategory}
                placeholder={
                  availableCategories.length === 0
                    ? 'All categories already budgeted'
                    : 'Select category...'
                }
                options={availableCategories.map((c) => ({
                  value: c.name,
                  label: c.name,
                  isCustom: c.isCustom,
                }))}
                disabled={availableCategories.length === 0}
              />
            )}
          </div>

          {/* Budget Amount (INR) */}
          <div>
            <label className="block text-xs font-semibold text-[#94A3B8] uppercase tracking-wider mb-1.5">
              Monthly Budget Limit (₹ INR)
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-[#10B981]">
                ₹
              </span>
              <input
                type="number"
                step="1"
                min="1"
                placeholder="e.g. 5000"
                value={budgetRupees}
                onChange={(e) => setBudgetRupees(e.target.value)}
                required
                className="w-full h-11 pl-8 pr-4 rounded-xl bg-[#0B1120] border border-[#1E293B] focus:border-[#10B981] focus:ring-1 focus:ring-[#10B981] text-[#F1F5F9] text-sm font-semibold tabular-nums outline-none transition-colors"
              />
            </div>
          </div>

          {/* Alert Threshold Percent */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-[#94A3B8] uppercase tracking-wider">
                Alert Warning Threshold
              </label>
              <span className="text-xs font-bold text-[#10B981]">
                {alertThresholdPercent}%
              </span>
            </div>
            <input
              type="range"
              min="50"
              max="100"
              step="5"
              value={alertThresholdPercent}
              onChange={(e) => setAlertThresholdPercent(e.target.value)}
              className="w-full h-2 bg-[#0B1120] rounded-lg appearance-none cursor-pointer accent-[#10B981]"
            />
            <p className="text-[11px] text-[#64748B] mt-1">
              Warn me when spending reaches {alertThresholdPercent}% of this limit
            </p>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-[#1E293B]">
            <Button type="button" variant="ghost" size="sm" onClick={onClose} disabled={isLoading}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={isLoading}
              disabled={!isEditing && availableCategories.length === 0}
            >
              {isEditing ? 'Save Budget' : 'Set Budget'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

