import { NavLink, Outlet, Link } from 'react-router';
import { Upload } from 'lucide-react';
import { useStudioOverview } from '@/lib/studio';
import { useAuth } from '@/stores/auth';
import { Alert } from '@/components/ui/Controls';

const tab = ({ isActive }: { isActive: boolean }) =>
  `relative py-3 text-sm font-semibold transition-colors ${isActive ? 'text-mist after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-full after:bg-sunset' : 'text-dusk hover:text-mist'}`;

export function StudioLayout() {
  const sessionArtist = useAuth((s) => s.user?.artist);
  const { data } = useStudioOverview();
  const artist = data?.artist ?? sessionArtist;

  return (
    <div className="pt-2">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-dusk">Artist studio</p>
          <h1 className="mt-1 text-4xl font-extrabold md:text-5xl">{artist?.name ?? 'Your studio'}</h1>
        </div>
        <Link to="/studio/upload" className="glow inline-flex h-11 items-center gap-2 rounded-full bg-sunset px-6 text-sm font-semibold text-white hover:brightness-110">
          <Upload className="size-4" aria-hidden /> Upload track
        </Link>
      </div>

      <nav aria-label="Studio" className="mt-6 flex gap-6 border-b border-smoke">
        <NavLink to="/studio" end className={tab}>
          Overview
        </NavLink>
        <NavLink to="/studio/tracks" className={tab}>
          Tracks
        </NavLink>
        <NavLink to="/studio/profile" className={tab}>
          Profile
        </NavLink>
      </nav>

      {artist?.status === 'pending' && (
        <div className="mt-6">
          <Alert tone="gold">
            Your artist profile is waiting for approval. You can upload and prepare tracks now. When you publish, they go live as soon as your profile is approved.
          </Alert>
        </div>
      )}
      {(artist?.status === 'rejected' || artist?.status === 'suspended') && (
        <div className="mt-6">
          <Alert>Your artist profile can't publish right now. Contact support@mysoovup.com for help.</Alert>
        </div>
      )}

      <div className="mt-8">
        <Outlet />
      </div>
    </div>
  );
}
