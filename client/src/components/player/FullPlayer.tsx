import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { usePlayer } from '@/stores/player';
import { Cover } from '@/components/Cover';
import { ArtistLinks } from '@/components/music/ArtistLinks';
import { LikeButton, SeekBar, TransportControls } from './PlayerControls';

/** Full-screen "now playing" view: big artwork over a blurred copy of itself. */
export function FullPlayer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const track = usePlayer((s) => s.queue[s.index]);
  const context = usePlayer((s) => s.context);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && track && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Now playing"
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: 'spring', damping: 32, stiffness: 320 }}
          className="fixed inset-0 z-50 overflow-hidden bg-night"
        >
          {/* Backdrop from the artwork */}
          <div className="absolute inset-0" aria-hidden>
            {track.coverUrl ? (
              <img src={track.coverUrl} alt="" className="size-full scale-125 object-cover opacity-60 blur-3xl" />
            ) : (
              <div className="size-full bg-sunset opacity-40 blur-3xl" />
            )}
            <div className="absolute inset-0 bg-gradient-to-b from-night/30 via-night/60 to-night" />
          </div>

          <div className="relative mx-auto flex h-full max-w-xl flex-col px-6 pt-4 pb-10">
            <div className="flex items-center justify-between">
              <button type="button" onClick={onClose} className="rounded-full p-2 text-mist hover:bg-white/10" aria-label="Close full player">
                <ChevronDown className="size-6" />
              </button>
              <p className="truncate px-4 text-center text-xs font-semibold text-dusk">{context?.label ? `Playing from ${context.label}` : 'Now playing'}</p>
              <span className="size-10" />
            </div>

            <div className="flex flex-1 items-center justify-center py-8">
              <motion.div key={track.id} initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.3 }} className="w-full max-w-md">
                <Cover src={track.coverUrl} alt={`${track.title} cover`} className="aspect-square w-full shadow-2xl shadow-black/60" />
              </motion.div>
            </div>

            <div className="flex items-end justify-between gap-4">
              <div className="min-w-0">
                <h2 className="truncate text-2xl font-extrabold md:text-3xl">{track.title}</h2>
                <p className="mt-1 truncate text-dusk" onClick={onClose} role="presentation">
                  <ArtistLinks track={track} />
                </p>
              </div>
              <LikeButton track={track} className="mb-1 shrink-0 [&_svg]:size-6" />
            </div>

            <SeekBar className="mt-6 text-xs" />
            <div className="mt-4 flex justify-center">
              <TransportControls size="lg" />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
