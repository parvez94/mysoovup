import { Outlet, useLocation } from 'react-router';
import { useEffect, useRef } from 'react';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { PlayerBar } from './PlayerBar';
import { MobileNav } from './MobileNav';

export function AppLayout() {
  const mainRef = useRef<HTMLElement>(null);
  const { pathname } = useLocation();

  // The page scrolls inside <main>, so reset it on navigation.
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <div className="flex h-dvh flex-col">
      <div className="flex min-h-0 flex-1">
        <Sidebar />
        <main ref={mainRef} className="min-w-0 flex-1 overflow-y-auto">
          <TopBar />
          <div className="px-4 pb-12 md:px-8">
            <Outlet />
          </div>
        </main>
      </div>
      <PlayerBar />
      <MobileNav />
    </div>
  );
}
