import { useState, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Search,
  Filter,
  Plus,
  FileText,
  Edit2,
  Trash2,
  RotateCcw,
  Receipt,
  Repeat,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { toast } from 'sonner';
import { personalApi } from '../api/personalApi';
import { formatCurrency } from '../lib/formatCurrency';
import TransactionModal from '../components/personal/TransactionModal';
import ReceiptModal from '../components/personal/ReceiptModal';
import ConfirmDialog from '../components/personal/ConfirmDialog';
import { Card, CardContent } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import LoadingSpinner from '../components/ui/LoadingSpinner';
import Select from '../components/ui/Select';
import DateRangePicker from '../components/ui/DateRangePicker';

const PAYMENT_METHODS = [
  { value: '', label: 'All Methods' },
  { value: 'UPI', label: 'UPI' },
  { value: 'Cash', label: 'Cash' },
  { value: 'Credit Card', label: 'Credit Card' },
  { value: 'Debit Card', label: 'Debit Card' },
  { value: 'Net Banking', label: 'Net Banking' },
  { value: 'Other', label: 'Other' },
];

export default function TransactionsPage() {
  const queryClient = useQueryClient();

  // Filter & Pagination State
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [category, setCategory] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortBy, setSortBy] = useState('date');
  const [sortOrder, setSortOrder] = useState('desc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState(null);
  const [receiptModal, setReceiptModal] = useState({ open: false, url: '', title: '' });
  const [deleteConfirm, setDeleteConfirm] = useState({ open: false, id: null, title: '' });
  const [isDeleting, setIsDeleting] = useState(false);

  // Categories query for filter
  const { data: categoriesData } = useQuery({
    queryKey: ['personal', 'categories'],
    queryFn: personalApi.getCategories,
    staleTime: 5 * 60 * 1000,
  });

  const allCategories = useMemo(() => {
    const exp = categoriesData?.data?.expense || [];
    const inc = categoriesData?.data?.income || [];
    const set = new Set();
    const result = [];
    [...exp, ...inc].forEach((c) => {
      if (!set.has(c.name)) {
        set.add(c.name);
        result.push(c);
      }
    });
    return result;
  }, [categoriesData]);

  // Query transactions with active filters
  const queryParams = useMemo(() => {
    const params = {
      page,
      limit,
      sortBy,
      sortOrder,
    };
    if (search.trim()) params.search = search.trim();
    if (type) params.type = type;
    if (category) params.category = category;
    if (paymentMethod) params.paymentMethod = paymentMethod;
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    return params;
  }, [page, limit, sortBy, sortOrder, search, type, category, paymentMethod, startDate, endDate]);

  const {
    data: transactionsResponse,
    isLoading,
    isFetching,
  } = useQuery({
    queryKey: ['personal', 'transactions', queryParams],
    queryFn: () => personalApi.getTransactions(queryParams),
  });

  const transactions = transactionsResponse?.data?.transactions || [];
  const pagination = transactionsResponse?.data?.pagination || {
    total: 0,
    page: 1,
    limit: 20,
    totalPages: 1,
  };

  const handleResetFilters = () => {
    setSearch('');
    setType('');
    setCategory('');
    setPaymentMethod('');
    setStartDate('');
    setEndDate('');
    setSortBy('date');
    setSortOrder('desc');
    setPage(1);
  };

  const handleOpenAdd = () => {
    setEditingTransaction(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (tx) => {
    setEditingTransaction(tx);
    setIsModalOpen(true);
  };

  const handleDelete = async () => {
    if (!deleteConfirm.id) return;
    try {
      setIsDeleting(true);
      await personalApi.deleteTransaction(deleteConfirm.id);
      toast.success('Transaction deleted successfully.');

      queryClient.invalidateQueries({ queryKey: ['personal', 'transactions'] });
      queryClient.invalidateQueries({ queryKey: ['personal', 'analytics'] });
      queryClient.invalidateQueries({ queryKey: ['personal', 'budgets'] });

      setDeleteConfirm({ open: false, id: null, title: '' });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete transaction.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-[#F1F5F9] tracking-tight">
            Personal Transactions
          </h2>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Complete transaction ledger with search, categorization, and receipt archives.
          </p>
        </div>

        <Button size="sm" variant="primary" onClick={handleOpenAdd} className="w-full sm:w-auto h-11 sm:h-9">
          <Plus className="h-4 w-4 mr-1" />
          Add Transaction
        </Button>
      </div>

      {/* Filter Card */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {/* Search */}
            <div className="relative">
              <Search className="h-4 w-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search title, notes..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#0B1120] border border-[#1E293B] focus:border-[#10B981] text-xs text-[#F1F5F9] placeholder:text-[#64748B] outline-none"
              />
            </div>

            {/* Type Filter */}
            <Select
              value={type}
              onChange={(val) => {
                setType(val);
                setPage(1);
              }}
              options={[
                { value: '', label: 'All Types (Income & Expense)' },
                { value: 'EXPENSE', label: 'Expense Only' },
                { value: 'INCOME', label: 'Income Only' },
              ]}
              triggerClassName="h-10 text-xs bg-[#0B1120]"
            />

            {/* Category Filter */}
            <Select
              value={category}
              onChange={(val) => {
                setCategory(val);
                setPage(1);
              }}
              options={[
                { value: '', label: 'All Categories' },
                ...allCategories.map((c) => ({
                  value: c.name,
                  label: c.name,
                  isCustom: c.isCustom,
                })),
              ]}
              triggerClassName="h-10 text-xs bg-[#0B1120]"
            />

            {/* Payment Method */}
            <Select
              value={paymentMethod}
              onChange={(val) => {
                setPaymentMethod(val);
                setPage(1);
              }}
              options={PAYMENT_METHODS}
              triggerClassName="h-10 text-xs bg-[#0B1120]"
            />
          </div>

          {/* Sub Filters: Unified Date Range Filter, Sorting, Reset */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-[#1E293B]/60 text-xs">
            <div className="flex items-center gap-2">
              <DateRangePicker
                startDate={startDate}
                endDate={endDate}
                onChange={({ startDate: s, endDate: e }) => {
                  setStartDate(s);
                  setEndDate(e);
                  setPage(1);
                }}
                onReset={() => {
                  setStartDate('');
                  setEndDate('');
                  setPage(1);
                }}
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc');
                  setPage(1);
                }}
                className="flex items-center gap-1.5 h-10 px-3 rounded-xl bg-[#0B1120] border border-[#1E293B] text-[#94A3B8] hover:text-[#F1F5F9] hover:border-[#334155] transition-colors cursor-pointer"
                title="Toggle sort direction"
              >
                <ArrowUpDown className="h-3.5 w-3.5 text-[#10B981]" />
                <span>{sortOrder === 'desc' ? 'Newest First' : 'Oldest First'}</span>
              </button>

              <button
                type="button"
                onClick={handleResetFilters}
                className="flex items-center gap-1.5 h-10 px-3 rounded-xl text-[#FB7185] hover:bg-[#FB7185]/10 border border-transparent hover:border-[#FB7185]/20 transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset All</span>
              </button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Transactions Table Card */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="py-20 flex flex-col items-center justify-center gap-3">
              <LoadingSpinner size="md" />
              <p className="text-xs text-[#94A3B8]">Loading ledger entries...</p>
            </div>
          ) : transactions.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <Receipt className="h-10 w-10 text-[#64748B] mx-auto" />
              <p className="text-sm font-semibold text-[#F1F5F9]">No transactions found</p>
              <p className="text-xs text-[#94A3B8]">
                Try adjusting your search filters or record a new transaction.
              </p>
              <Button size="sm" variant="primary" onClick={handleOpenAdd} className="mt-2">
                <Plus className="h-4 w-4 mr-1" /> Record Transaction
              </Button>
            </div>
          ) : (
            <>
              {/* Mobile Card View (Phone / Small screens < 640px) */}
              <div className="block sm:hidden divide-y divide-[#1E293B]/60">
                {transactions.map((tx) => (
                  <div key={tx._id} className="p-4 space-y-2.5 hover:bg-[#1A2744]/30 transition-colors">
                    {/* Top Row: Title, Recurring, Amount */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-bold text-[#F1F5F9] text-sm truncate">
                          {tx.title}
                        </span>
                        {tx.isRecurring && (
                          <span
                            title="Recurring Monthly"
                            className="p-1 rounded text-[#10B981] bg-[#10B981]/15 shrink-0"
                          >
                            <Repeat className="h-3 w-3" />
                          </span>
                        )}
                      </div>
                      <span
                        className={`text-base font-black tabular-nums whitespace-nowrap shrink-0 ${
                          tx.type === 'INCOME' ? 'text-[#34D399]' : 'text-[#FB7185]'
                        }`}
                      >
                        {tx.type === 'INCOME' ? '+' : '-'} {formatCurrency(tx.amountPaise)}
                      </span>
                    </div>

                    {/* Notes if any */}
                    {tx.notes && (
                      <p className="text-xs text-[#94A3B8] line-clamp-2">
                        {tx.notes}
                      </p>
                    )}

                    {/* Metadata Badges & Date */}
                    <div className="flex flex-wrap items-center gap-1.5 text-xs pt-0.5">
                      <Badge
                        variant={tx.type === 'INCOME' ? 'emerald' : 'rose'}
                        className="text-[10px] py-0 px-2 uppercase font-bold"
                      >
                        {tx.type}
                      </Badge>
                      <span className="inline-block px-2 py-0.5 rounded-md bg-[#0B1120] border border-[#1E293B] text-[11px] font-medium text-[#F1F5F9]">
                        {tx.category}
                      </span>
                      <span className="text-[11px] text-[#64748B]">
                        via {tx.paymentMethod}
                      </span>
                      <span className="text-[11px] text-[#64748B] ml-auto">
                        {new Date(tx.date).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </div>

                    {/* Actions Row */}
                    <div className="flex items-center justify-between pt-1 border-t border-[#1E293B]/40 text-xs">
                      {tx.receiptUrl ? (
                        <button
                          type="button"
                          onClick={() =>
                            setReceiptModal({
                              open: true,
                              url: tx.receiptUrl,
                              title: tx.title,
                            })
                          }
                          className="flex items-center gap-1.5 min-h-[40px] px-2 text-[#10B981] hover:underline"
                        >
                          <FileText className="h-4 w-4" />
                          <span>View Receipt</span>
                        </button>
                      ) : (
                        <span className="text-[#64748B] text-[11px]">No receipt</span>
                      )}

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(tx)}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#94A3B8] hover:text-[#2DD4BF] hover:bg-[#1E293B] transition-colors"
                          title="Edit transaction"
                          aria-label="Edit transaction"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteConfirm({
                              open: true,
                              id: tx._id,
                              title: tx.title,
                            })
                          }
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#94A3B8] hover:text-[#FB7185] hover:bg-[#FB7185]/10 transition-colors"
                          title="Delete transaction"
                          aria-label="Delete transaction"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop / Tablet Table View (>= 640px) */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#0B1120]/80 text-[#94A3B8] border-b border-[#1E293B]">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Date</th>
                      <th className="py-3 px-4 font-semibold">Title & Notes</th>
                      <th className="py-3 px-3 font-semibold">Type</th>
                      <th className="py-3 px-3 font-semibold">Category</th>
                      <th className="py-3 px-3 font-semibold">Method</th>
                      <th className="py-3 px-4 font-semibold text-right">Amount</th>
                      <th className="py-3 px-3 font-semibold text-center">Receipt</th>
                      <th className="py-3 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E293B]/60">
                    {transactions.map((tx) => (
                      <tr
                        key={tx._id}
                        className="hover:bg-[#1A2744]/40 transition-colors group"
                      >
                        {/* Date */}
                        <td className="py-3 px-4 text-[#94A3B8] tabular-nums whitespace-nowrap">
                          {new Date(tx.date).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>

                        {/* Title & Notes */}
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-[#F1F5F9] max-w-[200px] truncate">
                              {tx.title}
                            </span>
                            {tx.isRecurring && (
                              <span
                                title="Recurring Monthly"
                                className="p-0.5 rounded text-[#10B981] bg-[#10B981]/15"
                              >
                                <Repeat className="h-3 w-3" />
                              </span>
                            )}
                          </div>
                          {tx.notes && (
                            <p className="text-[11px] text-[#64748B] max-w-[220px] truncate mt-0.5">
                              {tx.notes}
                            </p>
                          )}
                        </td>

                        {/* Type Badge */}
                        <td className="py-3 px-3">
                          <Badge
                            variant={tx.type === 'INCOME' ? 'emerald' : 'rose'}
                            className="text-[10px] py-0 px-2 uppercase font-bold"
                          >
                            {tx.type}
                          </Badge>
                        </td>

                        {/* Category */}
                        <td className="py-3 px-3">
                          <span className="inline-block px-2 py-0.5 rounded-md bg-[#0B1120] border border-[#1E293B] text-[11px] font-medium text-[#F1F5F9]">
                            {tx.category}
                          </span>
                        </td>

                        {/* Method */}
                        <td className="py-3 px-3 text-[#94A3B8] text-[11px]">
                          {tx.paymentMethod}
                        </td>

                        {/* Amount in integer paise converted */}
                        <td
                          className={`py-3 px-4 text-right font-black tabular-nums text-sm whitespace-nowrap ${
                            tx.type === 'INCOME' ? 'text-[#34D399]' : 'text-[#FB7185]'
                          }`}
                        >
                          {tx.type === 'INCOME' ? '+' : '-'} {formatCurrency(tx.amountPaise)}
                        </td>

                        {/* Receipt */}
                        <td className="py-3 px-3 text-center">
                          {tx.receiptUrl ? (
                            <button
                              type="button"
                              onClick={() =>
                                setReceiptModal({
                                  open: true,
                                  url: tx.receiptUrl,
                                  title: tx.title,
                                })
                              }
                              className="p-1 rounded text-[#10B981] hover:bg-[#10B981]/15 transition-colors"
                              title="View receipt"
                            >
                              <FileText className="h-4 w-4" />
                            </button>
                          ) : (
                            <span className="text-[#64748B] text-[11px]">-</span>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(tx)}
                              className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#2DD4BF] hover:bg-[#1E293B] transition-colors"
                              title="Edit transaction"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteConfirm({
                                  open: true,
                                  id: tx._id,
                                  title: tx.title,
                                })
                              }
                              className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#FB7185] hover:bg-[#FB7185]/10 transition-colors"
                              title="Delete transaction"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {/* Pagination Footer */}
          {pagination.total > 0 && (
            <div className="p-4 border-t border-[#1E293B] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#94A3B8]">
              <div>
                Showing{' '}
                <strong className="text-[#F1F5F9]">
                  {(pagination.page - 1) * pagination.limit + 1}
                </strong>{' '}
                to{' '}
                <strong className="text-[#F1F5F9]">
                  {Math.min(pagination.page * pagination.limit, pagination.total)}
                </strong>{' '}
                of <strong className="text-[#F1F5F9]">{pagination.total}</strong> entries
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-[#94A3B8]">Show:</span>
                  <div className="w-18">
                    <Select
                      size="sm"
                      value={limit}
                      onChange={(val) => {
                        setLimit(Number(val));
                        setPage(1);
                      }}
                      options={[
                        { value: 10, label: '10' },
                        { value: 20, label: '20' },
                        { value: 50, label: '50' },
                      ]}
                      triggerClassName="h-8 py-0 px-2 text-xs bg-[#0B1120]"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={!pagination.hasPrevPage}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="p-1.5 rounded-lg border border-[#1E293B] text-[#94A3B8] hover:text-[#F1F5F9] disabled:opacity-40 disabled:pointer-events-none hover:bg-[#1E293B]"
                    aria-label="Previous page"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="px-2 text-xs font-semibold text-[#F1F5F9]">
                    {pagination.page} / {pagination.totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={!pagination.hasNextPage}
                    onClick={() => setPage((p) => p + 1)}
                    className="p-1.5 rounded-lg border border-[#1E293B] text-[#94A3B8] hover:text-[#F1F5F9] disabled:opacity-40 disabled:pointer-events-none hover:bg-[#1E293B]"
                    aria-label="Next page"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modals */}
      <TransactionModal
        isOpen={isModalOpen}
        transactionToEdit={editingTransaction}
        onClose={() => {
          setIsModalOpen(false);
          setEditingTransaction(null);
        }}
      />

      <ReceiptModal
        isOpen={receiptModal.open}
        receiptUrl={receiptModal.url}
        title={receiptModal.title}
        onClose={() => setReceiptModal({ open: false, url: '', title: '' })}
      />

      <ConfirmDialog
        isOpen={deleteConfirm.open}
        title="Delete Transaction"
        message={`Are you sure you want to permanently delete "${deleteConfirm.title}"? This cannot be reversed.`}
        confirmLabel="Delete Transaction"
        isDestructive={true}
        isLoading={isDeleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteConfirm({ open: false, id: null, title: '' })}
      />
    </div>
  );
}

