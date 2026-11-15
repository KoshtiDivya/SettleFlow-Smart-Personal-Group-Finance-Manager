import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  PiggyBank,
  PlusCircle,
  MinusCircle,
  ArrowRight,
  Receipt,
  Calendar,
  AlertCircle,
  FileText,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { personalApi } from '../api/personalApi';
import { formatCurrency } from '../lib/formatCurrency';
import MonthYearPicker from '../components/personal/MonthYearPicker';
import TransactionModal from '../components/personal/TransactionModal';
import BudgetModal from '../components/personal/BudgetModal';
import ReceiptModal from '../components/personal/ReceiptModal';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import LoadingSpinner from '../components/ui/LoadingSpinner';

const DONUT_COLORS = [
  '#10B981',
  '#2DD4BF',
  '#3B82F6',
  '#8B5CF6',
  '#EC4899',
  '#F59E0B',
  '#FB7185',
  '#06B6D4',
];

export default function DashboardPage() {
  const now = new Date();
  const [selectedDate, setSelectedDate] = useState({
    month: now.getMonth() + 1,
    year: now.getFullYear(),
  });

  // Modal triggers
  const [transactionModalOpen, setTransactionModalOpen] = useState(false);
  const [transactionType, setTransactionType] = useState('EXPENSE');
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [receiptModal, setReceiptModal] = useState({ open: false, url: '', title: '' });

  // 1. Fetch Monthly Analytics
  const {
    data: analyticsData,
    isLoading: analyticsLoading,
    error: analyticsError,
  } = useQuery({
    queryKey: ['personal', 'analytics', selectedDate.month, selectedDate.year],
    queryFn: () =>
      personalApi.getMonthlyAnalytics({
        month: selectedDate.month,
        year: selectedDate.year,
      }),
  });

  // 2. Fetch Recent Transactions (First 5)
  const { data: recentTransactionsData, isLoading: recentLoading } = useQuery({
    queryKey: ['personal', 'transactions', 'recent'],
    queryFn: () =>
      personalApi.getTransactions({
        limit: 5,
        sortBy: 'date',
        sortOrder: 'desc',
      }),
  });

  // 3. Fetch Budgets
  const { data: budgetsData, isLoading: budgetsLoading } = useQuery({
    queryKey: ['personal', 'budgets', selectedDate.month, selectedDate.year],
    queryFn: () =>
      personalApi.getBudgets({
        month: selectedDate.month,
        year: selectedDate.year,
      }),
  });

  const analytics = analyticsData?.data || {};
  const recentTransactions = recentTransactionsData?.data?.transactions || [];
  const budgets = budgetsData?.data?.budgets || [];
  const budgetSummary = budgetsData?.data?.summary || {};

  const totalIncomePaise = analytics.totalIncomePaise || 0;
  const totalExpensePaise = analytics.totalExpensePaise || 0;
  const netSavingsPaise = analytics.netSavingsPaise || 0;
  const savingsRate = analytics.savingsRate || 0;

  // Chart 1: Income vs Expense Data
  const comparisonChartData = [
    {
      name: 'Monthly Overview',
      Income: totalIncomePaise / 100,
      Expenses: totalExpensePaise / 100,
    },
  ];

  // Chart 2: Category Breakdown Donut Data
  const expenseByCategory = (analytics.expenseByCategory || []).map((cat, idx) => ({
    name: cat.category,
    value: cat.totalPaise / 100,
    paise: cat.totalPaise,
    percentage: cat.percentage,
    color: DONUT_COLORS[idx % DONUT_COLORS.length],
  }));

  // Custom Dark Tooltip for Recharts
  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-[#151F32] border border-[#1E293B] p-3 rounded-xl shadow-xl text-xs">
          <p className="font-bold text-[#F1F5F9] mb-1">{label || payload[0]?.name}</p>
          {payload.map((entry, index) => (
            <p key={`item-${index}`} className="flex items-center gap-2" style={{ color: entry.color }}>
              <span className="font-semibold">{entry.name}:</span>
              <span className="tabular-nums font-bold">
                {formatCurrency(Math.round(entry.value * 100))}
              </span>
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Top Header: Title & Month Picker & Quick Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-[#F1F5F9] tracking-tight">
            Financial Dashboard
          </h2>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Real-time insights for your personal cashflow and budget allocations.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto justify-between sm:justify-end">
          <MonthYearPicker
            month={selectedDate.month}
            year={selectedDate.year}
            onChange={setSelectedDate}
          />

          <div className="flex items-center gap-2 flex-1 sm:flex-none justify-end">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setTransactionType('INCOME');
                setTransactionModalOpen(true);
              }}
              className="text-xs"
            >
              <PlusCircle className="h-4 w-4 mr-1 text-[#10B981]" />
              <span className="hidden xs:inline">Add </span>Income
            </Button>

            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                setTransactionType('EXPENSE');
                setTransactionModalOpen(true);
              }}
              className="text-xs"
            >
              <MinusCircle className="h-4 w-4 mr-1" />
              <span className="hidden xs:inline">Add </span>Expense
            </Button>
          </div>
        </div>
      </div>

      {analyticsLoading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3">
          <LoadingSpinner size="lg" />
          <p className="text-xs text-[#94A3B8]">Loading financial ledger data...</p>
        </div>
      ) : (
        <>
          {/* KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Total Balance / Net Savings */}
            <Card className="hover:border-[#1E293B]/80 transition-all">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#94A3B8] uppercase tracking-wider">
                    Net Savings
                  </span>
                  <div
                    className={`p-2 rounded-xl ${
                      netSavingsPaise >= 0
                        ? 'bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/30'
                        : 'bg-[#FB7185]/15 text-[#FB7185] border border-[#FB7185]/30'
                    }`}
                  >
                    <Wallet className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-3">
                  <div
                    className={`text-2xl font-black tabular-nums tracking-tight ${
                      netSavingsPaise >= 0 ? 'text-[#10B981]' : 'text-[#FB7185]'
                    }`}
                  >
                    {formatCurrency(netSavingsPaise)}
                  </div>
                  <div className="flex items-center gap-1.5 mt-1 text-[11px] text-[#94A3B8]">
                    <span>Savings rate:</span>
                    <strong className="text-[#F1F5F9] font-bold">{savingsRate}%</strong>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Total Income */}
            <Card className="hover:border-[#1E293B]/80 transition-all">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#94A3B8] uppercase tracking-wider">
                    Total Income
                  </span>
                  <div className="p-2 rounded-xl bg-[#34D399]/15 text-[#34D399] border border-[#34D399]/30">
                    <TrendingUp className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-3">
                  <div className="text-2xl font-black text-[#34D399] tabular-nums tracking-tight">
                    {formatCurrency(totalIncomePaise)}
                  </div>
                  <div className="text-[11px] text-[#94A3B8] mt-1">
                    Recorded this month
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Total Expenses */}
            <Card className="hover:border-[#1E293B]/80 transition-all">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#94A3B8] uppercase tracking-wider">
                    Total Expenses
                  </span>
                  <div className="p-2 rounded-xl bg-[#FB7185]/15 text-[#FB7185] border border-[#FB7185]/30">
                    <TrendingDown className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-3">
                  <div className="text-2xl font-black text-[#FB7185] tabular-nums tracking-tight">
                    {formatCurrency(totalExpensePaise)}
                  </div>
                  <div className="text-[11px] text-[#94A3B8] mt-1">
                    Outflow this month
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Budget Utilization */}
            <Card className="hover:border-[#1E293B]/80 transition-all">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#94A3B8] uppercase tracking-wider" title="Percentage of monthly allocated budget spent so far">
                    Budget Utilization
                  </span>
                  <div className="p-2 rounded-xl bg-[#2DD4BF]/15 text-[#2DD4BF] border border-[#2DD4BF]/30">
                    <PiggyBank className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-3">
                  <div className="text-2xl font-black text-[#F1F5F9] tabular-nums tracking-tight">
                    {budgetSummary.percentageConsumed ?? budgetSummary.overallPercentageConsumed ?? 0}%
                  </div>
                  <div className="w-full bg-[#0B1120] rounded-full h-1.5 mt-2 overflow-hidden border border-[#1E293B]">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        (budgetSummary.percentageConsumed ?? budgetSummary.overallPercentageConsumed ?? 0) > 100
                          ? 'bg-[#FB7185]'
                          : (budgetSummary.percentageConsumed ?? budgetSummary.overallPercentageConsumed ?? 0) > 80
                          ? 'bg-[#FBBF24]'
                          : 'bg-[#10B981]'
                      }`}
                      style={{
                        width: `${Math.min(100, budgetSummary.percentageConsumed ?? budgetSummary.overallPercentageConsumed ?? 0)}%`,
                      }}
                    />
                  </div>
                  <div className="text-[11px] text-[#94A3B8] mt-1.5">
                    {budgetSummary.percentageConsumed ?? budgetSummary.overallPercentageConsumed ?? 0}% of budget spent so far
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Income vs Expenses Bar Chart */}
            <Card className="lg:col-span-1">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm">Income vs Expenses</CardTitle>
                <Badge variant="teal">Current Month</Badge>
              </CardHeader>
              <CardContent className="pt-2">
                <div className="h-64 w-full">
                  {totalIncomePaise === 0 && totalExpensePaise === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center p-4">
                      <Receipt className="h-8 w-8 text-[#64748B] mb-2" />
                      <p className="text-xs text-[#94A3B8]">No financial data yet</p>
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={comparisonChartData} barGap={12}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                        <XAxis dataKey="name" stroke="#64748B" tick={{ fontSize: 11 }} />
                        <YAxis
                          stroke="#64748B"
                          tick={{ fontSize: 11 }}
                          tickFormatter={(val) => `₹${val}`}
                        />
                        <Tooltip content={<CustomTooltip />} />
                        <Bar
                          dataKey="Income"
                          fill="#34D399"
                          radius={[6, 6, 0, 0]}
                          maxBarSize={50}
                        />
                        <Bar
                          dataKey="Expenses"
                          fill="#FB7185"
                          radius={[6, 6, 0, 0]}
                          maxBarSize={50}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Expense Breakdown Donut Chart */}
            <Card className="lg:col-span-2">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div>
                  <CardTitle className="text-sm">Expense by Category</CardTitle>
                  <p className="text-[11px] text-[#94A3B8]">
                    Breakdown of monthly spending allocations
                  </p>
                </div>
                <Link
                  to="/analytics"
                  className="text-xs text-[#10B981] hover:underline flex items-center gap-1"
                >
                  Deep Dive <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </CardHeader>
              <CardContent className="pt-2">
                {expenseByCategory.length === 0 ? (
                  <div className="h-64 flex flex-col items-center justify-center text-center p-4">
                    <Receipt className="h-8 w-8 text-[#64748B] mb-2" />
                    <p className="text-xs text-[#94A3B8]">No expenses recorded this month</p>
                    <Button
                      size="sm"
                      variant="outline"
                      className="mt-3"
                      onClick={() => {
                        setTransactionType('EXPENSE');
                        setTransactionModalOpen(true);
                      }}
                    >
                      Record First Expense
                    </Button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center min-h-[16rem] md:h-64">
                    <div className="h-48 sm:h-56 md:h-full w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={expenseByCategory}
                            cx="50%"
                            cy="50%"
                            innerRadius={50}
                            outerRadius={75}
                            paddingAngle={4}
                            dataKey="value"
                          >
                            {expenseByCategory.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip content={<CustomTooltip />} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>

                    <div className="space-y-2 max-h-48 md:max-h-56 overflow-y-auto pr-1 sm:pr-2">
                      {expenseByCategory.map((cat) => (
                        <div
                          key={cat.name}
                          className="flex items-center justify-between text-xs py-1 border-b border-[#1E293B]/40"
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: cat.color }}
                            />
                            <span className="text-[#F1F5F9] font-medium truncate max-w-[120px]">
                              {cat.name}
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="font-bold tabular-nums text-[#F1F5F9]">
                              {formatCurrency(cat.paise)}
                            </span>
                            <span className="text-[10px] text-[#94A3B8] ml-1.5">
                              ({cat.percentage}%)
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Lower Grid: Recent Transactions & Active Budgets */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Recent Transactions List */}
            <Card className="lg:col-span-2">
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <div>
                  <CardTitle className="text-sm">Recent Transactions</CardTitle>
                  <p className="text-[11px] text-[#94A3B8]">Latest entries across all categories</p>
                </div>
                <Link
                  to="/transactions"
                  className="text-xs text-[#10B981] hover:underline flex items-center gap-1 font-semibold"
                >
                  View All <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </CardHeader>
              <CardContent className="p-0">
                {recentTransactions.length === 0 ? (
                  <div className="p-8 text-center">
                    <p className="text-xs text-[#94A3B8]">No transactions recorded yet.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#0B1120]/60 text-[#94A3B8] border-y border-[#1E293B]">
                        <tr>
                          <th className="py-2.5 px-4 font-semibold">Title</th>
                          <th className="py-2.5 px-3 font-semibold">Category</th>
                          <th className="py-2.5 px-3 font-semibold">Date</th>
                          <th className="py-2.5 px-3 font-semibold">Method</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Amount</th>
                          <th className="py-2.5 px-3 font-semibold text-center">Receipt</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1E293B]/60">
                        {recentTransactions.map((tx) => (
                          <tr
                            key={tx._id}
                            className="hover:bg-[#1A2744]/40 transition-colors"
                          >
                            <td className="py-3 px-4 font-medium text-[#F1F5F9]">
                              <div className="truncate max-w-[160px]">{tx.title}</div>
                              {tx.notes && (
                                <div className="text-[10px] text-[#64748B] truncate max-w-[160px]">
                                  {tx.notes}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-3">
                              <Badge variant="default" className="text-[11px] py-0 px-2">
                                {tx.category}
                              </Badge>
                            </td>
                            <td className="py-3 px-3 text-[#94A3B8] tabular-nums whitespace-nowrap">
                              {new Date(tx.date).toLocaleDateString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                              })}
                            </td>
                            <td className="py-3 px-3 text-[#94A3B8] text-[11px]">
                              {tx.paymentMethod}
                            </td>
                            <td
                              className={`py-3 px-4 text-right font-bold tabular-nums whitespace-nowrap ${
                                tx.type === 'INCOME' ? 'text-[#34D399]' : 'text-[#FB7185]'
                              }`}
                            >
                              {tx.type === 'INCOME' ? '+' : '-'} {formatCurrency(tx.amountPaise)}
                            </td>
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
                                <span className="text-[#64748B]">-</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Monthly Budget Summary Card */}
            <Card className="lg:col-span-1 flex flex-col justify-between">
              <div>
                <CardHeader className="flex flex-row items-center justify-between pb-3">
                  <CardTitle className="text-sm">Budgets</CardTitle>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs px-2.5"
                    onClick={() => setBudgetModalOpen(true)}
                  >
                    + Set Budget
                  </Button>
                </CardHeader>
                <CardContent className="space-y-3 pt-1">
                  {budgets.length === 0 ? (
                    <div className="py-8 text-center">
                      <PiggyBank className="h-8 w-8 text-[#64748B] mx-auto mb-2" />
                      <p className="text-xs text-[#94A3B8]">
                        No budget set for {selectedDate.month}/{selectedDate.year}.
                      </p>
                      <Button
                        size="sm"
                        variant="primary"
                        className="mt-3 text-xs"
                        onClick={() => setBudgetModalOpen(true)}
                      >
                        Create Monthly Budget
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {budgets.slice(0, 4).map((b) => (
                        <div
                          key={b._id}
                          className="p-2.5 rounded-xl bg-[#0B1120] border border-[#1E293B]"
                        >
                          <div className="flex items-center justify-between text-xs mb-1">
                            <span className="font-semibold text-[#F1F5F9]">{b.category}</span>
                            <span className="text-[11px] tabular-nums font-bold text-[#94A3B8]">
                              {formatCurrency(b.actualSpentPaise)} /{' '}
                              <strong className="text-[#F1F5F9]">
                                {formatCurrency(b.monthlyBudgetPaise)}
                              </strong>
                            </span>
                          </div>
                          <div className="w-full bg-[#151F32] rounded-full h-1.5 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                b.isExceeded
                                  ? 'bg-[#FB7185]'
                                  : b.isThresholdReached
                                  ? 'bg-[#FBBF24]'
                                  : 'bg-[#10B981]'
                              }`}
                              style={{ width: `${Math.min(100, b.percentageConsumed)}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between text-[10px] text-[#64748B] mt-1">
                            <span>{b.percentageConsumed}% consumed</span>
                            {b.isExceeded ? (
                              <span className="text-[#FB7185] font-bold">Exceeded!</span>
                            ) : (
                              <span>{formatCurrency(b.remainingPaise)} left</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </div>

              {budgets.length > 0 && (
                <div className="p-4 border-t border-[#1E293B] text-center">
                  <Link
                    to="/budgets"
                    className="text-xs text-[#10B981] hover:underline font-semibold"
                  >
                    Manage All Budgets ({budgets.length}) &rarr;
                  </Link>
                </div>
              )}
            </Card>
          </div>
        </>
      )}

      {/* Modals */}
      <TransactionModal
        isOpen={transactionModalOpen}
        initialType={transactionType}
        onClose={() => setTransactionModalOpen(false)}
      />

      <BudgetModal
        isOpen={budgetModalOpen}
        initialMonth={selectedDate.month}
        initialYear={selectedDate.year}
        existingBudgetCategories={budgets.map((b) => b.category)}
        onClose={() => setBudgetModalOpen(false)}
      />

      <ReceiptModal
        isOpen={receiptModal.open}
        receiptUrl={receiptModal.url}
        title={receiptModal.title}
        onClose={() => setReceiptModal({ open: false, url: '', title: '' })}
      />
    </div>
  );
}

