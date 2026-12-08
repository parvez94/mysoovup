import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { ChevronRight, ListEnd, ListPlus, ListStart, Link2, MoreHorizontal, Plus, Trash2, UserRound } from 'lucide-react';
import { usePlayer } from '@/stores/player';
import { useAuth } from '@/stores/auth';
import { toast } from '@/stores/toast';
import { useAddToPlaylist, useCreatePlaylist, useMyPlaylists } from '@/lib/library';
import type { Track } from '@/lib/types';

interface Props {
  track: Track;
  /** Extra action, e.g. "Remove from this playlist". */
  onRemove?: () => void;
  removeLabel?: string;
}

/** "…" menu on a song: queue, playlists, artist, share. */
export function TrackMenu({ track, onRemove, removeLabel = 'Remove from this playlist' }: Props) {
  const [open, setOpen] = useState(false);
  const [sub, setSub] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const user = useAuth((s) => s.user);
  const playNext = usePlayer((s) => s.playNext);
  const addToQueue = usePlayer((s) => s.addToQueue);
  const playlists = useMyPlaylists();
  const add = useAddToPlaylist();
  const create = useCreatePlaylist();

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  const item = 'flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm text-mist hover:bg-smoke';
  const run = (fn: () => void) => () => {
    fn();
    setOpen(false);
    setSub(false);
  };

  return (
    <div ref={ref} className="relative" onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`More options for ${track.title}`}
        className="rounded-full p-1.5 text-dusk hover:text-mist"
      >
        <MoreHorizontal className="size-5" />
      </button>

      {open && (
        <div role="menu" className="absolute right-0 z-40 mt-1 w-60 rounded-xl border border-smoke bg-velvet p-1.5 shadow-2xl shadow-black/50">
          <button
            role="menuitem"
            type="button"
            className={item}
            onClick={run(() => {
              playNext(track);
              toast('Playing next');
            })}
          >
            <ListStart className="size-4 text-dusk" /> Play next
          </button>
          <button
            role="menuitem"
            type="button"
            className={item}
            onClick={run(() => {
              addToQueue(track);
              toast('Added to queue');
            })}
          >
            <ListEnd className="size-4 text-dusk" /> Add to queue
          </button>

          <div className="relative" onMouseEnter={() => setSub(true)} onMouseLeave={() => setSub(false)}>
            <button role="menuitem" type="button" className={item} aria-haspopup="menu" aria-expanded={sub} onClick={() => (user ? setSub((v) => !v) : navigate('/login'))}>
              <ListPlus className="size-4 text-dusk" /> Add to playlist <ChevronRight className="ml-auto size-4 text-dusk" />
            </button>
            {sub && user && (
              <div role="menu" className="absolute top-0 right-full z-50 mr-1 max-h-72 w-56 overflow-y-auto rounded-xl border border-smoke bg-velvet p-1.5 shadow-2xl shadow-black/50 max-sm:right-0 max-sm:top-full">
                <button role="menuitem" type="button" className={item} onClick={run(() => create.create({ title: undefined, trackId: track.id }))}>
                  <Plus className="size-4 text-dusk" /> New playlist
                </button>
                {playlists.data?.length ? <div className="my-1 border-t border-smoke" /> : null}
                {playlists.data?.map((p) => (
                  <button key={p.id} role="menuitem" type="button" className={item} onClick={run(() => add.mutate({ playlist: p, trackId: track.id }))}>
                    <span className="truncate">{p.title}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="my-1 border-t border-smoke" />
          {track.artist.slug && (
            <button role="menuitem" type="button" className={item} onClick={run(() => navigate(`/artist/${track.artist.slug}`))}>
              <UserRound className="size-4 text-dusk" /> Go to artist
            </button>
          )}
          <button
            role="menuitem"
            type="button"
            className={item}
            onClick={run(() => {
              const url = `${window.location.origin}/track/${track.id}`;
              void navigator.clipboard?.writeText(url).then(() => toast('Link copied'));
            })}
          >
            <Link2 className="size-4 text-dusk" /> Copy song link
          </button>
          {onRemove && (
            <button role="menuitem" type="button" className={item} onClick={run(onRemove)}>
              <Trash2 className="size-4 text-dusk" /> {removeLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
