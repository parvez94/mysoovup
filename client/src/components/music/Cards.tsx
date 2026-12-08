import { Link } from 'react-router';
import { BadgeCheck, Pause, Play } from 'lucide-react';
import type { ReactNode } from 'react';
import { usePlayer } from '@/stores/player';
import { Cover } from '@/components/Cover';
import type { Artist, PlayContext, PlaylistCard, Track } from '@/lib/types';
import { PlaylistArt } from './PlaylistArt';
import { formatCount } from '@/lib/format';

/** Horizontal row of cards with a heading. Scrolls sideways on small screens. */
export function Shelf({ title, subtitle, href, children }: { title: string; subtitle?: string; href?: string; children: ReactNode }) {
  return (
    <section className="mt-10" aria-label={title}>
      <div className="mb-3 flex items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">{title}</h2>
          {subtitle && <p className="text-sm text-dusk">{subtitle}</p>}
        </div>
        {href && (
          <Link to={href} className="shrink-0 text-sm font-semibold text-dusk hover:text-mist">
            Show all
          </Link>
        )}
      </div>
      <div className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-2 md:-mx-2 md:grid md:grid-cols-[repeat(auto-fill,minmax(168px,1fr))] md:overflow-visible md:px-0 [&>*]:w-40 [&>*]:shrink-0 [&>*]:snap-start md:[&>*]:w-auto">
        {children}
      </div>
    </section>
  );
}

function HoverPlay({ active, playing, onClick, label }: { active: boolean; playing: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onClick();
      }}
      aria-label={label}
      className={`glow absolute right-2 bottom-2 grid size-12 place-items-center rounded-full bg-sunset text-white transition-all duration-200 hover:scale-105 ${
        active ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100'
      }`}
    >
      {active && playing ? <Pause className="size-5 fill-current" /> : <Play className="ml-0.5 size-5 fill-current" />}
    </button>
  );
}

/** Song card for shelves. Plays the whole shelf, starting at this song. */
export function TrackCard({ track, list, index, context }: { track: Track; list: Track[]; index: number; context: PlayContext }) {
  const currentId = usePlayer((s) => s.queue[s.index]?.id);
  const isPlaying = usePlayer((s) => s.isPlaying);
  const playList = usePlayer((s) => s.playList);
  const toggle = usePlayer((s) => s.toggle);
  const active = currentId === track.id;

  return (
    <div className="group rounded-xl p-2 transition-colors hover:bg-velvet">
      <div className="relative">
        <Cover src={track.coverUrl} alt="" className="aspect-square w-full shadow-lg shadow-black/30" />
        <HoverPlay active={active} playing={isPlaying} onClick={() => (active ? toggle() : playList(list, index, context))} label={active && isPlaying ? `Pause ${track.title}` : `Play ${track.title}`} />
      </div>
      <p className={`mt-3 truncate font-semibold ${active ? 'text-coral' : ''}`}>{track.title}</p>
      <p className="truncate text-sm text-dusk">
        {track.artist.slug ? (
          <Link to={`/artist/${track.artist.slug}`} className="hover:text-mist hover:underline">
            {track.artist.name}
          </Link>
        ) : (
          track.artist.name
        )}
      </p>
    </div>
  );
}

export function ArtistCard({ artist }: { artist: Artist }) {
  return (
    <Link to={`/artist/${artist.slug}`} className="group block rounded-xl p-2 transition-colors hover:bg-velvet">
      <div className="aspect-square w-full overflow-hidden rounded-full bg-smoke shadow-lg shadow-black/30">
        {artist.avatarUrl ? (
          <img src={artist.avatarUrl} alt="" className="size-full object-cover" loading="lazy" />
        ) : (
          <div className="grid size-full place-items-center bg-sunset font-display text-5xl font-extrabold text-white">{artist.name.slice(0, 1)}</div>
        )}
      </div>
      <p className="mt-3 flex items-center gap-1 truncate font-semibold">
        <span className="truncate">{artist.name}</span>
        {artist.verified && <BadgeCheck className="size-4 shrink-0 text-gold" aria-label="Verified artist" />}
      </p>
      <p className="truncate text-sm text-dusk">{artist.followerCount ? `${formatCount(artist.followerCount)} followers` : 'Artist'}</p>
    </Link>
  );
}

export function PlaylistCardView({ playlist }: { playlist: PlaylistCard }) {
  return (
    <Link to={`/playlist/${playlist.id}`} className="group block rounded-xl p-2 transition-colors hover:bg-velvet">
      <PlaylistArt playlist={playlist} className="aspect-square w-full shadow-lg shadow-black/30" />
      <p className="mt-3 truncate font-semibold">{playlist.title}</p>
      <p className="line-clamp-2 text-sm text-dusk">{playlist.description || `By ${playlist.owner.name}`}</p>
    </Link>
  );
}

/** Big play button for page headers: plays the list, or pauses if this list is already playing. */
export function PlayListButton({ tracks, context }: { tracks: Track[]; context: PlayContext }) {
  const playList = usePlayer((s) => s.playList);
  const toggle = usePlayer((s) => s.toggle);
  const isPlaying = usePlayer((s) => s.isPlaying);
  const ctx = usePlayer((s) => s.context);
  const fromHere = !!ctx?.href && ctx.href === context.href;
  const playable = tracks.some((t) => t.streamUrl);

  return (
    <button
      type="button"
      disabled={!playable}
      onClick={() => (fromHere ? toggle() : playList(tracks, 0, context))}
      aria-label={fromHere && isPlaying ? 'Pause' : 'Play'}
      className="glow grid size-14 place-items-center rounded-full bg-sunset text-white transition-transform hover:scale-105 active:scale-95 disabled:opacity-40 disabled:shadow-none"
    >
      {fromHere && isPlaying ? <Pause className="size-6 fill-current" /> : <Play className="ml-0.5 size-6 fill-current" />}
    </button>
  );
}
