import { NavLink } from 'react-router';
import { House, Search, Library, Heart, Plus, LayoutDashboard, ShieldCheck } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { useAuth } from '@/stores/auth';

const linkBase = 'flex items-center gap-3 rounded-lg px-3 py-2 text-[15px] font-medium transition-colors';
const linkClass = ({ isActive }: { isActive: boolean }) =>
  `${linkBase} ${isActive ? 'bg-smoke text-mist' : 'text-dusk hover:text-mist'}`;

export function Sidebar() {
  const user = useAuth((s) => s.user);

  return (
    <aside className="hidden w-64 shrink-0 flex-col gap-2 border-r border-smoke bg-velvet px-3 pt-5 pb-3 md:flex">
      <Logo className="mb-6 px-3" />

      <nav aria-label="Main" className="flex flex-col gap-0.5">
        <NavLink to="/" end className={linkClass}>
          <House className="size-5" aria-hidden /> Home
        </NavLink>
        <NavLink to="/search" className={linkClass}>
          <Search className="size-5" aria-hidden /> Search
        </NavLink>
        <NavLink to="/library" className={linkClass}>
          <Library className="size-5" aria-hidden /> Your library
        </NavLink>
      </nav>

      {(user?.role === 'artist' || user?.role === 'admin') && (
        <nav aria-label="Workspace" className="mt-4 flex flex-col gap-0.5 border-t border-smoke pt-4">
          {user.artist && (
            <NavLink to="/studio" className={linkClass}>
              <LayoutDashboard className="size-5" aria-hidden /> Artist studio
            </NavLink>
          )}
          {user.role === 'admin' && (
            <NavLink to="/admin" className={linkClass}>
              <ShieldCheck className="size-5" aria-hidden /> Admin
            </NavLink>
          )}
        </nav>
      )}

      <div className="mt-4 flex items-center justify-between border-t border-smoke px-3 pt-4">
        <h2 className="font-sans text-sm font-semibold text-dusk">Playlists</h2>
        <button
          type="button"
          className="rounded-full p-1 text-dusk transition-colors hover:bg-smoke hover:text-mist"
          aria-label="Create playlist"
          disabled={!user}
        >
          <Plus className="size-4" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {user ? (
          <NavLink to="/library/liked" className={linkClass}>
            <span className="grid size-9 place-items-center rounded-[var(--radius-cover)] bg-gradient-to-br from-[#6d4fc2] to-[#2e2639]">
              <Heart className="size-4 fill-mist text-mist" aria-hidden />
            </span>
            Liked songs
          </NavLink>
        ) : (
          <p className="px-3 py-2 text-sm text-dusk">Sign in to make playlists and save the songs you like.</p>
        )}
      </div>
    </aside>
  );
}
