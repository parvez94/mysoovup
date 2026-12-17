import type { Types } from 'mongoose';
import { ArtistModel, LikeModel, TrackModel, FollowModel } from '../../models/index.js';
import { publicUrl } from '../../services/storage.js';
import { isSellable } from '../../services/aiPolicy.js';

/** Filter for tracks listeners are allowed to see and play. */
export const PLAYABLE = { status: 'published', 'processing.status': 'ready' } as const;

/** Fields needed to render a track anywhere in the listener app. */
export const TRACK_FIELDS =
  'title slug artist artistName featuredArtists album albumTitle coverUrl durationSec explicit genres audio.streamKey audio.previewKey playCount likeCount publishedAt sale aiStatus';

type LeanTrack = {
  _id: Types.ObjectId;
  title: string;
  slug: string;
  artist: Types.ObjectId;
  artistName: string;
  featuredArtists?: string[];
  album?: Types.ObjectId;
  albumTitle?: string;
  coverUrl?: string;
  durationSec?: number;
  explicit?: boolean;
  genres?: string[];
  audio?: { streamKey?: string; previewKey?: string };
  playCount?: number;
  likeCount?: number;
  publishedAt?: Date;
  sale?: { enabled?: boolean };
  aiStatus?: string;
};

export interface PublicTrack {
  id: string;
  title: string;
  slug: string;
  artist: { id: string; name: string; slug?: string };
  featuredArtists: string[];
  album?: { id: string; title?: string };
  coverUrl?: string;
  durationSec: number;
  explicit: boolean;
  genres: string[];
  streamUrl?: string;
  previewUrl?: string;
  playCount: number;
  likeCount: number;
  publishedAt?: Date;
  forSale: boolean;
  /** Shown to listeners as an "AI" label. */
  aiGenerated: boolean;
  liked?: boolean;
}

/**
 * Turns lean track documents into the public shape, adding artist slugs and,
 * for signed-in users, whether they liked each track. Two queries total, whatever the list size.
 */
export async function toPublicTracks(tracks: LeanTrack[], userId?: string): Promise<PublicTrack[]> {
  if (!tracks.length) return [];
  const artistIds = [...new Set(tracks.map((t) => String(t.artist)))];
  const trackIds = tracks.map((t) => t._id);

  const [artists, likes] = await Promise.all([
    ArtistModel.find({ _id: { $in: artistIds } }).select('slug name').lean(),
    userId ? LikeModel.find({ user: userId, track: { $in: trackIds } }).select('track').lean() : Promise.resolve([]),
  ]);
  const slugById = new Map(artists.map((a) => [String(a._id), a.slug]));
  const liked = new Set(likes.map((l) => String(l.track)));

  return tracks.map((t) => ({
    id: String(t._id),
    title: t.title,
    slug: t.slug,
    artist: { id: String(t.artist), name: t.artistName, slug: slugById.get(String(t.artist)) },
    featuredArtists: t.featuredArtists ?? [],
    album: t.album ? { id: String(t.album), title: t.albumTitle } : undefined,
    coverUrl: t.coverUrl,
    durationSec: t.durationSec ?? 0,
    explicit: !!t.explicit,
    genres: t.genres ?? [],
    streamUrl: publicUrl(t.audio?.streamKey),
    previewUrl: publicUrl(t.audio?.previewKey),
    playCount: t.playCount ?? 0,
    likeCount: t.likeCount ?? 0,
    publishedAt: t.publishedAt,
    forSale: isSellable(t),
    aiGenerated: t.aiStatus === 'ai',
    ...(userId ? { liked: liked.has(String(t._id)) } : {}),
  }));
}

/** Loads tracks by id in the given order (for playlists, likes, history). Unplayable ones are dropped. */
export async function tracksByIds(ids: Array<Types.ObjectId | string>, userId?: string) {
  const docs = await TrackModel.find({ _id: { $in: ids }, ...PLAYABLE }).select(TRACK_FIELDS).lean<LeanTrack[]>();
  const byId = new Map(docs.map((d) => [String(d._id), d]));
  const ordered = ids.map((id) => byId.get(String(id))).filter((d): d is LeanTrack => !!d);
  return toPublicTracks(ordered, userId);
}

export async function findTracks(filter: Record<string, unknown>, sort: Record<string, 1 | -1>, limit: number, userId?: string, skip = 0) {
  const docs = await TrackModel.find({ ...filter, ...PLAYABLE }).select(TRACK_FIELDS).sort(sort).skip(skip).limit(limit).lean<LeanTrack[]>();
  return toPublicTracks(docs, userId);
}

type LeanArtist = {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  bio?: string;
  avatarUrl?: string;
  bannerUrl?: string;
  verified?: boolean;
  country?: string;
  genres?: string[];
  links?: Record<string, string | undefined>;
  followerCount?: number;
  monthlyListeners?: number;
  totalPlays?: number;
  trackCount?: number;
};

export const ARTIST_FIELDS = 'name slug bio avatarUrl bannerUrl verified country genres links followerCount monthlyListeners totalPlays trackCount';

export function toPublicArtist(a: LeanArtist, extra: { following?: boolean } = {}) {
  return {
    id: String(a._id),
    name: a.name,
    slug: a.slug,
    bio: a.bio,
    avatarUrl: a.avatarUrl,
    bannerUrl: a.bannerUrl,
    verified: !!a.verified,
    country: a.country,
    genres: a.genres ?? [],
    links: a.links ?? {},
    followerCount: a.followerCount ?? 0,
    monthlyListeners: a.monthlyListeners ?? 0,
    totalPlays: a.totalPlays ?? 0,
    trackCount: a.trackCount ?? 0,
    ...extra,
  };
}

export async function isFollowing(userId: string | undefined, artistId: Types.ObjectId | string) {
  if (!userId) return undefined;
  return !!(await FollowModel.exists({ user: userId, artist: artistId }));
}

export type { LeanTrack, LeanArtist };
