import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ChevronLeft, ChevronRight, LayoutDashboard, LogOut, ShieldCheck, UserRound } from 'lucide-react';
import { useAuth } from '@/stores/auth';
import { Logo } from '@/components/Logo';

export function TopBar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 bg-night/85 px-4 backdrop-blur-md md:px-8">
      <div className="flex items-center gap-2">
        <Logo className="md:hidden" />
        <div className="hidden gap-2 md:flex">
          <button type="button" onClick={() => navigate(-1)} className="rounded-full bg-velvet p-1.5 text-dusk hover:text-mist" aria-label="Go back">
            <ChevronLeft className="size-5" />
          </button>
          <button type="button" onClick={() => navigate(1)} className="rounded-full bg-velvet p-1.5 text-dusk hover:text-mist" aria-label="Go forward">
            <ChevronRight className="size-5" />
          </button>
        </div>
      </div>

      {user ? (
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-haspopup="menu"
            className="flex items-center gap-2 rounded-full bg-velvet py-1 pr-3 pl-1 text-sm font-medium hover:bg-smoke"
          >
            <span className="grid size-7 place-items-center rounded-full bg-haze font-display text-xs font-bold uppercase">
              {user.displayName.slice(0, 1)}
            </span>
            <span className="hidden max-w-32 truncate sm:inline">{user.displayName}</span>
          </button>
          {open && (
            <div role="menu" className="absolute right-0 mt-2 w-56 overflow-hidden rounded-xl border border-smoke bg-velvet py-1 shadow-2xl shadow-black/40">
              <div className="border-b border-smoke px-4 py-3">
                <p className="truncate text-sm font-semibold">{user.displayName}</p>
                <p className="truncate text-xs text-dusk">{user.email}</p>
              </div>
              {user.artist && (
                <Link role="menuitem" to="/studio" onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-dusk hover:bg-smoke hover:text-mist">
                  <LayoutDashboard className="size-4" /> Artist studio
                </Link>
              )}
              {user.role === 'admin' && (
                <Link role="menuitem" to="/admin" onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-dusk hover:bg-smoke hover:text-mist">
                  <ShieldCheck className="size-4" /> Admin
                </Link>
              )}
              <Link role="menuitem" to="/account" onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-dusk hover:bg-smoke hover:text-mist">
                <UserRound className="size-4" /> Account
              </Link>
              <button
                role="menuitem"
                type="button"
                onClick={async () => {
                  setOpen(false);
                  await logout();
                  navigate('/');
                }}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-dusk hover:bg-smoke hover:text-mist"
              >
                <LogOut className="size-4" /> Sign out
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <Link to="/register" className="hidden rounded-full px-4 py-2 text-sm font-semibold text-dusk hover:text-mist sm:inline-block">
            Sign up
          </Link>
          <Link to="/login" className="rounded-full bg-sunset px-5 py-2 text-sm font-semibold text-white hover:brightness-110">
            Sign in
          </Link>
        </div>
      )}
    </header>
  );
}
