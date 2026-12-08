import { useParams } from 'react-router';
import { useGenrePage } from '@/lib/catalog';
import { ArtistCard, PlayListButton, Shelf, TrackCard } from '@/components/music/Cards';
import { TrackList } from '@/components/music/TrackList';
import { PlaceholderPage } from './Placeholder';

export function GenrePage() {
  const { slug = '' } = useParams();
  const { data, isLoading, isError } = useGenrePage(slug);

  if (isError) return <PlaceholderPage title="Genre not found" description="This genre doesn't exist. Browse all genres from Search." />;
  if (isLoading || !data) return <div className="mt-2 h-64 animate-pulse rounded-2xl bg-velvet" />;

  const { genre, popular, latest, artists } = data;
  const context = { source: 'other' as const, label: genre.name, href: `/genre/${genre.slug}` };

  return (
    <div>
      <header
        className="relative flex min-h-[240px] items-end overflow-hidden rounded-2xl px-6 pb-7 md:px-8"
        style={{ background: `linear-gradient(160deg, ${genre.color}, color-mix(in oklab, ${genre.color} 25%, var(--color-night)))` }}
      >
        <h1 className="text-6xl font-extrabold md:text-8xl">{genre.name}</h1>
      </header>

      {popular.length ? (
        <>
          <div className="mt-6">
            <PlayListButton tracks={popular} context={context} />
          </div>
          <section className="mt-8" aria-labelledby="popular">
            <h2 id="popular" className="mb-4 text-2xl font-bold">
              Popular {genre.name}
            </h2>
            <TrackList tracks={popular.slice(0, 10)} context={context} />
          </section>
          <Shelf title="New releases">
            {latest.map((t, i) => (
              <TrackCard key={t.id} track={t} list={latest} index={i} context={{ ...context, label: `New in ${genre.name}` }} />
            ))}
          </Shelf>
          {!!artists.length && (
            <Shelf title={`${genre.name} artists`}>
              {artists.map((a) => (
                <ArtistCard key={a.id} artist={a} />
              ))}
            </Shelf>
          )}
        </>
      ) : (
        <p className="mt-10 text-dusk">No {genre.name} songs yet. Check back soon.</p>
      )}
    </div>
  );
}
