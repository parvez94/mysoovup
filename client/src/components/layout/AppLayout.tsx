import { Outlet, useLocation } from 'react-router';
import { useEffect, useRef, useState } from 'react';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { PlayerBar } from './PlayerBar';
import { MobileNav } from './MobileNav';
import { QueuePanel } from '@/components/player/QueuePanel';
import { FullPlayer } from '@/components/player/FullPlayer';
import { usePlayer } from '@/stores/player';

export function AppLayout() {
  const mainRef = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  const queueOpen = usePlayer((s) => s.queueOpen);
  const [fullOpen, setFullOpen] = useState(false);

  // The page scrolls inside <main>, so reset it on navigation.
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
    setFullOpen(false);
  }, [pathname]);

  return (
    <div className="flex h-dvh flex-col">
      <div className="flex min-h-0 flex-1">
        <Sidebar />
        <main ref={mainRef} className="min-w-0 flex-1 overflow-y-auto">
          <TopBar />
          <div className="px-4 pb-16 md:px-8">
            <Outlet />
          </div>
        </main>
        {queueOpen && <QueuePanel />}
      </div>
      <PlayerBar onExpand={() => setFullOpen(true)} />
      <MobileNav />
      <FullPlayer open={fullOpen} onClose={() => setFullOpen(false)} />
    </div>
  );
}
