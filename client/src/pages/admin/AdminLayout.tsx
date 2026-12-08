import { NavLink, Outlet } from 'react-router';
import { useAdminStats } from '@/lib/admin';

const tab = ({ isActive }: { isActive: boolean }) =>
  `relative shrink-0 py-3 text-sm font-semibold transition-colors ${isActive ? 'text-mist after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-full after:bg-sunset' : 'text-dusk hover:text-mist'}`;

export function AdminLayout() {
  const { data } = useAdminStats();
  const pendingArtists = data?.artists.pending ?? 0;
  const inReview = data?.tracks.pending_review ?? 0;

  const badge = (n: number) => (n ? <span className="ml-1.5 rounded-full bg-coral px-1.5 py-px text-[11px] font-bold text-white">{n}</span> : null);

  return (
    <div className="pt-2">
      <p className="text-sm font-medium text-dusk">mysoovup</p>
      <h1 className="mt-1 text-4xl font-extrabold md:text-5xl">Admin</h1>

      <nav aria-label="Admin" className="mt-6 flex gap-6 overflow-x-auto border-b border-smoke">
        <NavLink to="/admin" end className={tab}>
          Overview
        </NavLink>
        <NavLink to="/admin/artists" className={tab}>
          Artists{badge(pendingArtists)}
        </NavLink>
        <NavLink to="/admin/tracks" className={tab}>
          Tracks{badge(inReview)}
        </NavLink>
        <NavLink to="/admin/users" className={tab}>
          Users
        </NavLink>
        <NavLink to="/admin/home" className={tab}>
          Home page
        </NavLink>
        <NavLink to="/admin/genres" className={tab}>
          Genres
        </NavLink>
        <NavLink to="/admin/playlists" className={tab}>
          Playlists
        </NavLink>
      </nav>

      <div className="mt-8">
        <Outlet />
      </div>
    </div>
  );
}
