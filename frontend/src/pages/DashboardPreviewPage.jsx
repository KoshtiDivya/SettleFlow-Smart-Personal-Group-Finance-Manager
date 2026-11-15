import { Link, useNavigate } from 'react-router-dom';
import {
  Scale,
  User as UserIcon,
  LogOut,
  Sparkles,
  Wallet,
  Users,
  ShieldCheck,
  ArrowRight,
  TrendingUp,
  Receipt,
  CheckCircle2,
} from 'lucide-react';
import { toast } from 'sonner';
import useAuth from '../hooks/useAuth';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card';
import { formatCurrency } from '../lib/formatCurrency';

export default function DashboardPreviewPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    toast.success('Logged out successfully');
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#0B1120] text-[#F1F5F9] flex flex-col">
      {/* Top Navbar */}
      <header className="border-b border-[#1E293B] bg-[#0F172A]/90 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-[#10B981] to-[#2DD4BF] p-0.5 shadow-md shadow-[#10B981]/20">
              <div className="h-full w-full bg-[#0B1120] rounded-[10px] flex items-center justify-center">
                <Scale className="h-4 w-4 text-[#10B981]" />
              </div>
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-[#F1F5F9]">
                Settle<span className="text-[#10B981]">Flow</span>
              </span>
              <span className="ml-2 hidden sm:inline-block px-2 py-0.5 text-[10px] font-semibold rounded-full bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/30">
                Dual-Mode Finance
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/profile"
              className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-[#151F32] border border-[#1E293B] hover:border-[#10B981]/40 transition-colors"
            >
              <div className="w-6 h-6 rounded-lg bg-[#0F172A] border border-[#10B981]/30 flex items-center justify-center overflow-hidden text-xs font-bold text-[#10B981]">
                {user?.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user?.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  user?.name?.charAt(0).toUpperCase()
                )}
              </div>
              <span className="text-xs font-medium text-[#F1F5F9] max-w-[120px] truncate">
                {user?.name}
              </span>
            </Link>

            <Button
              variant="ghost"
              size="sm"
              onClick={handleLogout}
              className="text-xs text-[#94A3B8] hover:text-[#FB7185]"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sign Out</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Main Workspace Preview */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Welcome Banner */}
        <div className="relative overflow-hidden p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#151F32] via-[#151F32] to-[#10B981]/10 border border-[#1E293B]">
          <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
            <Scale className="h-48 w-48 text-[#10B981]" />
          </div>

          <div className="max-w-2xl space-y-3">
            <div className="flex items-center gap-2">
              <Badge variant="emerald">Authentication Ready</Badge>
              <span className="text-xs text-[#64748B]">•</span>
              <span className="text-xs text-[#94A3B8]">
                Signed in as <strong className="text-[#F1F5F9]">{user?.email}</strong>
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F1F5F9]">
              Welcome back, {user?.name?.split(' ')[0]}!
            </h1>
            <p className="text-sm text-[#94A3B8] leading-relaxed">
              Your account is active and protected with bank-grade encryption and real-time ledger synchronization.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <Link to="/profile">
                <Button size="sm" variant="primary">
                  <UserIcon className="h-3.5 w-3.5" />
                  Manage Profile & Avatar
                </Button>
              </Link>
            </div>
          </div>
        </div>

        {/* Dual Mode Architecture Showcase */}
        <div>
          <div className="mb-4">
            <h2 className="text-lg font-bold text-[#F1F5F9]">Application Workspace Modes</h2>
            <p className="text-xs text-[#94A3B8]">
              Seamlessly switch between personal finance and shared expense splitting under a single account.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {/* Mode 1: Personal Finance */}
            <Card className="hover:border-[#10B981]/40 transition-colors">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2.5 rounded-xl bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/30">
                      <Wallet className="h-5 w-5" />
                    </div>
                    <div>
                      <CardTitle>Personal Finance Mode</CardTitle>
                      <CardDescription>Income, expenses & monthly category budgets</CardDescription>
                    </div>
                  </div>
                  <Badge variant="emerald">Mode 1</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-[#0F172A] border border-[#1E293B]">
                    <span className="text-[#94A3B8] block text-[11px]">Monthly Budget</span>
                    <span className="text-base font-bold text-[#34D399] tabular-nums mt-0.5 block">
                      {formatCurrency(5000000)}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-[#0F172A] border border-[#1E293B]">
                    <span className="text-[#94A3B8] block text-[11px]">Current Burn</span>
                    <span className="text-base font-bold text-[#FB7185] tabular-nums mt-0.5 block">
                      {formatCurrency(1425000)}
                    </span>
                  </div>
                </div>

                <ul className="text-xs text-[#94A3B8] space-y-1.5 pt-1">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />
                    Multi-category income & expense recording
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />
                    Visual burn-rate warning thresholds at 80% & 100%
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />
                    Recharts monthly trends & category donut distribution
                  </li>
                </ul>
              </CardContent>
            </Card>

            {/* Mode 2: Group Expense Ledger */}
            <Card className="hover:border-[#2DD4BF]/40 transition-colors">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2.5 rounded-xl bg-[#2DD4BF]/15 text-[#2DD4BF] border border-[#2DD4BF]/30">
                      <Users className="h-5 w-5" />
                    </div>
                    <div>
                      <CardTitle>Group Expense Ledger Mode</CardTitle>
                      <CardDescription>Split bills & simplify group debts</CardDescription>
                    </div>
                  </div>
                  <Badge variant="teal">Mode 2</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-[#0F172A] border border-[#1E293B]">
                    <span className="text-[#94A3B8] block text-[11px]">Total You Are Owed</span>
                    <span className="text-base font-bold text-[#34D399] tabular-nums mt-0.5 block">
                      {formatCurrency(340000)}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-[#0F172A] border border-[#1E293B]">
                    <span className="text-[#94A3B8] block text-[11px]">Total You Owe</span>
                    <span className="text-base font-bold text-[#FB7185] tabular-nums mt-0.5 block">
                      {formatCurrency(120000)}
                    </span>
                  </div>
                </div>

                <ul className="text-xs text-[#94A3B8] space-y-1.5 pt-1">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#2DD4BF]" />
                    Equal, Exact, and % splits with remainder paise distribution
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#2DD4BF]" />
                    Greedy min-cash-flow algorithm reducing debts to ≤ N-1 transfers
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#2DD4BF]" />
                    Cloudinary bill photo vault & UPI settlement proof
                  </li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}

