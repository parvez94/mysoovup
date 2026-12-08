import { Link } from 'react-router';
import { useAuth } from '@/stores/auth';
import { usePlayer } from '@/stores/player';
import { useHome, useRecent } from '@/lib/catalog';
import { useGenres } from '@/lib/studio';
import { Cover } from '@/components/Cover';
import { Equalizer } from '@/components/player/PlayerControls';
import { ArtistCard, PlaylistCardView, Shelf, TrackCard } from '@/components/music/Cards';
import type { Track } from '@/lib/types';

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Late night listening';
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

/** Compact tiles of recently played songs under the greeting. */
function RecentTiles({ tracks }: { tracks: Track[] }) {
  const playList = usePlayer((s) => s.playList);
  const currentId = usePlayer((s) => s.queue[s.index]?.id);
  const isPlaying = usePlayer((s) => s.isPlaying);
  const items = tracks.slice(0, 8);
  return (
    <div className="relative mt-6 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((t, i) => (
        <button
          key={t.id}
          type="button"
          onClick={() => playList(items, i, { source: 'home', label: 'Recently played', href: '/' })}
          className="group flex items-center gap-3 overflow-hidden rounded-lg bg-white/[0.06] pr-3 text-left backdrop-blur transition-colors hover:bg-white/[0.12]"
        >
          <Cover src={t.coverUrl} alt="" className="size-14 rounded-none" />
          <span className="min-w-0 flex-1 truncate text-sm font-semibold">{t.title}</span>
          {t.id === currentId && <Equalizer playing={isPlaying} />}
        </button>
      ))}
    </div>
  );
}

export function HomePage() {
  const user = useAuth((s) => s.user);
  const home = useHome();
  const recent = useRecent();
  const genres = useGenres();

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

      {!!recent.data?.length && <RecentTiles tracks={recent.data} />}

      {home.isLoading && (
        <div className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-6" aria-busy="true" aria-label="Loading">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="aspect-square animate-pulse rounded-xl bg-velvet" />
          ))}
        </div>
      )}

      {home.data?.map((s) =>
        s.kind === 'tracks' ? (
          <Shelf key={s.id} title={s.title} subtitle={s.subtitle}>
            {s.items.map((t, i) => (
              <TrackCard key={t.id} track={t} list={s.items} index={i} context={{ source: 'home', label: s.title, href: '/' }} />
            ))}
          </Shelf>
        ) : s.kind === 'artists' ? (
          <Shelf key={s.id} title={s.title} subtitle={s.subtitle}>
            {s.items.map((a) => (
              <ArtistCard key={a.id} artist={a} />
            ))}
          </Shelf>
        ) : (
          <Shelf key={s.id} title={s.title} subtitle={s.subtitle}>
            {s.items.map((p) => (
              <PlaylistCardView key={p.id} playlist={p} />
            ))}
          </Shelf>
        ),
      )}

      {home.data && home.data.length === 0 && (
        <section className="relative mt-12 rounded-xl border border-dashed border-haze px-6 py-10 text-center">
          <p className="font-medium">No music yet</p>
          <p className="mt-1 text-sm text-dusk">
            Songs appear here as soon as artists publish them.{' '}
            {user?.artist ? (
              <Link to="/studio/upload" className="text-mist underline underline-offset-4">
                Upload a track
              </Link>
            ) : !user ? (
              <Link to="/register?type=artist" className="text-mist underline underline-offset-4">
                Are you an artist? Join mysoovup
              </Link>
            ) : null}
          </p>
        </section>
      )}

      <section className="mt-12" aria-labelledby="browse">
        <h2 id="browse" className="text-2xl font-bold">
          Browse by genre
        </h2>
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
      </section>
    </div>
  );
}
