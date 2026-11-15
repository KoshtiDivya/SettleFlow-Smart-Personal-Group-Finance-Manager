import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Receipt,
  Plus,
  Search,
  Filter,
  ArrowUpDown,
  Calendar,
  Users,
  Paperclip,
  Eye,
  Edit,
  Trash2,
  ChevronLeft,
  ChevronRight,
  X,
  FileText,
  AlertCircle,
  Tag,
  User,
} from 'lucide-react';
import { toast } from 'sonner';
import { groupExpenseApi } from '../../api/groupExpenseApi';
import { formatCurrency } from '../../lib/formatCurrency';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/Card';
import Button from '../ui/Button';
import Input from '../ui/Input';
import Select from '../ui/Select';
import Badge from '../ui/Badge';
import ConfirmDialog from '../personal/ConfirmDialog';
import ExpenseModal from './ExpenseModal';
import ExpenseDetailsModal from './ExpenseDetailsModal';

const CATEGORY_OPTIONS = [
  { value: '', label: 'All Categories' },
  { value: 'Food & Dining', label: 'Food & Dining' },
  { value: 'Travel & Transport', label: 'Travel & Transport' },
  { value: 'Rent & Stay', label: 'Rent & Stay' },
  { value: 'Utilities', label: 'Utilities' },
  { value: 'Entertainment', label: 'Entertainment' },
  { value: 'Groceries', label: 'Groceries' },
  { value: 'Shopping', label: 'Shopping' },
  { value: 'Other', label: 'Other' },
];

const SPLIT_TYPE_OPTIONS = [
  { value: '', label: 'All Split Types' },
  { value: 'EQUAL', label: 'Equal Split' },
  { value: 'EXACT', label: 'Exact Split' },
  { value: 'PERCENT', label: 'Percent Split' },
];

const SORT_OPTIONS = [
  { value: 'expenseDate:desc', label: 'Date: Newest First' },
  { value: 'expenseDate:asc', label: 'Date: Oldest First' },
  { value: 'amountPaise:desc', label: 'Amount: Highest First' },
  { value: 'amountPaise:asc', label: 'Amount: Lowest First' },
];

export default function GroupExpenses({
  groupId,
  members = [],
  currentUserId,
  isAdmin = false,
}) {
  const queryClient = useQueryClient();

  // Search, filter, and pagination states
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [splitType, setSplitType] = useState('');
  const [paidBy, setPaidBy] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortSetting, setSortSetting] = useState('expenseDate:desc');
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [expenseToEdit, setExpenseToEdit] = useState(null);
  const [expenseToView, setExpenseToView] = useState(null);

  // Delete dialog state
  const [expenseToDelete, setExpenseToDelete] = useState(null);
  const [isDeleteLoading, setIsDeleteLoading] = useState(false);

  const [sortBy, sortOrder] = sortSetting.split(':');

  // Query expenses with real-time filters
  const {
    data: expensesData,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: [
      'group-expenses',
      groupId,
      { search, category, splitType, paidBy, startDate, endDate, sortBy, sortOrder, page },
    ],
    queryFn: () =>
      groupExpenseApi.getGroupExpenses(groupId, {
        search: search.trim() || undefined,
        category: category || undefined,
        splitType: splitType || undefined,
        paidBy: paidBy || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        sortBy,
        sortOrder,
        page,
        limit: 10,
      }),
    enabled: Boolean(groupId),
  });

  const expenses = expensesData?.data?.expenses || [];
  const pagination = expensesData?.data?.pagination || {
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
  };

  // Reset filters
  const clearFilters = () => {
    setSearch('');
    setCategory('');
    setSplitType('');
    setPaidBy('');
    setStartDate('');
    setEndDate('');
    setSortSetting('expenseDate:desc');
    setPage(1);
  };

  const hasActiveFilters = Boolean(
    search || category || splitType || paidBy || startDate || endDate
  );

  // Delete expense handler
  const handleDeleteExpense = async () => {
    if (!expenseToDelete) return;
    try {
      setIsDeleteLoading(true);
      await groupExpenseApi.deleteExpense(groupId, expenseToDelete._id);
      toast.success(`Expense "${expenseToDelete.title}" deleted.`);
      queryClient.invalidateQueries({ queryKey: ['group-expenses', groupId] });
      queryClient.invalidateQueries({ queryKey: ['group-balances', groupId] });
      queryClient.invalidateQueries({ queryKey: ['group-activity', groupId] });
      queryClient.invalidateQueries({ queryKey: ['group', groupId] });
      setExpenseToDelete(null);
      if (expenseToView?._id === expenseToDelete._id) {
        setExpenseToView(null);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete expense.');
    } finally {
      setIsDeleteLoading(false);
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  // Payer options for dropdown
  const payerOptions = [
    { value: '', label: 'All Payers' },
    ...members.map((m) => {
      const uId = (m.user?._id || m.user || m._id).toString();
      const uName = m.user?.name || m.name || 'Member';
      return { value: uId, label: uId === currentUserId ? `${uName} (You)` : uName };
    }),
  ];

  return (
    <div className="space-y-6">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#F1F5F9] flex items-center gap-2">
            <Receipt className="h-5 w-5 text-[#10B981]" />
            Group Expenses
          </h2>
          <p className="text-xs text-[#94A3B8]">
            Track shared purchases, invoices, and participant split shares
          </p>
        </div>

        <Button
          size="sm"
          variant="primary"
          onClick={() => setIsAddModalOpen(true)}
          className="shadow-lg shadow-[#10B981]/15"
        >
          <Plus className="h-4 w-4 mr-1.5" />
          Add Expense
        </Button>
      </div>

      {/* Search & Filter Bar */}
      <Card className="border-[#1E293B]">
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-col md:flex-row items-center gap-3">
            {/* Search Input */}
            <div className="relative flex-1 w-full">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94A3B8]" />
              <Input
                placeholder="Search expenses by title..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="pl-10 text-xs"
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#F1F5F9]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Quick Sort Dropdown */}
            <div className="w-full md:w-56 shrink-0">
              <Select
                value={sortSetting}
                onChange={(val) => {
                  setSortSetting(val?.target ? val.target.value : val);
                  setPage(1);
                }}
                options={SORT_OPTIONS}
              />
            </div>

            {/* Toggle Filters Button */}
            <Button
              size="sm"
              variant={showFilters || hasActiveFilters ? 'secondary' : 'ghost'}
              onClick={() => setShowFilters(!showFilters)}
              className="w-full md:w-auto text-xs shrink-0"
            >
              <Filter className="h-3.5 w-3.5 mr-1.5" />
              Filters
              {hasActiveFilters && (
                <span className="ml-1.5 px-1.5 py-0.2 rounded-full bg-[#10B981] text-[#0B1120] text-[10px] font-bold">
                  Active
                </span>
              )}
            </Button>
          </div>

          {/* Collapsible Filter Panel */}
          {showFilters && (
            <div className="pt-3 border-t border-[#1E293B] grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 animate-in fade-in duration-150">
              {/* Category */}
              <div>
                <label className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider block mb-1">
                  Category
                </label>
                <Select
                  value={category}
                  onChange={(val) => {
                    setCategory(val?.target ? val.target.value : val);
                    setPage(1);
                  }}
                  options={CATEGORY_OPTIONS}
                />
              </div>

              {/* Split Type */}
              <div>
                <label className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider block mb-1">
                  Split Type
                </label>
                <Select
                  value={splitType}
                  onChange={(val) => {
                    setSplitType(val?.target ? val.target.value : val);
                    setPage(1);
                  }}
                  options={SPLIT_TYPE_OPTIONS}
                />
              </div>

              {/* Payer */}
              <div>
                <label className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider block mb-1">
                  Paid By
                </label>
                <Select
                  value={paidBy}
                  onChange={(val) => {
                    setPaidBy(val?.target ? val.target.value : val);
                    setPage(1);
                  }}
                  options={payerOptions}
                />
              </div>

              {/* Date Range Start & End */}
              <div>
                <label className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider block mb-1">
                  Date Range
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <Input
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      setPage(1);
                    }}
                    className="text-[11px] px-2 py-1.5"
                    title="From date"
                  />
                  <Input
                    type="date"
                    value={endDate}
                    onChange={(e) => {
                      setEndDate(e.target.value);
                      setPage(1);
                    }}
                    className="text-[11px] px-2 py-1.5"
                    title="To date"
                  />
                </div>
              </div>

              {/* Clear All Filters */}
              {hasActiveFilters && (
                <div className="sm:col-span-2 md:col-span-4 flex justify-end pt-1">
                  <button
                    onClick={clearFilters}
                    className="text-xs text-[#FB7185] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                    Reset all filters
                  </button>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Expenses List */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-20 rounded-xl bg-[#151F32] animate-pulse border border-[#1E293B]"
            />
          ))}
        </div>
      ) : isError ? (
        <Card className="border-[#FB7185]/30 bg-[#FB7185]/5">
          <CardContent className="p-8 text-center space-y-3">
            <AlertCircle className="h-8 w-8 text-[#FB7185] mx-auto" />
            <h3 className="text-base font-bold text-[#F1F5F9]">Failed to load expenses</h3>
            <p className="text-xs text-[#94A3B8]">
              {error?.response?.data?.message || 'A network error occurred while fetching group expenses.'}
            </p>
            <Button size="sm" variant="secondary" onClick={() => refetch()}>
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : expenses.length === 0 ? (
        <Card className="border-dashed border-[#1E293B]">
          <CardContent className="p-12 text-center space-y-4">
            <div className="h-16 w-16 rounded-2xl bg-[#10B981]/15 text-[#10B981] flex items-center justify-center mx-auto border border-[#10B981]/30">
              <Receipt className="h-8 w-8" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-[#F1F5F9]">
                {hasActiveFilters ? 'No matching expenses found' : 'No expenses logged yet'}
              </h3>
              <p className="text-xs text-[#94A3B8] max-w-sm mx-auto">
                {hasActiveFilters
                  ? 'Try modifying your search query or filters to find what you are looking for.'
                  : 'Start adding shared expenses for groceries, meals, trips, or bills to track who owes what.'}
              </p>
            </div>
            {hasActiveFilters ? (
              <Button size="sm" variant="secondary" onClick={clearFilters}>
                Clear Filters
              </Button>
            ) : (
              <Button size="sm" variant="primary" onClick={() => setIsAddModalOpen(true)}>
                <Plus className="h-4 w-4 mr-1.5" />
                Add First Expense
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {expenses.map((expense) => {
            const isPayer =
              (expense.paidBy?._id || expense.paidBy)?.toString() === currentUserId;
            const isCreator =
              (expense.createdBy?._id || expense.createdBy)?.toString() === currentUserId;
            const canModify = isAdmin || isPayer || isCreator;

            return (
              <div
                key={expense._id}
                className="p-4 rounded-xl bg-[#151F32] border border-[#1E293B] hover:border-[#10B981]/40 transition-all shadow-sm space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  {/* Left: Info, Category, Date */}
                  <div className="flex items-start gap-3 min-w-0">
                    {/* Category Icon Pill */}
                    <div className="p-2.5 rounded-xl bg-[#0F172A] border border-[#1E293B] text-[#10B981] shrink-0 mt-0.5">
                      <Receipt className="h-5 w-5" />
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4
                          onClick={() => setExpenseToView(expense)}
                          className="text-sm font-bold text-[#F1F5F9] hover:text-[#10B981] transition-colors cursor-pointer truncate"
                        >
                          {expense.title}
                        </h4>
                        <Badge variant="teal" className="text-[10px] py-0 px-1.5">
                          {expense.category}
                        </Badge>
                        <Badge variant="default" className="text-[10px] py-0 px-1.5">
                          {expense.splitType}
                        </Badge>
                        {expense.receiptUrl && (
                          <span
                            title="Receipt attached"
                            className="flex items-center gap-1 text-[10px] text-[#2DD4BF] bg-[#2DD4BF]/10 px-1.5 py-0.5 rounded-md border border-[#2DD4BF]/20"
                          >
                            <Paperclip className="h-3 w-3" />
                            Receipt
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3 text-xs text-[#94A3B8] flex-wrap">
                        <span className="flex items-center gap-1">
                          <User className="h-3.5 w-3.5 text-[#64748B]" />
                          Paid by{' '}
                          <strong className="text-[#F1F5F9] font-semibold">
                            {expense.paidBy?.name || 'Member'}
                            {isPayer ? ' (You)' : ''}
                          </strong>
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-[#64748B]" />
                          {formatDate(expense.expenseDate || expense.createdAt)}
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <Users className="h-3.5 w-3.5 text-[#64748B]" />
                          {expense.splits?.length || 0} participants
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Amount & Actions */}
                  <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#1E293B]/70">
                    <div className="text-left sm:text-right">
                      <span className="text-[10px] text-[#64748B] uppercase tracking-wider block">
                        Total Amount
                      </span>
                      <span className="text-base sm:text-lg font-black text-[#10B981]">
                        {formatCurrency(expense.amountPaise)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setExpenseToView(expense)}
                        title="View Details"
                        className="p-2 h-9 w-9 text-[#94A3B8] hover:text-[#10B981]"
                      >
                        <Eye className="h-4 w-4" />
                      </Button>

                      {canModify && (
                        <>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setExpenseToEdit(expense)}
                            title="Edit Expense"
                            className="p-2 h-9 w-9 text-[#94A3B8] hover:text-[#2DD4BF]"
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setExpenseToDelete(expense)}
                            title="Delete Expense"
                            className="p-2 h-9 w-9 text-[#94A3B8] hover:text-[#FB7185]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}

          {/* Pagination Controls */}
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between p-4 rounded-xl bg-[#0F172A] border border-[#1E293B] text-xs">
              <span className="text-[#94A3B8]">
                Showing page <strong className="text-[#F1F5F9]">{pagination.page}</strong> of{' '}
                <strong className="text-[#F1F5F9]">{pagination.totalPages}</strong> (
                {pagination.total} expenses)
              </span>

              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!pagination.hasPrevPage}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1 text-xs"
                >
                  <ChevronLeft className="h-4 w-4 mr-1" />
                  Prev
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!pagination.hasNextPage}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-2.5 py-1 text-xs"
                >
                  Next
                  <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Expense Modal */}
      {(isAddModalOpen || expenseToEdit) && (
        <ExpenseModal
          isOpen={isAddModalOpen || Boolean(expenseToEdit)}
          groupId={groupId}
          members={members}
          currentUserId={currentUserId}
          expenseToEdit={expenseToEdit}
          onClose={() => {
            setIsAddModalOpen(false);
            setExpenseToEdit(null);
          }}
          onSuccess={() => {
            setIsAddModalOpen(false);
            setExpenseToEdit(null);
          }}
        />
      )}

      {/* View Expense Details Modal */}
      {expenseToView && (
        <ExpenseDetailsModal
          isOpen={Boolean(expenseToView)}
          expense={expenseToView}
          currentUserId={currentUserId}
          isAdmin={isAdmin}
          onClose={() => setExpenseToView(null)}
          onEdit={(exp) => {
            setExpenseToView(null);
            setExpenseToEdit(exp);
          }}
          onDelete={(exp) => {
            setExpenseToDelete(exp);
          }}
        />
      )}

      {/* Delete Expense Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(expenseToDelete)}
        title={`Delete "${expenseToDelete?.title}"?`}
        message={`Are you sure you want to delete this expense of ${formatCurrency(
          expenseToDelete?.amountPaise
        )}? Member balances will be automatically recalculated to reflect this deletion.`}
        confirmLabel="Delete Expense"
        isDestructive={true}
        isLoading={isDeleteLoading}
        onConfirm={handleDeleteExpense}
        onCancel={() => setExpenseToDelete(null)}
      />
    </div>
  );
}
