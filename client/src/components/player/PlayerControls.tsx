import { Heart, Loader2, Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward } from 'lucide-react';
import { usePlayer } from '@/stores/player';
import { useLike } from '@/lib/library';
import type { Track } from '@/lib/types';
import { Slider } from '@/components/ui/Slider';
import { formatDuration } from '@/lib/format';

export function PlayPauseButton({ size = 'md' }: { size?: 'md' | 'lg' }) {
  const isPlaying = usePlayer((s) => s.isPlaying);
  const buffering = usePlayer((s) => s.isBuffering);
  const toggle = usePlayer((s) => s.toggle);
  const hasQueue = usePlayer((s) => s.queue.length > 0);
  const dims = size === 'lg' ? 'size-16' : 'size-10';
  const icon = size === 'lg' ? 'size-7' : 'size-5';
  return (
    <button
      type="button"
      onClick={toggle}
      disabled={!hasQueue}
      className={`glow grid ${dims} shrink-0 place-items-center rounded-full bg-sunset text-white transition-transform hover:scale-105 active:scale-95 disabled:opacity-40 disabled:shadow-none disabled:hover:scale-100`}
      aria-label={isPlaying ? 'Pause' : 'Play'}
    >
      {isPlaying && buffering ? (
        <Loader2 className={`${icon} animate-spin`} />
      ) : isPlaying ? (
        <Pause className={`${icon} fill-current`} />
      ) : (
        <Play className={`${icon} ml-0.5 fill-current`} />
      )}
    </button>
  );
}

export function TransportControls({ size = 'md' }: { size?: 'md' | 'lg' }) {
  const s = usePlayer();
  const hasQueue = s.queue.length > 0;
  const icon = size === 'lg' ? 'size-6' : 'size-5';
  const small = size === 'lg' ? 'size-5' : 'size-4';
  const active = 'text-coral';
  const RepeatIcon = s.repeat === 'one' ? Repeat1 : Repeat;

  return (
    <div className={`flex items-center ${size === 'lg' ? 'gap-8' : 'gap-5'}`}>
      <button
        type="button"
        onClick={s.toggleShuffle}
        disabled={!hasQueue}
        aria-pressed={s.shuffle}
        aria-label="Shuffle"
        className={`relative transition-colors disabled:opacity-40 ${s.shuffle ? active : 'text-dusk hover:text-mist'}`}
      >
        <Shuffle className={small} />
        {s.shuffle && <span className="absolute -bottom-1.5 left-1/2 size-1 -translate-x-1/2 rounded-full bg-coral" />}
      </button>
      <button type="button" onClick={s.prev} disabled={!hasQueue} aria-label="Previous" className="text-dusk transition-colors hover:text-mist disabled:opacity-40">
        <SkipBack className={`${icon} fill-current`} />
      </button>
      <PlayPauseButton size={size} />
      <button type="button" onClick={() => s.next()} disabled={!hasQueue} aria-label="Next" className="text-dusk transition-colors hover:text-mist disabled:opacity-40">
        <SkipForward className={`${icon} fill-current`} />
      </button>
      <button
        type="button"
        onClick={s.cycleRepeat}
        disabled={!hasQueue}
        aria-label={s.repeat === 'off' ? 'Repeat' : s.repeat === 'all' ? 'Repeat all (on)' : 'Repeat one (on)'}
        className={`relative transition-colors disabled:opacity-40 ${s.repeat !== 'off' ? active : 'text-dusk hover:text-mist'}`}
      >
        <RepeatIcon className={small} />
        {s.repeat !== 'off' && <span className="absolute -bottom-1.5 left-1/2 size-1 -translate-x-1/2 rounded-full bg-coral" />}
      </button>
    </div>
  );
}

export function SeekBar({ className = '' }: { className?: string }) {
  const currentTime = usePlayer((s) => s.currentTime);
  const duration = usePlayer((s) => s.duration || s.current()?.durationSec || 0);
  const seek = usePlayer((s) => s.seek);
  return (
    <div className={`flex w-full items-center gap-2 text-[11px] text-dusk tabular-nums ${className}`}>
      <span className="w-10 text-right">{formatDuration(currentTime)}</span>
      <Slider value={currentTime} max={duration} onChange={() => undefined} onCommit={seek} label="Seek" valueText={formatDuration} step={5} className="flex-1" />
      <span className="w-10">{formatDuration(duration)}</span>
    </div>
  );
}

export function LikeButton({ track, className = '' }: { track: Track; className?: string }) {
  const { liked, toggle } = useLike(track);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        void toggle();
      }}
      aria-pressed={liked}
      aria-label={liked ? 'Remove from Liked songs' : 'Save to Liked songs'}
      className={`transition-[color,transform] active:scale-90 ${liked ? 'text-pink' : 'text-dusk hover:text-mist'} ${className}`}
    >
      <Heart className={`size-[18px] ${liked ? 'fill-current' : ''}`} />
    </button>
  );
}

/** Animated bars shown next to the song that is playing. */
export function Equalizer({ playing, className = '' }: { playing: boolean; className?: string }) {
  return (
    <span className={`inline-flex h-3.5 items-end gap-[2px] ${className}`} aria-hidden>
      {[0, 1, 2, 3].map((i) => (
        <span
          key={i}
          className="w-[3px] rounded-full bg-coral"
          style={{
            height: playing ? undefined : '35%',
            animation: playing ? `eq 0.9s ${i * 0.15}s ease-in-out infinite alternate` : undefined,
          }}
        />
      ))}
      <style>{`@keyframes eq { 0% { height: 25% } 50% { height: 100% } 100% { height: 45% } }`}</style>
    </span>
  );
}
