import { useParams } from 'react-router';
import { useTrack } from '@/lib/catalog';
import { formatCount, formatDate, formatDuration } from '@/lib/format';
import { Cover } from '@/components/Cover';
import { ArtistLinks } from '@/components/music/ArtistLinks';
import { PlayListButton } from '@/components/music/Cards';
import { LikeButton } from '@/components/player/PlayerControls';
import { TrackMenu } from '@/components/music/TrackMenu';
import { PlaceholderPage } from './Placeholder';

/** Shareable page for one song: artwork, details and lyrics. */
export function TrackPage() {
  const { id = '' } = useParams();
  const { data: track, isLoading, isError } = useTrack(id);

  if (isError) return <PlaceholderPage title="Song not found" description="This song doesn't exist or is no longer available." />;
  if (isLoading || !track) return <div className="mt-2 h-72 animate-pulse rounded-2xl bg-velvet" />;

  const context = { source: 'other' as const, label: track.title, href: `/track/${track.id}` };

  return (
    <div>
      <header className="relative overflow-hidden rounded-2xl bg-velvet p-6 md:p-8">
        {track.coverUrl && <img src={track.coverUrl} alt="" className="absolute inset-0 size-full scale-125 object-cover opacity-40 blur-3xl" aria-hidden />}
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-end">
          <Cover src={track.coverUrl} alt={`${track.title} cover`} className="size-44 shadow-2xl shadow-black/50 md:size-56" />
          <div className="min-w-0">
            <p className="text-sm font-semibold">Song</p>
            <h1 className="mt-1 text-4xl leading-tight font-extrabold break-words md:text-6xl">{track.title}</h1>
            <p className="mt-3 text-sm font-medium text-mist/90">
              <ArtistLinks track={track} className="font-semibold text-mist hover:underline" />
              {track.releaseDate || track.publishedAt ? ` · ${formatDate(track.releaseDate ?? track.publishedAt)}` : ''} · {formatDuration(track.durationSec)} ·{' '}
              {formatCount(track.playCount)} plays
            </p>
          </div>
        </div>
      </header>

      <div className="mt-6 flex items-center gap-5">
        <PlayListButton tracks={[track]} context={context} />
        <LikeButton track={track} className="[&_svg]:size-7" />
        <TrackMenu track={track} />
      </div>

      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
        {track.lyrics ? (
          <section aria-labelledby="lyrics">
            <h2 id="lyrics" className="mb-4 text-2xl font-bold">
              Lyrics
            </h2>
            <p className="font-display text-xl leading-relaxed font-bold whitespace-pre-line text-mist/90 md:text-2xl">{track.lyrics}</p>
          </section>
        ) : (
          <div />
        )}
        {!!track.credits.length && (
          <section aria-labelledby="credits" className="rounded-2xl bg-velvet p-6">
            <h2 id="credits" className="mb-4 text-xl font-bold">
              Credits
            </h2>
            <dl className="space-y-3">
              {track.credits.map((c, i) => (
                <div key={i}>
                  <dt className="text-sm text-dusk">{c.role}</dt>
                  <dd className="font-semibold">{c.name}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </div>
    </div>
  );
}
