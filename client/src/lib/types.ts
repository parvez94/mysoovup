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
