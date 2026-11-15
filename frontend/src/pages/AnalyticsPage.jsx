import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  TrendingUp,
  TrendingDown,
  Calendar,
  ArrowUpRight,
  ArrowDownRight,
  PieChart as PieIcon,
  BarChart3,
  Receipt,
  Sparkles,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { personalApi } from '../api/personalApi';
import { formatCurrency } from '../lib/formatCurrency';
import MonthYearPicker from '../components/personal/MonthYearPicker';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import LoadingSpinner from '../components/ui/LoadingSpinner';

const EXPENSE_COLORS = [
  '#FB7185', // Rose
  '#F59E0B', // Amber
  '#8B5CF6', // Purple
  '#F97316', // Orange
  '#EC4899', // Pink
  '#A855F7', // Violet
  '#E11D48', // Crimson
  '#D946EF', // Magenta
];

const INCOME_COLORS = [
  '#10B981', // Emerald
  '#34D399', // Mint
  '#2DD4BF', // Teal
  '#06B6D4', // Cyan
  '#38BDF8', // Sky Blue
  '#3B82F6', // Blue
  '#14B8A6', // Aquamarine
  '#84CC16', // Lime
];

export default function AnalyticsPage() {
  const now = new Date();
  const [selectedDate, setSelectedDate] = useState({
    month: now.getMonth() + 1,
    year: now.getFullYear(),
  });

  const { data: analyticsResponse, isLoading } = useQuery({
    queryKey: ['personal', 'analytics', selectedDate.month, selectedDate.year],
    queryFn: () =>
      personalApi.getMonthlyAnalytics({
        month: selectedDate.month,
        year: selectedDate.year,
      }),
  });

  const analytics = analyticsResponse?.data || {};

  const totalIncomePaise = analytics.totalIncomePaise || 0;
  const totalExpensePaise = analytics.totalExpensePaise || 0;
  const netSavingsPaise = analytics.netSavingsPaise || 0;
  const savingsRate = analytics.savingsRate || 0;
  const comparison = analytics.comparisonWithPreviousMonth || {};

  const expenseByCategory = (analytics.expenseByCategory || []).map((c, idx) => ({
    name: c.category,
    value: c.totalPaise / 100,
    paise: c.totalPaise,
    percentage: c.percentage,
    count: c.count,
    color: EXPENSE_COLORS[idx % EXPENSE_COLORS.length],
  }));

  const incomeByCategory = (analytics.incomeByCategory || []).map((c, idx) => ({
    name: c.category,
    value: c.totalPaise / 100,
    paise: c.totalPaise,
    percentage: c.percentage,
    count: c.count,
    color: INCOME_COLORS[idx % INCOME_COLORS.length],
  }));

  const dailyTrend = (analytics.dailySpendingSummary || []).map((d) => ({
    day: `Day ${d.day}`,
    Expenses: d.expensePaise / 100,
    Income: d.incomePaise / 100,
    expensePaise: d.expensePaise,
    incomePaise: d.incomePaise,
  }));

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
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-[#F1F5F9] tracking-tight">
            Financial Analytics & Trends
          </h2>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Deep-dive cashflow analysis, category ratios, and month-over-month growth indicators.
          </p>
        </div>

        <MonthYearPicker
          month={selectedDate.month}
          year={selectedDate.year}
          onChange={setSelectedDate}
        />
      </div>

      {isLoading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3">
          <LoadingSpinner size="lg" />
          <p className="text-xs text-[#94A3B8]">Aggregating financial trends...</p>
        </div>
      ) : (
        <>
          {/* Month-over-Month Comparison Card */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-sm">Month-over-Month Performance</CardTitle>
                  <p className="text-[11px] text-[#94A3B8]">
                    Compared to previous month ({comparison?.previousMonth?.month}/
                    {comparison?.previousMonth?.year})
                  </p>
                </div>
                <Badge variant="teal">Comparative Delta</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* Income Delta */}
                <div className="p-4 rounded-xl bg-[#0B1120] border border-[#1E293B]">
                  <span className="text-[11px] font-semibold text-[#94A3B8] uppercase">
                    Income Growth
                  </span>
                  <div className="flex items-center gap-2 mt-1.5">
                    <span className="text-xl font-bold text-[#F1F5F9] tabular-nums">
                      {comparison.incomeChangePercent > 0 ? '+' : ''}
                      {comparison.incomeChangePercent || 0}%
                    </span>
                    {comparison.incomeChangePercent >= 0 ? (
                      <span className="p-1 rounded bg-[#10B981]/15 text-[#10B981]">
                        <ArrowUpRight className="h-4 w-4" />
                      </span>
                    ) : (
                      <span className="p-1 rounded bg-[#FB7185]/15 text-[#FB7185]">
                        <ArrowDownRight className="h-4 w-4" />
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-[#64748B] mt-1">
                    Previous: {formatCurrency(comparison?.previousMonth?.totalIncomePaise || 0)}
                  </p>
                </div>

                {/* Expense Delta */}
                <div className="p-4 rounded-xl bg-[#0B1120] border border-[#1E293B]">
                  <span className="text-[11px] font-semibold text-[#94A3B8] uppercase">
                    Spending Change
                  </span>
                  <div className="flex items-center gap-2 mt-1.5">
                    <span className="text-xl font-bold text-[#F1F5F9] tabular-nums">
                      {comparison.expenseChangePercent > 0 ? '+' : ''}
                      {comparison.expenseChangePercent || 0}%
                    </span>
                    {comparison.expenseChangePercent <= 0 ? (
                      <span className="p-1 rounded bg-[#10B981]/15 text-[#10B981]">
                        <ArrowDownRight className="h-4 w-4" />
                      </span>
                    ) : (
                      <span className="p-1 rounded bg-[#FB7185]/15 text-[#FB7185]">
                        <ArrowUpRight className="h-4 w-4" />
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-[#64748B] mt-1">
                    Previous: {formatCurrency(comparison?.previousMonth?.totalExpensePaise || 0)}
                  </p>
                </div>

                {/* Net Savings Delta */}
                <div className="p-4 rounded-xl bg-[#0B1120] border border-[#1E293B]">
                  <span className="text-[11px] font-semibold text-[#94A3B8] uppercase">
                    Savings Delta
                  </span>
                  <div className="flex items-center gap-2 mt-1.5">
                    <span
                      className={`text-xl font-bold tabular-nums ${
                        (comparison.savingsChangePaise || 0) >= 0
                          ? 'text-[#10B981]'
                          : 'text-[#FB7185]'
                      }`}
                    >
                      {(comparison.savingsChangePaise || 0) >= 0 ? '+' : ''}
                      {formatCurrency(comparison.savingsChangePaise || 0)}
                    </span>
                  </div>
                  <p className="text-[10px] text-[#64748B] mt-1">
                    Previous: {formatCurrency(comparison?.previousMonth?.netSavingsPaise || 0)}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Daily Trend Chart */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Daily Cashflow Trend</CardTitle>
              <p className="text-[11px] text-[#94A3B8]">
                Daily trajectory of expenses vs income throughout the month
              </p>
            </CardHeader>
            <CardContent>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={dailyTrend}>
                    <defs>
                      <linearGradient id="colorExpense" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#FB7185" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#FB7185" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="colorIncome" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10B981" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                    <XAxis
                      dataKey="day"
                      stroke="#64748B"
                      tick={{ fontSize: 10 }}
                      interval="preserveStartEnd"
                    />
                    <YAxis
                      stroke="#64748B"
                      tick={{ fontSize: 10 }}
                      tickFormatter={(val) => `₹${val}`}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="Expenses"
                      stroke="#FB7185"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#colorExpense)"
                    />
                    <Area
                      type="monotone"
                      dataKey="Income"
                      stroke="#10B981"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#colorIncome)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Two Donut Charts: Expense Categories vs Income Categories */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Expense Breakdown */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Expense Allocations</CardTitle>
                <p className="text-[11px] text-[#94A3B8]">Share by expense category</p>
              </CardHeader>
              <CardContent>
                {expenseByCategory.length === 0 ? (
                  <div className="h-64 flex flex-col items-center justify-center text-center">
                    <Receipt className="h-8 w-8 text-[#64748B] mb-2" />
                    <p className="text-xs text-[#94A3B8]">No expenses recorded for this month</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center min-h-[16rem]">
                    <div className="h-48 sm:h-full w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={expenseByCategory}
                            cx="50%"
                            cy="50%"
                            innerRadius={50}
                            outerRadius={75}
                            paddingAngle={3}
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

                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {expenseByCategory.map((cat) => (
                        <div
                          key={cat.name}
                          className="flex items-center justify-between text-xs py-1 border-b border-[#1E293B]/40"
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2 w-2 rounded-full shrink-0"
                              style={{ backgroundColor: cat.color }}
                            />
                            <span className="text-[#F1F5F9] font-medium truncate max-w-[100px]">
                              {cat.name}
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="font-bold tabular-nums text-[#F1F5F9]">
                              {formatCurrency(cat.paise)}
                            </span>
                            <span className="text-[10px] text-[#94A3B8] ml-1">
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

            {/* Income Sources */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Income Streams</CardTitle>
                <p className="text-[11px] text-[#94A3B8]">Breakdown by income source</p>
              </CardHeader>
              <CardContent>
                {incomeByCategory.length === 0 ? (
                  <div className="h-64 flex flex-col items-center justify-center text-center">
                    <Receipt className="h-8 w-8 text-[#64748B] mb-2" />
                    <p className="text-xs text-[#94A3B8]">No income recorded for this month</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center min-h-[16rem]">
                    <div className="h-48 sm:h-full w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={incomeByCategory}
                            cx="50%"
                            cy="50%"
                            innerRadius={50}
                            outerRadius={75}
                            paddingAngle={3}
                            dataKey="value"
                          >
                            {incomeByCategory.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip content={<CustomTooltip />} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>

                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {incomeByCategory.map((cat) => (
                        <div
                          key={cat.name}
                          className="flex items-center justify-between text-xs py-1 border-b border-[#1E293B]/40"
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2 w-2 rounded-full shrink-0"
                              style={{ backgroundColor: cat.color }}
                            />
                            <span className="text-[#F1F5F9] font-medium truncate max-w-[100px]">
                              {cat.name}
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="font-bold tabular-nums text-[#F1F5F9]">
                              {formatCurrency(cat.paise)}
                            </span>
                            <span className="text-[10px] text-[#94A3B8] ml-1">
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
        </>
      )}
    </div>
  );
}

