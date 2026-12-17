export type UserRole = 'listener' | 'artist' | 'admin';

export interface ArtistProfile {
  id: string;
  name: string;
  slug: string;
  avatarUrl?: string;
  status: 'pending' | 'approved' | 'rejected' | 'suspended';
  verified: boolean;
}

export interface SessionUser {
  id: string;
  email: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  role: UserRole;
  artist: ArtistProfile | null;
}

export interface Track {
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
  publishedAt?: string;
  forSale: boolean;
  /** Identified as AI-generated: shown with an AI label, never sold. */
  aiGenerated?: boolean;
  liked?: boolean;
  addedAt?: string;
  likedAt?: string;
}

export interface Artist {
  id: string;
  name: string;
  slug: string;
  bio?: string;
  avatarUrl?: string;
  bannerUrl?: string;
  verified: boolean;
  country?: string;
  genres: string[];
  links: Partial<Record<'website' | 'instagram' | 'youtube' | 'tiktok' | 'x', string>>;
  followerCount: number;
  monthlyListeners: number;
  totalPlays: number;
  trackCount: number;
  following?: boolean;
}

export interface PlaylistCard {
  id: string;
  title: string;
  slug: string;
  description?: string;
  coverUrl?: string;
  mosaic: string[];
  owner: { id: string; name: string };
  isPublic: boolean;
  isEditorial: boolean;
  trackCount: number;
  durationSec: number;
  isOwner?: boolean;
}

/** Where playback started from, shown in the player and used for play stats. */
export interface PlayContext {
  source: 'album' | 'playlist' | 'artist' | 'search' | 'home' | 'library' | 'other';
  label?: string;
  href?: string;
}
