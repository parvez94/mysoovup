import type { Types } from 'mongoose';
import { ArtistModel, TrackModel, UserModel } from '../../models/index.js';
import { AppError } from '../../utils/AppError.js';
import { clearHomeCache } from '../catalog/catalog.routes.js';

export type ArtistAction = 'approve' | 'reject' | 'suspend' | 'reinstate';

/** Keeps the artist's public track count equal to their published tracks. */
async function recountArtist(artistId: Types.ObjectId | string) {
  const n = await TrackModel.countDocuments({ artist: artistId, status: 'published' });
  await ArtistModel.updateOne({ _id: artistId }, { $set: { trackCount: n } });
}

/**
 * Changes an artist's standing:
 * - approve / reinstate: tracks waiting in review go live
 * - suspend: live tracks are taken down and wait in review until reinstated
 * - reject: the artist can't publish; nothing of theirs is live
 */
export async function setArtistStatus(artistId: string, action: ArtistAction) {
  const artist = await ArtistModel.findById(artistId);
  if (!artist) throw AppError.notFound('Artist not found');

  if (action === 'approve' || action === 'reinstate') {
    artist.status = 'approved';
    await artist.save();
    await TrackModel.updateMany(
      { artist: artist._id, status: 'pending_review', 'processing.status': 'ready' },
      { $set: { status: 'published', publishedAt: new Date() } },
    );
  } else if (action === 'suspend' || action === 'reject') {
    artist.status = action === 'suspend' ? 'suspended' : 'rejected';
    await artist.save();
    await TrackModel.updateMany({ artist: artist._id, status: 'published' }, { $set: { status: 'pending_review' } });
  }

  await recountArtist(artist._id);
  clearHomeCache();
  return artist;
}

export type TrackAction = 'approve' | 'reject' | 'remove' | 'restore';

export async function setTrackStatus(trackId: string, action: TrackAction, reason?: string) {
  const track = await TrackModel.findById(trackId);
  if (!track) throw AppError.notFound('Track not found');

  switch (action) {
    case 'approve': {
      if (track.processing?.status !== 'ready') throw AppError.badRequest("This track's audio hasn't finished processing");
      track.status = 'published';
      track.publishedAt ??= new Date();
      track.rejectionReason = undefined;
      break;
    }
    case 'reject': {
      if (!reason?.trim()) throw AppError.badRequest('Tell the artist what needs to change', { reason: 'Required' });
      track.status = 'rejected';
      track.rejectionReason = reason.trim();
      break;
    }
    case 'remove': {
      track.status = 'removed';
      track.rejectionReason = reason?.trim() || undefined;
      break;
    }
    case 'restore': {
      track.status = 'draft';
      track.rejectionReason = undefined;
      break;
    }
  }
  await track.save();
  await recountArtist(track.artist);
  clearHomeCache();
  return track;
}

export async function setUserAccess(actorId: string, userId: string, patch: { role?: 'listener' | 'artist' | 'admin'; status?: 'active' | 'suspended' }) {
  if (actorId === userId && (patch.role && patch.role !== 'admin' || patch.status === 'suspended')) {
    throw AppError.badRequest("You can't remove your own admin access or suspend yourself");
  }
  const user = await UserModel.findById(userId).select('+tokenVersion');
  if (!user) throw AppError.notFound('User not found');

  if (patch.role) user.role = patch.role;
  if (patch.status) {
    user.status = patch.status;
    // Suspending signs them out everywhere.
    if (patch.status === 'suspended') user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  }
  await user.save();

  // Giving someone the artist role creates their artist profile if they don't have one.
  if (user.role === 'artist' && !(await ArtistModel.exists({ user: user._id }))) {
    const base = user.displayName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'artist';
    const slug = (await ArtistModel.exists({ slug: base })) ? `${base}-${String(user._id).slice(-4)}` : base;
    await ArtistModel.create({ user: user._id, name: user.displayName, slug, status: 'approved' });
  }
  return user;
}
