import { ListMusic } from 'lucide-react';
import type { PlaylistCard } from '@/lib/types';

/** Playlist cover: its own image, a 2×2 mosaic of its songs' covers, or a branded placeholder. */
export function PlaylistArt({ playlist, className = 'size-12' }: { playlist: Pick<PlaylistCard, 'coverUrl' | 'mosaic' | 'title'>; className?: string }) {
  const base = `${className} shrink-0 overflow-hidden rounded-[var(--radius-cover)]`;
  if (playlist.coverUrl) return <img src={playlist.coverUrl} alt="" className={`${base} object-cover`} loading="lazy" />;
  if (playlist.mosaic.length >= 4)
    return (
      <div className={`${base} grid grid-cols-2`} aria-hidden>
        {playlist.mosaic.slice(0, 4).map((src) => (
          <img key={src} src={src} alt="" className="size-full object-cover" loading="lazy" />
        ))}
      </div>
    );
  if (playlist.mosaic.length) return <img src={playlist.mosaic[0]} alt="" className={`${base} object-cover`} loading="lazy" />;
  return (
    <div className={`${base} grid place-items-center bg-smoke text-dusk`} aria-hidden>
      <ListMusic className="size-2/5 max-h-10 max-w-10" />
    </div>
  );
}
