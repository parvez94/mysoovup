import { NavLink } from 'react-router';
import { House, Search, Library, Heart, Plus, LayoutDashboard, ShieldCheck } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { useAuth } from '@/stores/auth';
import { useCreatePlaylist, useMyPlaylists } from '@/lib/library';
import { PlaylistArt } from '@/components/music/PlaylistArt';

const linkBase = 'flex items-center gap-3 rounded-lg px-3 py-2 text-[15px] font-medium transition-colors';
const linkClass = ({ isActive }: { isActive: boolean }) =>
  `${linkBase} ${isActive ? 'bg-smoke text-mist' : 'text-dusk hover:text-mist'}`;

export function Sidebar() {
  const user = useAuth((s) => s.user);
  const playlists = useMyPlaylists();
  const createPlaylist = useCreatePlaylist();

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
          onClick={() => createPlaylist.create()}
          className="rounded-full p-1 text-dusk transition-colors hover:bg-smoke hover:text-mist"
          aria-label="Create playlist"
          title="Create playlist"
        >
          <Plus className="size-4" />
        </button>
      </div>

      <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
        {user ? (
          <>
            <NavLink to="/library/liked" className={linkClass}>
              <span className="grid size-10 shrink-0 place-items-center rounded-[var(--radius-cover)] bg-sunset">
                <Heart className="size-4 fill-white text-white" aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block truncate">Liked songs</span>
              </span>
            </NavLink>
            {playlists.data?.map((p) => (
              <NavLink key={p.id} to={`/playlist/${p.id}`} className={linkClass}>
                <PlaylistArt playlist={p} className="size-10" />
                <span className="min-w-0">
                  <span className="block truncate">{p.title}</span>
                  <span className="block truncate text-xs font-normal text-dusk">
                    {p.trackCount} {p.trackCount === 1 ? 'song' : 'songs'}
                  </span>
                </span>
              </NavLink>
            ))}
          </>
        ) : (
          <p className="px-3 py-2 text-sm text-dusk">Sign in to make playlists and save the songs you like.</p>
        )}
      </div>
    </aside>
  );
}
