import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  PiggyBank,
  Plus,
  AlertTriangle,
  CheckCircle2,
  Edit2,
  Trash2,
  TrendingDown,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { personalApi } from '../api/personalApi';
import { formatCurrency } from '../lib/formatCurrency';
import MonthYearPicker from '../components/personal/MonthYearPicker';
import BudgetModal from '../components/personal/BudgetModal';
import ConfirmDialog from '../components/personal/ConfirmDialog';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import LoadingSpinner from '../components/ui/LoadingSpinner';

export default function BudgetsPage() {
  const queryClient = useQueryClient();
  const now = new Date();
  const [selectedDate, setSelectedDate] = useState({
    month: now.getMonth() + 1,
    year: now.getFullYear(),
  });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState({ open: false, id: null, category: '' });
  const [isDeleting, setIsDeleting] = useState(false);

  // Fetch budgets for selected month & year
  const { data: budgetsResponse, isLoading } = useQuery({
    queryKey: ['personal', 'budgets', selectedDate.month, selectedDate.year],
    queryFn: () =>
      personalApi.getBudgets({
        month: selectedDate.month,
        year: selectedDate.year,
      }),
  });

  const budgets = budgetsResponse?.data?.budgets || [];
  const rawSummary = budgetsResponse?.data?.summary || {};

  const totalBudgetPaise = rawSummary.totalBudgetPaise || 0;
  const totalSpentPaise = rawSummary.totalSpentPaise || 0;
  const remainingPaise =
    rawSummary.remainingPaise ??
    rawSummary.overallRemainingPaise ??
    Math.max(0, totalBudgetPaise - totalSpentPaise);
  const percentageConsumed =
    rawSummary.percentageConsumed ??
    rawSummary.overallPercentageConsumed ??
    (totalBudgetPaise > 0
      ? Math.round((totalSpentPaise / totalBudgetPaise) * 10000) / 100
      : 0);
  const totalBudgetsCount =
    rawSummary.totalBudgetsCount ?? rawSummary.totalBudgets ?? budgets.length;
  const exceededBudgetsCount =
    rawSummary.exceededBudgetsCount ?? rawSummary.exceededCount ?? 0;

  const handleOpenAdd = () => {
    setEditingBudget(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (budget) => {
    setEditingBudget(budget);
    setIsModalOpen(true);
  };

  const handleDelete = async () => {
    if (!deleteConfirm.id) return;
    try {
      setIsDeleting(true);
      await personalApi.deleteBudget(deleteConfirm.id);
      toast.success('Budget deleted successfully.');

      queryClient.invalidateQueries({ queryKey: ['personal', 'budgets'] });
      queryClient.invalidateQueries({ queryKey: ['personal', 'analytics'] });

      setDeleteConfirm({ open: false, id: null, category: '' });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete budget.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-[#F1F5F9] tracking-tight">
            Monthly Category Budgets
          </h2>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Set and monitor spending thresholds per expense category to prevent overspending.
          </p>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 w-full sm:w-auto">
          <MonthYearPicker
            month={selectedDate.month}
            year={selectedDate.year}
            onChange={setSelectedDate}
          />
          <Button size="sm" variant="primary" onClick={handleOpenAdd} className="h-10 sm:h-9 flex-1 sm:flex-none">
            <Plus className="h-4 w-4 mr-1" />
            Set Budget
          </Button>
        </div>
      </div>

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-5">
            <span className="text-xs font-semibold text-[#94A3B8] uppercase tracking-wider">
              Total Budget
            </span>
            <div className="text-2xl font-black text-[#F1F5F9] tabular-nums tracking-tight mt-2">
              {formatCurrency(totalBudgetPaise)}
            </div>
            <div className="text-[11px] text-[#94A3B8] mt-1">
              Allocated across {totalBudgetsCount} categories
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <span className="text-xs font-semibold text-[#94A3B8] uppercase tracking-wider">
              Total Spent
            </span>
            <div className="text-2xl font-black text-[#FB7185] tabular-nums tracking-tight mt-2">
              {formatCurrency(totalSpentPaise)}
            </div>
            <div className="text-[11px] text-[#94A3B8] mt-1">
              Actual outflow in budgeted categories
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <span className="text-xs font-semibold text-[#94A3B8] uppercase tracking-wider">
              Remaining Budget
            </span>
            <div className="text-2xl font-black text-[#10B981] tabular-nums tracking-tight mt-2">
              {formatCurrency(remainingPaise)}
            </div>
            <div className="text-[11px] text-[#94A3B8] mt-1">
              Available buffer for the rest of month
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#94A3B8] uppercase tracking-wider" title="Percentage of total monthly allocated budget spent so far">
                Overall Utilization
              </span>
              {exceededBudgetsCount > 0 && (
                <Badge variant="rose" className="text-[10px]">
                  {exceededBudgetsCount} Exceeded
                </Badge>
              )}
            </div>
            <div className="text-2xl font-black text-[#F1F5F9] tabular-nums tracking-tight mt-2">
              {percentageConsumed}%
            </div>
            <div className="w-full bg-[#0B1120] rounded-full h-1.5 mt-2 overflow-hidden border border-[#1E293B]">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  percentageConsumed > 100
                    ? 'bg-[#FB7185]'
                    : percentageConsumed > 80
                    ? 'bg-[#FBBF24]'
                    : 'bg-[#10B981]'
                }`}
                style={{ width: `${Math.min(100, percentageConsumed)}%` }}
              />
            </div>
            <div className="text-[11px] text-[#94A3B8] mt-1.5">
              {percentageConsumed}% of monthly budget spent so far
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Budgets Grid */}
      {isLoading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3">
          <LoadingSpinner size="md" />
          <p className="text-xs text-[#94A3B8]">Loading category budget allowances...</p>
        </div>
      ) : budgets.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center space-y-3">
            <PiggyBank className="h-12 w-12 text-[#64748B] mx-auto" />
            <h3 className="text-base font-bold text-[#F1F5F9]">
              No budgets established for {selectedDate.month}/{selectedDate.year}
            </h3>
            <p className="text-xs text-[#94A3B8] max-w-sm mx-auto">
              Setting monthly budgets for categories like Food, Rent, and Utilities helps keep
              your personal savings on track.
            </p>
            <Button size="sm" variant="primary" onClick={handleOpenAdd} className="mt-2">
              <Plus className="h-4 w-4 mr-1" /> Set First Budget
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {budgets.map((b) => {
            const isExceeded = b.isExceeded;
            const isWarning = b.isThresholdReached && !isExceeded;

            return (
              <Card
                key={b._id}
                className="hover:border-[#1E293B]/90 transition-all flex flex-col justify-between"
              >
                <div>
                  <CardHeader className="flex flex-row items-center justify-between pb-3">
                    <div className="flex items-center gap-2">
                      <div className="h-8 w-8 rounded-lg bg-[#0B1120] border border-[#1E293B] flex items-center justify-center text-xs font-bold text-[#10B981]">
                        {b.category.charAt(0)}
                      </div>
                      <div>
                        <CardTitle className="text-sm">{b.category}</CardTitle>
                        <p className="text-[10px] text-[#94A3B8]">
                          {b.transactionCount} transaction{b.transactionCount === 1 ? '' : 's'}
                        </p>
                      </div>
                    </div>

                    {isExceeded ? (
                      <Badge variant="rose" className="text-[10px]">
                        Exceeded
                      </Badge>
                    ) : isWarning ? (
                      <Badge variant="amber" className="text-[10px]">
                        Near Limit ({b.alertThresholdPercent}%)
                      </Badge>
                    ) : (
                      <Badge variant="emerald" className="text-[10px]">
                        On Track
                      </Badge>
                    )}
                  </CardHeader>

                  <CardContent className="space-y-3 pt-1">
                    {/* Amounts */}
                    <div className="flex items-baseline justify-between">
                      <div>
                        <span className="text-[10px] text-[#94A3B8] uppercase font-semibold">
                          Spent
                        </span>
                        <div
                          className={`text-lg font-bold tabular-nums ${
                            isExceeded ? 'text-[#FB7185]' : 'text-[#F1F5F9]'
                          }`}
                        >
                          {formatCurrency(b.actualSpentPaise)}
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-[#94A3B8] uppercase font-semibold">
                          Budget Limit
                        </span>
                        <div className="text-lg font-bold text-[#94A3B8] tabular-nums">
                          {formatCurrency(b.monthlyBudgetPaise)}
                        </div>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="space-y-1">
                      <div className="w-full bg-[#0B1120] rounded-full h-2 overflow-hidden border border-[#1E293B]">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            isExceeded
                              ? 'bg-[#FB7185]'
                              : isWarning
                              ? 'bg-[#FBBF24]'
                              : 'bg-[#10B981]'
                          }`}
                          style={{ width: `${Math.min(100, b.percentageConsumed)}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
                        <span>{b.percentageConsumed}% used</span>
                        {isExceeded ? (
                          <span className="text-[#FB7185] font-semibold">
                            Over by {formatCurrency(b.actualSpentPaise - b.monthlyBudgetPaise)}
                          </span>
                        ) : (
                          <span className="text-[#10B981] font-semibold">
                            {formatCurrency(b.remainingPaise)} left
                          </span>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </div>

                {/* Footer Actions */}
                <div className="p-4 pt-2 border-t border-[#1E293B]/60 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(b)}
                    className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#2DD4BF] hover:bg-[#1E293B] transition-colors"
                    title="Edit budget"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDeleteConfirm({
                        open: true,
                        id: b._id,
                        category: b.category,
                      })
                    }
                    className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#FB7185] hover:bg-[#FB7185]/10 transition-colors"
                    title="Delete budget"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Modals */}
      <BudgetModal
        isOpen={isModalOpen}
        budgetToEdit={editingBudget}
        initialMonth={selectedDate.month}
        initialYear={selectedDate.year}
        existingBudgetCategories={budgets.map((b) => b.category)}
        onClose={() => {
          setIsModalOpen(false);
          setEditingBudget(null);
        }}
      />

      <ConfirmDialog
        isOpen={deleteConfirm.open}
        title="Delete Monthly Budget"
        message={`Are you sure you want to remove the monthly budget for "${deleteConfirm.category}"?`}
        confirmLabel="Delete Budget"
        isDestructive={true}
        isLoading={isDeleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteConfirm({ open: false, id: null, category: '' })}
      />
    </div>
  );
}

