import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { formatDuration } from '@/lib/format';

/**
 * Plays a track inside the studio and draws its waveform.
 * Click or drag anywhere on the waveform to seek.
 */
export function WaveformPlayer({ src, peaks, durationSec }: { src: string; peaks: number[]; durationSec: number }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const bars = peaks.length ? peaks : Array(200).fill(0.15);
  const progress = durationSec ? time / durationSec : 0;

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    const onTime = () => setTime(a.currentTime);
    const onEnd = () => setPlaying(false);
    a.addEventListener('timeupdate', onTime);
    a.addEventListener('ended', onEnd);
    return () => {
      a.removeEventListener('timeupdate', onTime);
      a.removeEventListener('ended', onEnd);
    };
  }, []);

  const toggle = () => {
    const a = audioRef.current!;
    if (a.paused) void a.play().then(() => setPlaying(true));
    else {
      a.pause();
      setPlaying(false);
    }
  };

  const seekTo = (clientX: number, el: HTMLElement) => {
    const rect = el.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    audioRef.current!.currentTime = ratio * durationSec;
    setTime(ratio * durationSec);
  };

  return (
    <div className="flex items-center gap-4 rounded-xl border border-smoke bg-velvet p-4">
      <audio ref={audioRef} src={src} preload="metadata" />
      <button
        type="button"
        onClick={toggle}
        className="glow grid size-12 shrink-0 place-items-center rounded-full bg-sunset text-white transition-transform hover:scale-105"
        aria-label={playing ? 'Pause' : 'Play'}
      >
        {playing ? <Pause className="size-5 fill-current" /> : <Play className="ml-0.5 size-5 fill-current" />}
      </button>

      <div className="min-w-0 flex-1">
        <div
          role="slider"
          tabIndex={0}
          aria-label="Seek"
          aria-valuemin={0}
          aria-valuemax={Math.round(durationSec)}
          aria-valuenow={Math.round(time)}
          aria-valuetext={formatDuration(time)}
          className="flex h-14 cursor-pointer items-center gap-px"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            seekTo(e.clientX, e.currentTarget);
          }}
          onPointerMove={(e) => e.buttons === 1 && seekTo(e.clientX, e.currentTarget)}
          onKeyDown={(e) => {
            const a = audioRef.current!;
            if (e.key === 'ArrowRight') a.currentTime = Math.min(durationSec, a.currentTime + 5);
            if (e.key === 'ArrowLeft') a.currentTime = Math.max(0, a.currentTime - 5);
            if (e.key === ' ') {
              e.preventDefault();
              toggle();
            }
          }}
        >
          {bars.map((v, i) => {
            const played = i / bars.length < progress;
            return (
              <span
                key={i}
                className="flex-1 rounded-full"
                style={{
                  height: `${Math.max(6, v * 100)}%`,
                  background: played ? 'linear-gradient(to top, var(--color-coral), var(--color-pink))' : 'var(--color-haze)',
                }}
              />
            );
          })}
        </div>
        <div className="mt-1 flex justify-between text-xs text-dusk tabular-nums">
          <span>{formatDuration(time)}</span>
          <span>{formatDuration(durationSec)}</span>
        </div>
      </div>
    </div>
  );
}
