import { Play, Pause } from 'lucide-react';
import { usePlayer } from '@/stores/player';
import { Cover } from '@/components/Cover';
import { Equalizer, LikeButton } from '@/components/player/PlayerControls';
import { formatCount, formatDate, formatDuration } from '@/lib/format';
import type { PlayContext, Track } from '@/lib/types';
import { ArtistLinks } from './ArtistLinks';
import { TrackMenu } from './TrackMenu';

interface Props {
  tracks: Track[];
  context: PlayContext;
  /** Show cover art next to titles (off on album-style lists). */
  showCover?: boolean;
  /** Third column: play counts, date added, or nothing. */
  column?: 'plays' | 'added' | 'none';
  onRemove?: (track: Track) => void;
  removeLabel?: string;
}

/**
 * The standard song list. Double-click (or Enter) plays from that song onward,
 * keeping the rest of the list as the queue.
 */
export function TrackList({ tracks, context, showCover = true, column = 'plays', onRemove, removeLabel }: Props) {
  const playList = usePlayer((s) => s.playList);
  const currentId = usePlayer((s) => s.queue[s.index]?.id);
  const isPlaying = usePlayer((s) => s.isPlaying);
  const toggle = usePlayer((s) => s.toggle);

  const playAt = (i: number) => {
    if (tracks[i].id === currentId) toggle();
    else playList(tracks, i, context);
  };

  return (
    <div role="table" aria-label="Songs" className="text-sm">
      <div role="row" className="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-4 border-b border-smoke px-3 pb-2 text-dusk md:grid-cols-[2rem_minmax(0,1fr)_8rem_auto]">
        <span role="columnheader" className="text-right">
          #
        </span>
        <span role="columnheader">Title</span>
        <span role="columnheader" className="hidden text-right md:block">
          {column === 'plays' ? 'Plays' : column === 'added' ? 'Added' : ''}
        </span>
        <span role="columnheader" className="w-[7.5rem] pr-9 text-right">
          Time
        </span>
      </div>

      <div className="mt-2" role="rowgroup">
        {tracks.map((t, i) => {
          const current = t.id === currentId;
          return (
            <div
              key={`${t.id}-${i}`}
              role="row"
              tabIndex={0}
              onDoubleClick={() => playAt(i)}
              onKeyDown={(e) => e.key === 'Enter' && playAt(i)}
              className={`group grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-4 rounded-lg px-3 py-2 transition-colors hover:bg-velvet focus-visible:bg-velvet md:grid-cols-[2rem_minmax(0,1fr)_8rem_auto] ${current ? 'bg-velvet/60' : ''}`}
            >
              <div role="cell" className="relative flex h-5 items-center justify-end text-dusk tabular-nums">
                <span className={`group-hover:invisible ${current ? 'invisible' : ''}`}>{i + 1}</span>
                {current && isPlaying && <Equalizer playing className="absolute right-0 group-hover:invisible" />}
                <button
                  type="button"
                  onClick={() => playAt(i)}
                  aria-label={current && isPlaying ? `Pause ${t.title}` : `Play ${t.title}`}
                  className={`absolute right-0 text-mist ${current && !isPlaying ? 'visible' : 'invisible group-hover:visible'}`}
                >
                  {current && isPlaying ? <Pause className="size-4 fill-current" /> : <Play className="size-4 fill-current" />}
                </button>
              </div>

              <div role="cell" className="flex min-w-0 items-center gap-3" onClick={() => window.matchMedia('(hover: none)').matches && playAt(i)}>
                {showCover && <Cover src={t.coverUrl} alt="" className="size-10" />}
                <div className="min-w-0">
                  <p className={`truncate font-semibold ${current ? 'text-coral' : ''}`}>{t.title}</p>
                  <p className="truncate text-dusk">
                    <ArtistLinks track={t} />
                  </p>
                </div>
              </div>

              <div role="cell" className="hidden text-right text-dusk tabular-nums md:block">
                {column === 'plays' ? formatCount(t.playCount) : column === 'added' ? formatDate(t.addedAt ?? t.likedAt) : null}
              </div>

              <div role="cell" className="flex items-center justify-end gap-3">
                <LikeButton track={t} className={t.liked ? '' : 'md:invisible md:group-hover:visible md:group-focus-within:visible'} />
                <span className="w-10 text-right text-dusk tabular-nums">{formatDuration(t.durationSec)}</span>
                <TrackMenu track={t} onRemove={onRemove ? () => onRemove(t) : undefined} removeLabel={removeLabel} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
