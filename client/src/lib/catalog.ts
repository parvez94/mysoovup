import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from './api';
import { useAuth } from '@/stores/auth';
import type { Artist, PlaylistCard, Track } from './types';

export type HomeSection =
  | { id: string; title: string; subtitle?: string; kind: 'tracks'; items: Track[] }
  | { id: string; title: string; subtitle?: string; kind: 'artists'; items: Artist[] }
  | { id: string; title: string; subtitle?: string; kind: 'playlists'; items: PlaylistCard[] };

/** Query keys include the user id so liked/following flags refresh after sign-in. */
const useUid = () => useAuth((s) => s.user?.id ?? 'anon');

export function useHome() {
  const uid = useUid();
  return useQuery({ queryKey: ['home', uid], queryFn: async () => (await api.get<{ sections: HomeSection[] }>('/home')).data.sections });
}

export function useRecent() {
  const user = useAuth((s) => s.user);
  return useQuery({
    queryKey: ['me', 'recent'],
    queryFn: async () => (await api.get<{ tracks: Track[] }>('/me/recent')).data.tracks,
    enabled: !!user,
  });
}

export function useArtist(slug: string) {
  const uid = useUid();
  return useQuery({
    queryKey: ['artist', slug, uid],
    queryFn: async () => (await api.get<{ artist: Artist; popular: Track[]; latest: Track[] }>(`/artists/${slug}`)).data,
  });
}

export function useGenrePage(slug: string) {
  const uid = useUid();
  return useQuery({
    queryKey: ['genre', slug, uid],
    queryFn: async () =>
      (await api.get<{ genre: { name: string; slug: string; color: string }; popular: Track[]; latest: Track[]; artists: Artist[] }>(`/genres/${slug}`)).data,
  });
}

export interface SearchResult {
  q: string;
  top: { type: 'artist'; item: Artist } | { type: 'track'; item: Track } | null;
  tracks: Track[];
  artists: Artist[];
  playlists: PlaylistCard[];
}

export function useSearch(q: string) {
  const uid = useUid();
  return useQuery({
    queryKey: ['search', q, uid],
    queryFn: async ({ signal }) => (await api.get<SearchResult>('/search', { params: { q }, signal })).data,
    enabled: q.trim().length > 0,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
}

export function useLikedSongs() {
  const user = useAuth((s) => s.user);
  return useQuery({
    queryKey: ['me', 'likes'],
    queryFn: async () => (await api.get<{ tracks: Track[]; total: number }>('/me/likes')).data,
    enabled: !!user,
  });
}

export function useFollowing() {
  const user = useAuth((s) => s.user);
  return useQuery({
    queryKey: ['me', 'following'],
    queryFn: async () => (await api.get<{ artists: Artist[] }>('/me/following')).data.artists,
    enabled: !!user,
  });
}

export function usePlaylist(id: string) {
  const uid = useUid();
  return useQuery({
    queryKey: ['playlist', id, uid],
    queryFn: async () => (await api.get<{ playlist: PlaylistCard; tracks: Track[] }>(`/playlists/${id}`)).data,
  });
}

export function useTrack(id: string) {
  const uid = useUid();
  return useQuery({
    queryKey: ['track', id, uid],
    queryFn: async () => (await api.get<{ track: Track & { lyrics?: string; credits: Array<{ role: string; name: string }>; releaseDate?: string } }>(`/tracks/${id}`)).data.track,
  });
}
