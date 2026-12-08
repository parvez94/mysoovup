import { create } from 'zustand';
import type { PlayContext, Track } from '@/lib/types';

export type RepeatMode = 'off' | 'all' | 'one';

interface PlayerState {
  queue: Track[];
  /** Queue order before shuffle was turned on, so it can be restored. */
  unshuffled: Track[] | null;
  index: number;
  context: PlayContext | null;

  isPlaying: boolean;
  isBuffering: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  queueOpen: boolean;
  /** Bumped to tell the engine to (re)load the current track. */
  loadToken: number;
  /** Seek request for the engine; null when there is none. */
  seekTo: number | null;

  current: () => Track | undefined;
  playList: (tracks: Track[], startIndex?: number, context?: PlayContext) => void;
  toggle: () => void;
  play: () => void;
  pause: () => void;
  next: (auto?: boolean) => void;
  prev: () => void;
  jumpTo: (index: number) => void;
  seek: (sec: number) => void;
  setVolume: (v: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  playNext: (track: Track) => void;
  addToQueue: (track: Track) => void;
  removeAt: (index: number) => void;
  setQueueOpen: (open: boolean) => void;

  /** Called by the audio engine only. */
  _sync: (patch: Partial<Pick<PlayerState, 'isPlaying' | 'isBuffering' | 'currentTime' | 'duration'>>) => void;
  _seekDone: () => void;
}

const STORAGE_KEY = 'msu.player.v1';

function shuffled<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const playable = (tracks: Track[]) => tracks.filter((t) => !!t.streamUrl);

function loadSaved(): Partial<PlayerState> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const s = JSON.parse(raw) as Partial<PlayerState>;
    return {
      queue: Array.isArray(s.queue) ? s.queue : [],
      index: typeof s.index === 'number' ? s.index : 0,
      context: s.context ?? null,
      volume: typeof s.volume === 'number' ? s.volume : 0.8,
      muted: !!s.muted,
      shuffle: !!s.shuffle,
      repeat: s.repeat === 'all' || s.repeat === 'one' ? s.repeat : 'off',
      currentTime: typeof s.currentTime === 'number' ? s.currentTime : 0,
    };
  } catch {
    return {};
  }
}

const saved = loadSaved();

export const usePlayer = create<PlayerState>((set, get) => ({
  queue: saved.queue ?? [],
  unshuffled: null,
  index: saved.index ?? 0,
  context: saved.context ?? null,
  isPlaying: false,
  isBuffering: false,
  currentTime: saved.currentTime ?? 0,
  duration: 0,
  volume: saved.volume ?? 0.8,
  muted: saved.muted ?? false,
  shuffle: saved.shuffle ?? false,
  repeat: saved.repeat ?? 'off',
  queueOpen: false,
  loadToken: 0,
  seekTo: saved.currentTime ?? null,

  current: () => get().queue[get().index],

  playList: (tracks, startIndex = 0, context) => {
    const list = playable(tracks);
    if (!list.length) return;
    const start = tracks[startIndex] ? Math.max(0, list.findIndex((t) => t.id === tracks[startIndex].id)) : 0;
    if (get().shuffle) {
      const first = list[start];
      const rest = shuffled(list.filter((_, i) => i !== start));
      set({ queue: [first, ...rest], unshuffled: list, index: 0 });
    } else {
      set({ queue: list, unshuffled: null, index: start });
    }
    set((s) => ({ context: context ?? null, isPlaying: true, currentTime: 0, seekTo: null, loadToken: s.loadToken + 1 }));
  },

  toggle: () => (get().isPlaying ? get().pause() : get().play()),
  play: () => {
    if (!get().queue.length) return;
    set({ isPlaying: true });
  },
  pause: () => set({ isPlaying: false }),

  next: (auto = false) => {
    const { queue, index, repeat } = get();
    if (!queue.length) return;
    if (auto && repeat === 'one') {
      set((s) => ({ seekTo: 0, isPlaying: true, loadToken: s.loadToken }));
      return;
    }
    if (index < queue.length - 1) {
      set((s) => ({ index: index + 1, currentTime: 0, isPlaying: true, loadToken: s.loadToken + 1 }));
    } else if (repeat === 'all' || !auto) {
      // Manual "next" on the last song wraps around; automatic only when repeating.
      set((s) => ({ index: 0, currentTime: 0, isPlaying: auto ? true : s.isPlaying, loadToken: s.loadToken + 1 }));
    } else {
      set({ isPlaying: false, seekTo: 0 });
    }
  },

  prev: () => {
    const { index, currentTime } = get();
    if (currentTime > 3 || index === 0) {
      set({ seekTo: 0 });
      return;
    }
    set((s) => ({ index: index - 1, currentTime: 0, isPlaying: true, loadToken: s.loadToken + 1 }));
  },

  jumpTo: (i) => {
    if (i < 0 || i >= get().queue.length) return;
    set((s) => ({ index: i, currentTime: 0, isPlaying: true, loadToken: s.loadToken + 1 }));
  },

  seek: (sec) => set({ seekTo: Math.max(0, sec), currentTime: Math.max(0, sec) }),
  setVolume: (v) => set({ volume: Math.min(1, Math.max(0, v)), muted: v === 0 }),
  toggleMute: () => set((s) => ({ muted: !s.muted })),

  toggleShuffle: () => {
    const { shuffle, queue, index, unshuffled } = get();
    const current = queue[index];
    if (!shuffle) {
      const rest = shuffled(queue.filter((_, i) => i !== index));
      set({ shuffle: true, unshuffled: queue, queue: current ? [current, ...rest] : rest, index: 0 });
    } else {
      const original = unshuffled ?? queue;
      set({ shuffle: false, unshuffled: null, queue: original, index: Math.max(0, original.findIndex((t) => t.id === current?.id)) });
    }
  },

  cycleRepeat: () => set((s) => ({ repeat: s.repeat === 'off' ? 'all' : s.repeat === 'all' ? 'one' : 'off' })),

  playNext: (track) => {
    if (!track.streamUrl) return;
    const { queue, index } = get();
    if (!queue.length) return get().playList([track]);
    const q = [...queue];
    q.splice(index + 1, 0, track);
    set({ queue: q });
  },

  addToQueue: (track) => {
    if (!track.streamUrl) return;
    if (!get().queue.length) return get().playList([track]);
    set((s) => ({ queue: [...s.queue, track] }));
  },

  removeAt: (i) => {
    const { queue, index } = get();
    if (i === index || i < 0 || i >= queue.length) return;
    set({ queue: queue.filter((_, k) => k !== i), index: i < index ? index - 1 : index });
  },

  setQueueOpen: (open) => set({ queueOpen: open }),
  _sync: (patch) => set(patch),
  _seekDone: () => set({ seekTo: null }),
}));

// Remember the queue, position and settings between visits (paused on reload).
// Throttled, not debounced: while music plays the store changes several times a second.
let lastSave = 0;
let pendingSave: ReturnType<typeof setTimeout> | undefined;
function save() {
  lastSave = Date.now();
  pendingSave = undefined;
  const s = usePlayer.getState();
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        queue: s.queue.slice(0, 300),
        index: s.index,
        context: s.context,
        volume: s.volume,
        muted: s.muted,
        shuffle: s.shuffle,
        repeat: s.repeat,
        currentTime: Math.floor(s.currentTime),
      }),
    );
  } catch {
    /* storage full or blocked */
  }
}
usePlayer.subscribe(() => {
  if (pendingSave) return;
  pendingSave = setTimeout(save, Math.max(0, 2000 - (Date.now() - lastSave)));
});
if (typeof window !== 'undefined') window.addEventListener('pagehide', save);
