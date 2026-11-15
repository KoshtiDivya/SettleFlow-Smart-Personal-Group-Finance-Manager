import { Menu } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';

export default function Navbar({
  onMenuClick,
  section = 'Transactions',
  isGroupMode = false,
}) {
  const { user } = useAuth();

  return (
    <header className="h-16 bg-[#0F172A]/80 backdrop-blur-md border-b border-[#1E293B] sticky top-0 z-30 px-3 sm:px-4 md:px-8 flex items-center justify-between shrink-0">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <button
          onClick={onMenuClick}
          className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#151F32] transition-colors cursor-pointer"
          aria-label="Open sidebar"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* User-Friendly Breadcrumb Trail: Eliminates duplicate page headers */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 sm:gap-2 text-xs min-w-0">
          <span className="text-[#94A3B8] font-medium hidden sm:inline whitespace-nowrap">
            {isGroupMode ? 'Group Ledger' : 'Personal Finance'}
          </span>
          <span className="text-[#64748B] hidden sm:inline">/</span>
          <span className="px-2 sm:px-2.5 py-1 rounded-md bg-[#151F32] border border-[#1E293B] text-[#10B981] font-semibold tracking-wide truncate max-w-[140px] xs:max-w-[200px] sm:max-w-none">
            {section}
          </span>
        </nav>
      </div>

      <div className="flex items-center gap-3 md:gap-4">
        {/* System Live Status Pill */}
        <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#10B981]/10 border border-[#10B981]/25 text-xs text-[#10B981] font-medium">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#10B981] opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#10B981]"></span>
          </span>
          <span>Live Sync</span>
        </div>

        {/* User Pill / Greeting */}
        <div className="flex items-center gap-2.5 pl-2 border-l border-[#1E293B]">
          <span className="text-xs text-[#94A3B8] hidden lg:inline">
            Hello, <strong className="text-[#F1F5F9]">{user?.name?.split(' ')[0] || 'there'}</strong>
          </span>
          {user?.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={user.name}
              className="h-8 w-8 rounded-full object-cover border border-[#10B981]/40"
            />
          ) : (
            <div className="h-8 w-8 rounded-full bg-[#10B981]/20 border border-[#10B981]/40 flex items-center justify-center text-xs font-bold text-[#10B981]">
              {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
