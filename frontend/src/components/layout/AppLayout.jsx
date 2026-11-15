import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Navbar from './Navbar';

export default function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  const isGroupMode = location.pathname.startsWith('/groups');

  // Determine clean breadcrumb section name
  const getSectionName = (pathname) => {
    if (pathname.startsWith('/dashboard')) return 'Dashboard';
    if (pathname.startsWith('/transactions')) return 'Transactions';
    if (pathname.startsWith('/budgets')) return 'Budgets';
    if (pathname.startsWith('/analytics')) return 'Analytics';
    if (pathname.startsWith('/profile')) return 'Profile Settings';
    if (pathname === '/groups/join') return 'Join Group';
    if (pathname.startsWith('/groups/') && pathname !== '/groups') return 'Group Details';
    if (pathname.startsWith('/groups')) return 'Groups';
    return 'Overview';
  };

  const section = getSectionName(location.pathname);

  return (
    <div className="h-[100dvh] bg-[#0B1120] text-[#F1F5F9] flex overflow-hidden antialiased selection:bg-[#10B981]/30 selection:text-[#10B981]">
      {/* Sidebar navigation: permanently sticks to the screen on desktop/laptop */}
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Main content body: fixed height container where only content scrolls */}
      <div className="flex-1 flex flex-col min-w-0 h-[100dvh] overflow-hidden">
        <Navbar
          onMenuClick={() => setSidebarOpen(true)}
          section={section}
          isGroupMode={isGroupMode}
        />
        <main className="flex-1 overflow-y-auto p-3.5 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto safe-bottom">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
