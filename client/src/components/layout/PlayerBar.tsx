import { Play, SkipBack, SkipForward, Shuffle, Repeat, Volume2, ListMusic } from 'lucide-react';

/**
 * Persistent player. It lives outside the routed pages, so playback never stops
 * when you navigate. Wired to the audio engine in the next phase.
 */
export function PlayerBar() {
  return (
    <footer
      aria-label="Player"
      className="relative z-30 grid h-[76px] shrink-0 grid-cols-[1fr_auto] items-center gap-4 border-t border-smoke bg-velvet px-4 md:grid-cols-[1fr_minmax(0,560px)_1fr] md:px-5"
    >
      {/* Progress line along the top edge on mobile */}
      <div className="absolute inset-x-0 top-0 h-0.5 bg-smoke md:hidden" aria-hidden>
        <div className="h-full w-0 bg-sunset" />
      </div>

      <div className="flex min-w-0 items-center gap-3">
        <div className="size-12 shrink-0 rounded-[var(--radius-cover)] bg-smoke" aria-hidden />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">Nothing playing</p>
          <p className="truncate text-xs text-dusk">Pick a song to start listening</p>
        </div>
      </div>

      <div className="flex flex-col items-center gap-1.5">
        <div className="flex items-center gap-5">
          <button type="button" className="hidden text-dusk hover:text-mist md:block" aria-label="Shuffle" disabled>
            <Shuffle className="size-4" />
          </button>
          <button type="button" className="hidden text-dusk hover:text-mist md:block" aria-label="Previous" disabled>
            <SkipBack className="size-5 fill-current" />
          </button>
          <button
            type="button"
            className="grid size-10 place-items-center rounded-full bg-sunset text-white glow transition-transform hover:scale-105 disabled:opacity-50 disabled:hover:scale-100"
            aria-label="Play"
            disabled
          >
            <Play className="ml-0.5 size-5 fill-current" />
          </button>
          <button type="button" className="hidden text-dusk hover:text-mist md:block" aria-label="Next" disabled>
            <SkipForward className="size-5 fill-current" />
          </button>
          <button type="button" className="hidden text-dusk hover:text-mist md:block" aria-label="Repeat" disabled>
            <Repeat className="size-4" />
          </button>
        </div>
        <div className="hidden w-full items-center gap-2 text-[11px] text-dusk tabular-nums md:flex">
          <span className="w-9 text-right">0:00</span>
          <div className="h-1 flex-1 rounded-full bg-smoke">
            <div className="h-full w-0 rounded-full bg-sunset" />
          </div>
          <span className="w-9">0:00</span>
        </div>
      </div>

      <div className="hidden items-center justify-end gap-3 text-dusk md:flex">
        <button type="button" className="hover:text-mist" aria-label="Queue" disabled>
          <ListMusic className="size-4" />
        </button>
        <Volume2 className="size-4" aria-hidden />
        <div className="h-1 w-24 rounded-full bg-smoke">
          <div className="h-full w-3/4 rounded-full bg-dusk" />
        </div>
      </div>
    </footer>
  );
}
