import { ListMusic, Maximize2, Volume1, Volume2, VolumeX } from 'lucide-react';
import { usePlayer } from '@/stores/player';
import { Cover } from '@/components/Cover';
import { Slider } from '@/components/ui/Slider';
import { LikeButton, PlayPauseButton, SeekBar, TransportControls } from '@/components/player/PlayerControls';
import { ArtistLinks } from '@/components/music/ArtistLinks';

/**
 * Persistent player at the bottom of every page.
 * Desktop: three columns. Mobile: compact bar with a progress line; tap to open the full player.
 */
export function PlayerBar({ onExpand }: { onExpand: () => void }) {
  const track = usePlayer((s) => s.queue[s.index]);
  const currentTime = usePlayer((s) => s.currentTime);
  const duration = usePlayer((s) => s.duration || s.queue[s.index]?.durationSec || 0);
  const volume = usePlayer((s) => s.volume);
  const muted = usePlayer((s) => s.muted);
  const setVolume = usePlayer((s) => s.setVolume);
  const toggleMute = usePlayer((s) => s.toggleMute);
  const queueOpen = usePlayer((s) => s.queueOpen);
  const setQueueOpen = usePlayer((s) => s.setQueueOpen);
  const VolumeIcon = muted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;
  const pct = duration ? (currentTime / duration) * 100 : 0;

  return (
    <footer
      aria-label="Player"
      className="relative z-30 grid h-[72px] shrink-0 grid-cols-[1fr_auto] items-center gap-3 border-t border-smoke bg-velvet px-3 md:h-[84px] md:grid-cols-[minmax(0,1fr)_minmax(0,620px)_minmax(0,1fr)] md:gap-4 md:px-5"
    >
      {/* Mobile progress line */}
      <div className="absolute inset-x-0 top-0 h-0.5 bg-smoke md:hidden" aria-hidden>
        <div className="h-full bg-sunset" style={{ width: `${pct}%` }} />
      </div>

      {/* Now playing */}
      <div className="flex min-w-0 items-center gap-3">
        {track ? (
          <>
            <button type="button" onClick={onExpand} className="group relative shrink-0" aria-label="Open full player">
              <Cover src={track.coverUrl} alt="" className="size-12 md:size-14" />
              <span className="absolute inset-0 hidden place-items-center rounded-[var(--radius-cover)] bg-night/60 opacity-0 transition-opacity group-hover:opacity-100 md:grid">
                <Maximize2 className="size-4" />
              </span>
            </button>
            <div className="min-w-0 cursor-pointer md:cursor-auto" onClick={onExpand} role="presentation">
              <p className="truncate text-sm font-semibold">{track.title}</p>
              <p className="truncate text-xs text-dusk">
                <ArtistLinks track={track} />
              </p>
            </div>
            <LikeButton track={track} className="ml-1 hidden shrink-0 sm:block" />
          </>
        ) : (
          <>
            <div className="size-12 shrink-0 rounded-[var(--radius-cover)] bg-smoke md:size-14" aria-hidden />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">Nothing playing</p>
              <p className="truncate text-xs text-dusk">Pick a song to start listening</p>
            </div>
          </>
        )}
      </div>

      {/* Controls */}
      <div className="flex flex-col items-center gap-1">
        <div className="hidden md:block">
          <TransportControls />
        </div>
        <div className="flex items-center gap-3 md:hidden">
          {track && <LikeButton track={track} />}
          <PlayPauseButton />
        </div>
        <SeekBar className="hidden md:flex" />
      </div>

      {/* Queue + volume */}
      <div className="hidden items-center justify-end gap-3 text-dusk md:flex">
        <button
          type="button"
          onClick={() => setQueueOpen(!queueOpen)}
          aria-pressed={queueOpen}
          aria-label="Queue"
          className={`relative transition-colors ${queueOpen ? 'text-coral' : 'hover:text-mist'}`}
        >
          <ListMusic className="size-[18px]" />
          {queueOpen && <span className="absolute -bottom-1.5 left-1/2 size-1 -translate-x-1/2 rounded-full bg-coral" />}
        </button>
        <button type="button" onClick={toggleMute} aria-label={muted ? 'Unmute' : 'Mute'} className="hover:text-mist">
          <VolumeIcon className="size-[18px]" />
        </button>
        <Slider
          value={muted ? 0 : volume}
          max={1}
          step={0.05}
          onChange={(v) => {
            setVolume(v);
            if (muted && v > 0) toggleMute();
          }}
          label="Volume"
          valueText={(v) => `${Math.round(v * 100)}%`}
          className="w-28"
        />
      </div>
    </footer>
  );
}
