import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { OfflineBanner } from './OfflineBanner';
import { MobileTabBar } from './MobileTabBar';

export function AppLayout() {
  const [navOpen, setNavOpen] = useState(false);

  return (
    <div className="min-h-screen bg-surface-50">
      <Sidebar isOpen={navOpen} onClose={() => setNavOpen(false)} />
      <div className="md:ml-60">
        <Header onOpenNav={() => setNavOpen(true)} />
        <OfflineBanner />
        <main className="p-4 pb-24 sm:p-6 sm:pb-24 md:pb-6">
          <Outlet />
        </main>
      </div>
      <MobileTabBar />
    </div>
  );
}
