import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, getApiError } from './api';
import { toast } from '@/stores/toast';
import type { PlaylistCard, SessionUser } from './types';

export interface AdminStats {
  users: number;
  newUsers: number;
  artists: Record<string, number>;
  tracks: Record<string, number>;
  plays7: number;
  plays30: number;
  likes: number;
  playsByDay: Array<{ date: string; plays: number }>;
  aiReview: number;
  aiDetector: string | null;
  disk: { totalBytes: number; freeBytes: number } | null;
}

export interface AdminArtist {
  id: string;
  name: string;
  slug: string;
  avatarUrl?: string;
  status: 'pending' | 'approved' | 'rejected' | 'suspended';
  verified: boolean;
  followerCount: number;
  trackCount: number;
  totalPlays: number;
  waitingTracks: number;
  createdAt: string;
  user: { id: string; email: string; displayName: string } | null;
}

export interface AdminTrack {
  id: string;
  title: string;
  artist: { id: string; name: string };
  featuredArtists: string[];
  coverUrl?: string;
  genres: string[];
  explicit: boolean;
  durationSec: number;
  status: 'draft' | 'pending_review' | 'published' | 'rejected' | 'removed';
  rejectionReason?: string;
  processing: { status: 'pending' | 'processing' | 'ready' | 'failed'; error?: string; detail?: string };
  streamUrl?: string;
  originalFormat?: string;
  originalSizeBytes?: number;
  playCount: number;
  likeCount: number;
  sale?: { enabled: boolean; priceCents?: number };
  aiDeclaration?: 'human' | 'assisted' | 'ai';
  aiStatus: 'cleared' | 'needs_review' | 'ai';
  aiCheck?: { status: 'pending' | 'done' | 'failed' | 'skipped'; score?: number; provider?: string; error?: string };
  aiReview?: { decision: 'human' | 'ai'; note?: string; at: string };
  aiAppeal?: { requestedAt: string; message?: string };
  createdAt: string;
  publishedAt?: string;
}

export interface AdminUser extends Omit<SessionUser, 'artist'> {
  status: 'active' | 'suspended';
  createdAt: string;
  lastLoginAt?: string;
}

export interface AdminGenre {
  id: string;
  name: string;
  slug: string;
  color: string;
  active: boolean;
  order: number;
  trackCount: number;
}

export interface PickedItem {
  id: string;
  label: string;
  sublabel?: string;
  image?: string;
}

export interface AdminSection {
  id: string;
  title: string;
  subtitle?: string;
  kind: 'tracks' | 'albums' | 'playlists' | 'artists';
  source: 'manual' | 'new_releases' | 'trending' | 'popular_artists' | 'editorial_playlists';
  items: PickedItem[];
  limit: number;
  order: number;
  active: boolean;
}

interface ListParams {
  q?: string;
  status?: string;
  role?: string;
}

const clean = (p: ListParams) => Object.fromEntries(Object.entries(p).filter(([, v]) => v));

export const useAdminStats = () => useQuery({ queryKey: ['admin', 'stats'], queryFn: async () => (await api.get<AdminStats>('/admin/stats')).data });

export const useAdminArtists = (p: ListParams) =>
  useQuery({
    queryKey: ['admin', 'artists', p],
    queryFn: async () => (await api.get<{ artists: AdminArtist[]; total: number }>('/admin/artists', { params: clean(p) })).data,
    placeholderData: keepPreviousData,
  });

export const useAdminTracks = (p: ListParams) =>
  useQuery({
    queryKey: ['admin', 'tracks', p],
    queryFn: async () => (await api.get<{ tracks: AdminTrack[]; total: number }>('/admin/tracks', { params: clean(p) })).data,
    placeholderData: keepPreviousData,
  });

export const useAdminUsers = (p: ListParams) =>
  useQuery({
    queryKey: ['admin', 'users', p],
    queryFn: async () => (await api.get<{ users: AdminUser[]; total: number }>('/admin/users', { params: clean(p) })).data,
    placeholderData: keepPreviousData,
  });

export const useAdminGenres = () => useQuery({ queryKey: ['admin', 'genres'], queryFn: async () => (await api.get<{ genres: AdminGenre[] }>('/admin/genres')).data.genres });

export const useAdminSections = () =>
  useQuery({ queryKey: ['admin', 'sections'], queryFn: async () => (await api.get<{ sections: AdminSection[] }>('/admin/home-sections')).data.sections });

export const useAdminPlaylists = (p: ListParams) =>
  useQuery({
    queryKey: ['admin', 'playlists', p],
    queryFn: async () => (await api.get<{ playlists: PlaylistCard[]; total: number }>('/admin/playlists', { params: clean(p) })).data,
    placeholderData: keepPreviousData,
  });

/**
 * Runs an admin action, shows a toast, and refreshes admin data plus any
 * listener pages it affects (home, genres, artist pages).
 */
export function useAdminAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ method = 'post', url, body }: { method?: 'post' | 'patch' | 'put' | 'delete'; url: string; body?: unknown; success?: string }) =>
      (await api.request({ method, url, data: body })).data,
    onSuccess: (_data, vars) => {
      if (vars.success) toast(vars.success);
      void qc.invalidateQueries({ queryKey: ['admin'] });
      void qc.invalidateQueries({ queryKey: ['home'] });
      void qc.invalidateQueries({ queryKey: ['genres'] });
      void qc.invalidateQueries({ queryKey: ['artist'] });
    },
    onError: (err) => toast(getApiError(err).message),
  });
}
