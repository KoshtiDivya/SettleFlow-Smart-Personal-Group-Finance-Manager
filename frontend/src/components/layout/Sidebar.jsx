import { useState } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Receipt,
  PiggyBank,
  TrendingUp,
  User,
  LogOut,
  Sparkles,
  Users,
  UserPlus,
  Wallet,
  X,
  Plus,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { cn } from '../../lib/utils';
import GroupModal from '../groups/GroupModal';

export default function Sidebar({ isOpen, onClose }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [isCreateGroupOpen, setIsCreateGroupOpen] = useState(false);

  // Group Ledger mode is active if URL starts with /groups
  const isGroupMode = location.pathname.startsWith('/groups');

  const personalNavItems = [
    {
      label: 'Dashboard',
      to: '/dashboard',
      icon: LayoutDashboard,
    },
    {
      label: 'Transactions',
      to: '/transactions',
      icon: Receipt,
    },
    {
      label: 'Budgets',
      to: '/budgets',
      icon: PiggyBank,
    },
    {
      label: 'Analytics',
      to: '/analytics',
      icon: TrendingUp,
    },
    {
      label: 'Profile',
      to: '/profile',
      icon: User,
    },
  ];

  const groupNavItems = [
    {
      label: 'All Groups',
      to: '/groups',
      icon: Users,
    },
    {
      label: 'Join Group',
      to: '/groups/join',
      icon: UserPlus,
    },
    {
      label: 'Profile',
      to: '/profile',
      icon: User,
    },
  ];

  const currentNavItems = isGroupMode ? groupNavItems : personalNavItems;

  const handleLogout = async () => {
    try {
      await logout();
    } catch {
      // Ignored: state resets cleanly
    }
  };

  const handleSwitchToPersonal = () => {
    if (isGroupMode) {
      navigate('/dashboard');
      if (onClose) onClose();
    }
  };

  const handleSwitchToGroups = () => {
    if (!isGroupMode) {
      navigate('/groups');
      if (onClose) onClose();
    }
  };

  return (
    <>
      {/* Mobile/Tablet Backdrop (visible when drawer open on < lg screens) */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar Container: Sticks permanently to the screen on desktop, slides out cleanly on tablets & mobile */}
      <aside
        className={cn(
          'fixed lg:static inset-y-0 left-0 z-50 w-72 max-w-[85vw] flex flex-col bg-[#0F172A] border-r border-[#1E293B] transition-transform duration-300 ease-in-out lg:translate-x-0 h-[100dvh] shrink-0',
          isOpen ? 'translate-x-0' : '-translate-x-full pointer-events-none lg:pointer-events-auto'
        )}
      >
        {/* Brand Header */}
        <div className="h-18 px-5 sm:px-6 flex items-center justify-between border-b border-[#1E293B] shrink-0">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-[#10B981] to-[#2DD4BF] flex items-center justify-center shadow-lg shadow-[#10B981]/25">
              <Sparkles className="h-5 w-5 text-slate-950 stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-lg tracking-tight text-[#F1F5F9]">
                  Settle<span className="text-[#10B981]">Flow</span>
                </span>
                <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-[#10B981]/20 text-[#10B981] border border-[#10B981]/30">
                  v1.0
                </span>
              </div>
              <p className="text-[11px] text-[#94A3B8] font-medium">Smart Financial OS</p>
            </div>
          </div>

          {/* Mobile / Tablet close button */}
          <button
            onClick={onClose}
            className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#151F32] cursor-pointer"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Dual Mode Switcher Banner */}
        <div className="p-4 mx-4 my-4 rounded-xl bg-[#151F32] border border-[#1E293B]">
          <div className="text-[11px] font-semibold text-[#94A3B8] uppercase tracking-wider mb-2">
            Active Mode
          </div>
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#0B1120] rounded-lg border border-[#1E293B]">
            <button
              type="button"
              onClick={handleSwitchToPersonal}
              className={cn(
                'flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-xs font-semibold transition-all cursor-pointer',
                !isGroupMode
                  ? 'bg-[#10B981]/20 border border-[#10B981]/40 text-[#10B981] shadow-xs'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#151F32]'
              )}
            >
              <Wallet className="h-3.5 w-3.5" />
              <span>Personal</span>
            </button>

            <button
              type="button"
              onClick={handleSwitchToGroups}
              className={cn(
                'flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-xs font-semibold transition-all cursor-pointer',
                isGroupMode
                  ? 'bg-[#10B981]/20 border border-[#10B981]/40 text-[#10B981] shadow-xs'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#151F32]'
              )}
            >
              <Users className="h-3.5 w-3.5" />
              <span>Groups</span>
            </button>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-4 space-y-1.5 overflow-y-auto py-2">
          <div className="flex items-center justify-between px-3 mb-2">
            <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider">
              {isGroupMode ? 'Group Ledger' : 'Personal Finance'}
            </span>
            {isGroupMode && (
              <button
                type="button"
                onClick={() => setIsCreateGroupOpen(true)}
                className="text-[11px] font-semibold text-[#10B981] hover:text-[#2DD4BF] flex items-center gap-1 cursor-pointer"
                title="Create Group"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New</span>
              </button>
            )}
          </div>

          {currentNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/groups'}
                onClick={() => {
                  if (onClose) onClose();
                }}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150',
                    isActive
                      ? 'bg-[#10B981]/15 text-[#10B981] font-semibold border border-[#10B981]/30 shadow-sm shadow-[#10B981]/10'
                      : 'text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#151F32]'
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* User Card & Logout Footer */}
        <div className="p-4 border-t border-[#1E293B] bg-[#0F172A]/90 safe-bottom shrink-0">
          <div className="flex items-center justify-between gap-3 p-2 rounded-xl bg-[#151F32]/60 border border-[#1E293B]/60 mb-2">
            <div className="flex items-center gap-2.5 min-w-0">
              {user?.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.name}
                  className="h-9 w-9 rounded-full object-cover border border-[#10B981]/40 shrink-0"
                />
              ) : (
                <div className="h-9 w-9 rounded-full bg-gradient-to-tr from-[#10B981]/30 to-[#2DD4BF]/20 border border-[#10B981]/40 flex items-center justify-center text-sm font-bold text-[#10B981] shrink-0">
                  {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#F1F5F9] truncate">
                  {user?.name || 'User'}
                </p>
                <p className="text-[11px] text-[#94A3B8] truncate">{user?.email}</p>
              </div>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-[#FB7185] bg-[#FB7185]/10 hover:bg-[#FB7185]/20 border border-[#FB7185]/20 transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Global Quick Create Group Modal */}
      <GroupModal
        isOpen={isCreateGroupOpen}
        onClose={() => setIsCreateGroupOpen(false)}
        onSuccess={(group) => {
          if (group?._id) {
            navigate(`/groups/${group._id}`);
          }
        }}
      />
    </>
  );
}
