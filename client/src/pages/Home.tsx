import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { api } from '@/lib/api';
import { useAuth } from '@/stores/auth';

interface Genre {
  id: string;
  name: string;
  slug: string;
  color: string;
}

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Late night listening';
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export function HomePage() {
  const user = useAuth((s) => s.user);
  const genres = useQuery({
    queryKey: ['genres'],
    queryFn: async () => (await api.get<{ genres: Genre[] }>('/genres')).data.genres,
  });

  return (
    <div className="relative pt-2">
      <div
        className="pointer-events-none absolute -top-40 -left-24 h-[420px] w-[720px] max-w-[120vw] opacity-50 blur-3xl"
        style={{ background: 'radial-gradient(ellipse at 30% 40%, var(--color-coral), var(--color-pink) 35%, transparent 70%)' }}
        aria-hidden
      />
      <h1 className="text-sunset relative pb-1 text-4xl leading-[1.05] font-extrabold md:text-6xl">
        {greeting()}
        {user ? `, ${user.displayName.split(' ')[0]}` : ''}
      </h1>

      <section className="relative mt-12" aria-labelledby="new-releases">
        <h2 id="new-releases" className="text-2xl font-bold">
          New releases
        </h2>
        <div className="mt-4 rounded-xl border border-dashed border-haze px-6 py-10 text-center">
          <p className="font-medium">No releases yet</p>
          <p className="mt-1 text-sm text-dusk">
            New songs show up here as soon as artists publish them.{' '}
            {user?.artist ? (
              <Link to="/studio" className="text-mist underline underline-offset-4">
                Upload your first track
              </Link>
            ) : !user ? (
              <Link to="/register?type=artist" className="text-mist underline underline-offset-4">
                Are you an artist? Join mysoovup
              </Link>
            ) : null}
          </p>
        </div>
      </section>

      <section className="mt-12" aria-labelledby="browse">
        <h2 id="browse" className="text-2xl font-bold">
          Browse by genre
        </h2>
        {genres.isError ? (
          <p className="mt-4 text-sm text-dusk">Genres couldn't load. Check that the API is running, then refresh.</p>
        ) : (
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {(genres.data ?? Array.from({ length: 12 }, () => null)).map((g, i) =>
              g ? (
                <li key={g.id}>
                  <Link
                    to={`/genre/${g.slug}`}
                    className="relative block aspect-[4/3] overflow-hidden rounded-lg p-3 font-display text-lg font-bold transition-[filter] hover:brightness-110"
                    style={{ background: `linear-gradient(150deg, ${g.color}, color-mix(in oklab, ${g.color} 35%, var(--color-night)))` }}
                  >
                    {g.name}
                  </Link>
                </li>
              ) : (
                <li key={i} className="aspect-[4/3] animate-pulse rounded-lg bg-velvet" />
              ),
            )}
          </ul>
        )}
      </section>
    </div>
  );
}
