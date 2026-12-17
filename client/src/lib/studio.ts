import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from './api';
import type { ArtistProfile } from './types';

export type TrackStatus = 'draft' | 'pending_review' | 'published' | 'rejected' | 'removed';
export type ProcessingStatus = 'pending' | 'processing' | 'ready' | 'failed';

export interface StudioTrack {
  id: string;
  title: string;
  slug: string;
  artistName: string;
  featuredArtists: string[];
  coverUrl?: string;
  genres: string[];
  moods: string[];
  explicit: boolean;
  language?: string;
  lyrics?: string;
  isrc?: string;
  releaseDate?: string;
  durationSec: number;
  status: TrackStatus;
  rejectionReason?: string;
  processing: { status: ProcessingStatus; error?: string };
  sale: { enabled: boolean; priceCents?: number; currency: string };
  aiDeclaration?: 'human' | 'assisted' | 'ai';
  aiStatus: 'cleared' | 'needs_review' | 'ai';
  aiCheck: { status: 'pending' | 'done' | 'failed' | 'skipped' };
  aiAppeal?: { requestedAt: string; message?: string };
  sellable: boolean;
  playCount: number;
  likeCount: number;
  saleCount: number;
  streamUrl?: string;
  previewUrl?: string;
  originalFormat?: string;
  originalSizeBytes?: number;
  waveform?: number[];
  createdAt: string;
  publishedAt?: string;
}

export interface StudioOverview {
  artist: ArtistProfile & {
    followerCount: number;
    bio?: string;
    country?: string;
    links?: Partial<Record<'website' | 'instagram' | 'youtube' | 'tiktok' | 'x', string>>;
  };
  counts: { total: number; published: number; draft: number; pendingReview: number; rejected: number };
  totals: { plays: number; likes: number; sales: number; followers: number };
  recentTracks: StudioTrack[];
}

export interface Genre {
  id: string;
  name: string;
  slug: string;
  color: string;
}

export const studioKeys = {
  overview: ['studio', 'overview'] as const,
  tracks: (status?: string) => ['studio', 'tracks', status ?? 'all'] as const,
  track: (id: string) => ['studio', 'track', id] as const,
};

export function useGenres() {
  return useQuery({
    queryKey: ['genres'],
    queryFn: async () => (await api.get<{ genres: Genre[] }>('/genres')).data.genres,
    staleTime: 10 * 60_000,
  });
}

export function useStudioOverview() {
  return useQuery({
    queryKey: studioKeys.overview,
    queryFn: async () => (await api.get<StudioOverview>('/studio/overview')).data,
  });
}

export function useStudioTracks(status?: TrackStatus) {
  return useQuery({
    queryKey: studioKeys.tracks(status),
    queryFn: async () => (await api.get<{ tracks: StudioTrack[]; total: number }>('/studio/tracks', { params: { status } })).data,
    // Keep refreshing while anything is still processing.
    refetchInterval: (q) => (q.state.data?.tracks.some((t) => t.processing.status === 'pending' || t.processing.status === 'processing') ? 3000 : false),
  });
}

export function useStudioTrack(id: string) {
  return useQuery({
    queryKey: studioKeys.track(id),
    queryFn: async () => (await api.get<{ track: StudioTrack }>(`/studio/tracks/${id}`)).data.track,
    refetchInterval: (q) => {
      const d = q.state.data;
      const s = d?.processing.status;
      if (s === 'pending' || s === 'processing') return 2000;
      return s === 'ready' && d?.aiCheck.status === 'pending' ? 4000 : false; // waiting for the AI scan
    },
  });
}

/** Invalidate every studio query after a change. */
export function useStudioInvalidate() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ['studio'] });
}

export function useTrackAction(id: string) {
  const invalidate = useStudioInvalidate();
  return useMutation({
    mutationFn: async (action: 'publish' | 'unpublish' | 'reprocess') => (await api.post<{ track: StudioTrack }>(`/studio/tracks/${id}/${action}`)).data.track,
    onSuccess: invalidate,
  });
}
