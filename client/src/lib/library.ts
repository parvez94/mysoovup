import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useLocation } from 'react-router';
import { create } from 'zustand';
import { api, getApiError } from './api';
import { useAuth } from '@/stores/auth';
import { toast } from '@/stores/toast';
import type { Artist, PlaylistCard, Track } from './types';

/**
 * Like/follow state changed during this visit, keyed by id. It overrides the
 * `liked` / `following` flags that came with older API responses, so every
 * heart and follow button across the app stays in sync instantly.
 */
const useOverrides = create<{ likes: Record<string, boolean>; follows: Record<string, boolean>; set: (kind: 'likes' | 'follows', id: string, v: boolean) => void }>(
  (set) => ({
    likes: {},
    follows: {},
    set: (kind, id, v) => set((s) => ({ [kind]: { ...s[kind], [id]: v } }) as Partial<typeof s>),
  }),
);

function useRequireSignIn() {
  const user = useAuth((s) => s.user);
  const navigate = useNavigate();
  const location = useLocation();
  return () => {
    if (user) return true;
    navigate('/login', { state: { from: location.pathname } });
    return false;
  };
}

export function useLike(track: Pick<Track, 'id' | 'liked'>) {
  const override = useOverrides((s) => s.likes[track.id]);
  const setOverride = useOverrides((s) => s.set);
  const qc = useQueryClient();
  const requireSignIn = useRequireSignIn();
  const liked = override ?? !!track.liked;

  const toggle = async () => {
    if (!requireSignIn()) return;
    const next = !liked;
    setOverride('likes', track.id, next);
    try {
      if (next) await api.post(`/tracks/${track.id}/like`);
      else await api.delete(`/tracks/${track.id}/like`);
      toast(next ? 'Added to Liked songs' : 'Removed from Liked songs');
      void qc.invalidateQueries({ queryKey: ['me', 'likes'] });
    } catch (err) {
      setOverride('likes', track.id, !next);
      toast(getApiError(err).message);
    }
  };
  return { liked, toggle };
}

export function useFollow(artist: Pick<Artist, 'id' | 'following' | 'followerCount'>) {
  const override = useOverrides((s) => s.follows[artist.id]);
  const setOverride = useOverrides((s) => s.set);
  const qc = useQueryClient();
  const requireSignIn = useRequireSignIn();
  const following = override ?? !!artist.following;
  // Adjust the visible follower count for changes made in this visit.
  const followerCount = artist.followerCount + (override === undefined ? 0 : (override ? 1 : 0) - (artist.following ? 1 : 0));

  const toggle = async () => {
    if (!requireSignIn()) return;
    const next = !following;
    setOverride('follows', artist.id, next);
    try {
      if (next) await api.post(`/artists/${artist.id}/follow`);
      else await api.delete(`/artists/${artist.id}/follow`);
      void qc.invalidateQueries({ queryKey: ['me', 'following'] });
    } catch (err) {
      setOverride('follows', artist.id, !next);
      toast(getApiError(err).message);
    }
  };
  return { following, followerCount, toggle };
}

export function useMyPlaylists() {
  const user = useAuth((s) => s.user);
  return useQuery({
    queryKey: ['me', 'playlists'],
    queryFn: async () => (await api.get<{ playlists: PlaylistCard[] }>('/me/playlists')).data.playlists,
    enabled: !!user,
  });
}

export function useCreatePlaylist() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const requireSignIn = useRequireSignIn();
  const m = useMutation({
    mutationFn: async (vars: { title?: string; trackId?: string }) => {
      const { data } = await api.post<{ playlist: PlaylistCard }>('/playlists', vars.title ? { title: vars.title } : {});
      if (vars.trackId) await api.post(`/playlists/${data.playlist.id}/tracks`, { trackId: vars.trackId });
      return data.playlist;
    },
    onSuccess: (p, vars) => {
      void qc.invalidateQueries({ queryKey: ['me', 'playlists'] });
      if (vars.trackId) toast(`Added to ${p.title}`);
      else navigate(`/playlist/${p.id}`);
    },
    onError: (err) => toast(getApiError(err).message),
  });
  return {
    ...m,
    create: (vars: { title?: string; trackId?: string } = {}) => {
      if (requireSignIn()) m.mutate(vars);
    },
  };
}

export function useAddToPlaylist() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ playlist, trackId }: { playlist: PlaylistCard; trackId: string }) => {
      await api.post(`/playlists/${playlist.id}/tracks`, { trackId });
      return playlist;
    },
    onSuccess: (p) => {
      toast(`Added to ${p.title}`);
      void qc.invalidateQueries({ queryKey: ['me', 'playlists'] });
      void qc.invalidateQueries({ queryKey: ['playlist', p.id] });
    },
    onError: (err) => toast(getApiError(err).message),
  });
}
