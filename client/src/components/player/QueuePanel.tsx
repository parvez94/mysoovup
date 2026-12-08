import { Link } from 'react-router';
import { X } from 'lucide-react';
import { usePlayer } from '@/stores/player';
import { Cover } from '@/components/Cover';
import { Equalizer } from './PlayerControls';
import { formatDuration } from '@/lib/format';

/** Right-hand panel listing what's playing and what's next. */
export function QueuePanel() {
  const { queue, index, isPlaying, context, jumpTo, removeAt, setQueueOpen } = usePlayer();
  const current = queue[index];
  const upNext = queue.slice(index + 1);

  return (
    <aside aria-label="Queue" className="hidden w-80 shrink-0 flex-col border-l border-smoke bg-velvet lg:flex">
      <div className="flex items-center justify-between px-5 pt-5 pb-3">
        <h2 className="text-lg font-bold">Queue</h2>
        <button type="button" onClick={() => setQueueOpen(false)} className="rounded-full p-1.5 text-dusk hover:bg-smoke hover:text-mist" aria-label="Close queue">
          <X className="size-4" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-6">
        {current ? (
          <>
            <h3 className="px-2 pt-2 pb-2 font-sans text-sm font-semibold text-dusk">Now playing</h3>
            <div className="flex items-center gap-3 rounded-lg bg-smoke/60 p-2">
              <Cover src={current.coverUrl} alt="" className="size-11" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-coral">{current.title}</p>
                <p className="truncate text-xs text-dusk">{current.artist.name}</p>
              </div>
              <Equalizer playing={isPlaying} className="mr-1" />
            </div>

            <h3 className="px-2 pt-6 pb-2 font-sans text-sm font-semibold text-dusk">
              {upNext.length ? (
                <>
                  Next up
                  {context?.label && (
                    <>
                      {' '}from{' '}
                      {context.href ? (
                        <Link to={context.href} className="text-mist hover:underline">
                          {context.label}
                        </Link>
                      ) : (
                        <span className="text-mist">{context.label}</span>
                      )}
                    </>
                  )}
                </>
              ) : (
                'Nothing queued after this song'
              )}
            </h3>
            <ol>
              {upNext.map((t, i) => {
                const qi = index + 1 + i;
                return (
                  <li key={`${t.id}-${qi}`} className="group flex items-center gap-3 rounded-lg p-2 hover:bg-smoke/60">
                    <button type="button" onClick={() => jumpTo(qi)} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-label={`Play ${t.title}`}>
                      <Cover src={t.coverUrl} alt="" className="size-11" />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">{t.title}</span>
                        <span className="block truncate text-xs text-dusk">{t.artist.name}</span>
                      </span>
                    </button>
                    <span className="text-xs text-dusk tabular-nums group-hover:hidden">{formatDuration(t.durationSec)}</span>
                    <button type="button" onClick={() => removeAt(qi)} className="hidden rounded-full p-1 text-dusk hover:text-mist group-hover:block" aria-label={`Remove ${t.title} from queue`}>
                      <X className="size-4" />
                    </button>
                  </li>
                );
              })}
            </ol>
          </>
        ) : (
          <p className="px-2 pt-4 text-sm text-dusk">Your queue is empty. Play a song or add some with "Add to queue".</p>
        )}
      </div>
    </aside>
  );
}
