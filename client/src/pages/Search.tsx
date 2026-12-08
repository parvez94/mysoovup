import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { BadgeCheck, Loader2, Search as SearchIcon, X } from 'lucide-react';
import { useSearch } from '@/lib/catalog';
import { useGenres } from '@/lib/studio';
import { usePlayer } from '@/stores/player';
import { Cover } from '@/components/Cover';
import { ArtistCard, PlaylistCardView, Shelf } from '@/components/music/Cards';
import { TrackList } from '@/components/music/TrackList';
import { ArtistLinks } from '@/components/music/ArtistLinks';
import { PlayPauseButton } from '@/components/player/PlayerControls';

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const [text, setText] = useState(params.get('q') ?? '');
  const q = useDebounced(text.trim(), 250);
  const inputRef = useRef<HTMLInputElement>(null);
  const { data, isFetching, isError } = useSearch(q);
  const genres = useGenres();
  const playList = usePlayer((s) => s.playList);
  const currentId = usePlayer((s) => s.queue[s.index]?.id);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);
  // Keep the URL in sync so searches can be shared and survive reloads.
  useEffect(() => {
    setParams(q ? { q } : {}, { replace: true });
  }, [q, setParams]);

  const context = { source: 'search' as const, label: `"${q}"`, href: `/search?q=${encodeURIComponent(q)}` };
  const nothing = data && !data.top && !data.tracks.length && !data.artists.length && !data.playlists.length;

  return (
    <div className="pt-2">
      <div className="relative max-w-2xl">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-dusk" aria-hidden />
        <input
          ref={inputRef}
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Songs, artists or playlists"
          aria-label="Search"
          className="h-14 w-full rounded-full border border-smoke bg-velvet pr-12 pl-12 text-lg text-mist placeholder:text-dusk/70 focus:border-coral focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {text && (
          <button type="button" onClick={() => setText('')} className="absolute top-1/2 right-4 -translate-y-1/2 rounded-full p-1 text-dusk hover:text-mist" aria-label="Clear search">
            {isFetching ? <Loader2 className="size-5 animate-spin" /> : <X className="size-5" />}
          </button>
        )}
      </div>

      {!q ? (
        <section className="mt-10" aria-labelledby="browse-all">
          <h2 id="browse-all" className="text-2xl font-bold">
            Browse all
          </h2>
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {genres.data?.map((g) => (
              <li key={g.id}>
                <Link
                  to={`/genre/${g.slug}`}
                  className="block aspect-[4/3] rounded-lg p-3 font-display text-lg font-bold transition-[filter] hover:brightness-110"
                  style={{ background: `linear-gradient(150deg, ${g.color}, color-mix(in oklab, ${g.color} 35%, var(--color-night)))` }}
                >
                  {g.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : isError ? (
        <p className="mt-10 text-dusk">Search isn't working right now. Try again in a moment.</p>
      ) : nothing ? (
        <div className="mt-16 text-center">
          <p className="font-display text-2xl font-bold">No results for "{q}"</p>
          <p className="mt-2 text-dusk">Check the spelling, or try fewer or different words.</p>
        </div>
      ) : data ? (
        <>
          <div className="mt-10 grid gap-8 xl:grid-cols-[minmax(0,420px)_1fr]">
            {data.top && (
              <section aria-labelledby="top-result">
                <h2 id="top-result" className="mb-3 text-2xl font-bold">
                  Top result
                </h2>
                {data.top.type === 'artist' ? (
                  <Link to={`/artist/${data.top.item.slug}`} className="group block rounded-xl bg-velvet p-5 transition-colors hover:bg-smoke">
                    <div className="size-24 overflow-hidden rounded-full bg-sunset">
                      {data.top.item.avatarUrl ? (
                        <img src={data.top.item.avatarUrl} alt="" className="size-full object-cover" />
                      ) : (
                        <span className="grid size-full place-items-center font-display text-4xl font-extrabold text-white">{data.top.item.name.slice(0, 1)}</span>
                      )}
                    </div>
                    <p className="mt-5 flex items-center gap-2 font-display text-3xl font-extrabold">
                      {data.top.item.name}
                      {data.top.item.verified && <BadgeCheck className="size-6 text-gold" aria-label="Verified" />}
                    </p>
                    <p className="mt-1 text-sm text-dusk">Artist</p>
                  </Link>
                ) : (
                  <div className="group relative rounded-xl bg-velvet p-5">
                    <Cover src={data.top.item.coverUrl} alt="" className="size-24 shadow-lg shadow-black/40" />
                    <p className="mt-5 truncate font-display text-3xl font-extrabold">{data.top.item.title}</p>
                    <p className="mt-1 truncate text-sm text-dusk">
                      Song · <ArtistLinks track={data.top.item} />
                    </p>
                    <div className="absolute right-5 bottom-5">
                      {currentId === data.top.item.id ? (
                        <PlayPauseButton />
                      ) : (
                        <button
                          type="button"
                          onClick={() => playList(data.tracks, 0, context)}
                          className="glow grid size-12 place-items-center rounded-full bg-sunset text-white transition-transform hover:scale-105"
                          aria-label={`Play ${data.top.item.title}`}
                        >
                          <svg viewBox="0 0 24 24" className="ml-0.5 size-5 fill-current" aria-hidden>
                            <path d="M8 5v14l11-7z" />
                          </svg>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </section>
            )}

            {!!data.tracks.length && (
              <section aria-labelledby="songs" className="min-w-0">
                <h2 id="songs" className="mb-3 text-2xl font-bold">
                  Songs
                </h2>
                <TrackList tracks={data.tracks.slice(0, 5)} context={context} column="none" />
              </section>
            )}
          </div>

          {!!data.artists.length && (
            <Shelf title="Artists">
              {data.artists.map((a) => (
                <ArtistCard key={a.id} artist={a} />
              ))}
            </Shelf>
          )}
          {!!data.playlists.length && (
            <Shelf title="Playlists">
              {data.playlists.map((p) => (
                <PlaylistCardView key={p.id} playlist={p} />
              ))}
            </Shelf>
          )}
          {data.tracks.length > 5 && (
            <section className="mt-10" aria-labelledby="all-songs">
              <h2 id="all-songs" className="mb-3 text-2xl font-bold">
                All songs
              </h2>
              <TrackList tracks={data.tracks} context={context} />
            </section>
          )}
        </>
      ) : null}
    </div>
  );
}
