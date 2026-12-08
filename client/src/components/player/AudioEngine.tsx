import { useEffect, useRef } from 'react';
import { usePlayer } from '@/stores/player';
import { api } from '@/lib/api';
import { toast } from '@/stores/toast';

/**
 * The one <audio> element that plays everything, mounted once at the app root so
 * playback survives page changes and sign-in screens. The UI never touches the
 * element directly: it changes the player store, and this component follows it.
 */
const audio = typeof window !== 'undefined' ? new Audio() : (null as unknown as HTMLAudioElement);
const preloader = typeof window !== 'undefined' ? new Audio() : (null as unknown as HTMLAudioElement);
if (audio) {
  audio.preload = 'auto';
  preloader.preload = 'auto';
  preloader.muted = true;
}

/** Current playback position, read directly for smooth UI (e.g. progress bars using rAF). */
export const getAudioTime = () => audio?.currentTime ?? 0;

export function AudioEngine() {
  const index = usePlayer((s) => s.index);
  const queue = usePlayer((s) => s.queue);
  const loadToken = usePlayer((s) => s.loadToken);
  const isPlaying = usePlayer((s) => s.isPlaying);
  const seekTo = usePlayer((s) => s.seekTo);
  const volume = usePlayer((s) => s.volume);
  const muted = usePlayer((s) => s.muted);
  const track = queue[index];

  const switching = useRef(false);
  const listened = useRef({ trackId: '', seconds: 0, last: 0, reported: false });

  // ── Load the current track when it changes ──────────────────
  useEffect(() => {
    if (!track?.streamUrl) {
      audio.removeAttribute('src');
      audio.load();
      return;
    }
    const absolute = new URL(track.streamUrl, window.location.origin).href;
    if (audio.src !== absolute) {
      switching.current = true;
      audio.src = track.streamUrl;
      audio.load();
    }
    listened.current = { trackId: track.id, seconds: 0, last: 0, reported: false };
    if (usePlayer.getState().isPlaying) {
      audio.play().catch(() => usePlayer.getState()._sync({ isPlaying: false }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track?.id, loadToken]);

  // ── Play / pause ─────────────────────────────────────────────
  useEffect(() => {
    if (!audio.src) return;
    if (isPlaying && audio.paused) {
      audio.play().catch((err: DOMException) => {
        // Browsers block autoplay until the user interacts with the page.
        if (err.name !== 'AbortError') usePlayer.getState()._sync({ isPlaying: false });
      });
    } else if (!isPlaying && !audio.paused) {
      audio.pause();
    }
  }, [isPlaying, track?.id]);

  // ── Seeking ──────────────────────────────────────────────────
  useEffect(() => {
    if (seekTo === null) return;
    const apply = () => {
      const max = Number.isFinite(audio.duration) ? audio.duration : seekTo;
      audio.currentTime = Math.min(seekTo, Math.max(0, max - 0.25));
      listened.current.last = audio.currentTime;
      usePlayer.getState()._seekDone();
    };
    if (audio.readyState >= 1) apply();
    else audio.addEventListener('loadedmetadata', apply, { once: true });
    return () => audio.removeEventListener('loadedmetadata', apply);
  }, [seekTo, track?.id]);

  // ── Volume ───────────────────────────────────────────────────
  useEffect(() => {
    // Perceptual curve: the slider feels even across its range.
    audio.volume = volume ** 2;
    audio.muted = muted;
  }, [volume, muted]);

  // ── Element events → store ───────────────────────────────────
  useEffect(() => {
    const sync = usePlayer.getState()._sync;

    const onTime = () => {
      sync({ currentTime: audio.currentTime });
      // Count real listening time only (ignore jumps from seeking).
      const l = listened.current;
      const delta = audio.currentTime - l.last;
      if (!audio.paused && delta > 0 && delta < 1.5) l.seconds += delta;
      l.last = audio.currentTime;
      reportPlayIfDue();
    };
    const onDuration = () => sync({ duration: Number.isFinite(audio.duration) ? audio.duration : 0 });
    const onPlaying = () => {
      switching.current = false;
      sync({ isPlaying: true, isBuffering: false });
      preloadNext();
    };
    const onPause = () => {
      // Pauses caused by switching tracks are not user pauses.
      if (!switching.current && !audio.ended) sync({ isPlaying: false });
    };
    const onWaiting = () => sync({ isBuffering: true });
    const onCanPlay = () => {
      switching.current = false;
      sync({ isBuffering: false });
    };
    const onEnded = () => usePlayer.getState().next(true);
    const onError = () => {
      if (!audio.src || audio.error?.code === MediaError.MEDIA_ERR_ABORTED) return;
      switching.current = false;
      const t = usePlayer.getState().current();
      toast(`"${t?.title ?? 'This song'}" couldn't play, skipping it.`);
      usePlayer.getState().next(true);
    };

    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('durationchange', onDuration);
    audio.addEventListener('playing', onPlaying);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('canplay', onCanPlay);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);
    return () => {
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('durationchange', onDuration);
      audio.removeEventListener('playing', onPlaying);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('waiting', onWaiting);
      audio.removeEventListener('canplay', onCanPlay);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
    };
  }, []);

  function reportPlayIfDue() {
    const l = listened.current;
    const s = usePlayer.getState();
    const t = s.current();
    if (!t || l.reported || l.trackId !== t.id) return;
    const needed = Math.min(30, Math.max(1, (t.durationSec || audio.duration || 60) / 2));
    if (l.seconds < needed) return;
    l.reported = true;
    void api.post('/plays', { trackId: t.id, listenedSec: Math.round(l.seconds), source: s.context?.source ?? 'other' }).catch(() => undefined);
  }

  /** Warms the browser cache with the next song so it starts instantly. */
  function preloadNext() {
    const { queue, index, repeat } = usePlayer.getState();
    const next = queue[index + 1] ?? (repeat === 'all' ? queue[0] : undefined);
    if (next?.streamUrl && !preloader.src.endsWith(next.streamUrl)) {
      preloader.src = next.streamUrl;
      preloader.load();
    }
  }

  // ── Lock screen / headphone / media key controls ─────────────
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    const s = usePlayer.getState;
    const handlers: Array<[MediaSessionAction, MediaSessionActionHandler]> = [
      ['play', () => s().play()],
      ['pause', () => s().pause()],
      ['previoustrack', () => s().prev()],
      ['nexttrack', () => s().next()],
      ['seekto', (d) => d.seekTime !== undefined && s().seek(d.seekTime)],
      ['seekbackward', (d) => s().seek(audio.currentTime - (d.seekOffset ?? 10))],
      ['seekforward', (d) => s().seek(audio.currentTime + (d.seekOffset ?? 10))],
    ];
    for (const [action, handler] of handlers) {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        /* unsupported action */
      }
    }
  }, []);

  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    if (!track) {
      navigator.mediaSession.metadata = null;
      return;
    }
    const art = track.coverUrl ? new URL(track.coverUrl, window.location.origin).href : undefined;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: [track.artist.name, ...track.featuredArtists].join(', '),
      album: track.album?.title ?? 'mysoovup',
      artwork: art ? [{ src: art, sizes: '1000x1000' }] : [],
    });
    document.title = `${track.title} · ${track.artist.name}`;
    return () => {
      document.title = 'mysoovup';
    };
  }, [track]);

  useEffect(() => {
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
  }, [isPlaying]);

  // ── Keyboard shortcuts ───────────────────────────────────────
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest('input, textarea, select, [contenteditable="true"], [role="slider"]') || e.metaKey || e.ctrlKey || e.altKey) return;
      const s = usePlayer.getState();
      if (e.code === 'Space' && !el.closest('button, a')) {
        e.preventDefault();
        s.toggle();
      } else if (e.key === 'ArrowRight' && e.shiftKey) s.next();
      else if (e.key === 'ArrowLeft' && e.shiftKey) s.prev();
      else if (e.key === 'ArrowRight') s.seek(audio.currentTime + 5);
      else if (e.key === 'ArrowLeft') s.seek(audio.currentTime - 5);
      else if (e.key.toLowerCase() === 'm') s.toggleMute();
      else if (e.key.toLowerCase() === 's' && e.shiftKey) s.toggleShuffle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return null;
}
