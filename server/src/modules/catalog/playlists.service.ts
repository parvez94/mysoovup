import type { Types } from 'mongoose';
import { PlaylistItemModel, PlaylistModel, TrackModel } from '../../models/index.js';
import { AppError } from '../../utils/AppError.js';
import { PLAYABLE } from './serialize.js';

type LeanPlaylist = {
  _id: Types.ObjectId;
  owner: Types.ObjectId;
  ownerName: string;
  title: string;
  slug: string;
  description?: string;
  coverUrl?: string;
  isPublic: boolean;
  isEditorial: boolean;
  trackCount: number;
  durationSec: number;
  updatedAt?: Date;
};

/** Playlist card data, including up to 4 track covers for a mosaic when the playlist has no cover of its own. */
export async function toPlaylistCards(playlists: LeanPlaylist[]) {
  if (!playlists.length) return [];
  const needMosaic = playlists.filter((p) => !p.coverUrl).map((p) => p._id);
  const items = needMosaic.length
    ? await PlaylistItemModel.aggregate<{ _id: Types.ObjectId; tracks: Types.ObjectId[] }>([
        { $match: { playlist: { $in: needMosaic } } },
        { $sort: { position: 1 } },
        { $group: { _id: '$playlist', tracks: { $push: '$track' } } },
        { $project: { tracks: { $slice: ['$tracks', 8] } } },
      ])
    : [];
  const trackIds = items.flatMap((i) => i.tracks);
  const covers = trackIds.length ? await TrackModel.find({ _id: { $in: trackIds }, coverUrl: { $exists: true } }).select('coverUrl').lean() : [];
  const coverById = new Map(covers.map((c) => [String(c._id), c.coverUrl!]));
  const mosaicByPlaylist = new Map(
    items.map((i) => [String(i._id), [...new Set(i.tracks.map((t) => coverById.get(String(t))).filter((c): c is string => !!c))].slice(0, 4)]),
  );

  return playlists.map((p) => ({
    id: String(p._id),
    title: p.title,
    slug: p.slug,
    description: p.description,
    coverUrl: p.coverUrl,
    mosaic: p.coverUrl ? [] : (mosaicByPlaylist.get(String(p._id)) ?? []),
    owner: { id: String(p.owner), name: p.ownerName },
    isPublic: p.isPublic,
    isEditorial: p.isEditorial,
    trackCount: p.trackCount,
    durationSec: p.durationSec,
    updatedAt: p.updatedAt,
  }));
}

export async function getViewablePlaylist(id: string, userId?: string, role?: string) {
  const p = await PlaylistModel.findById(id).lean<LeanPlaylist>();
  if (!p) throw AppError.notFound('Playlist not found');
  const isOwner = userId && String(p.owner) === userId;
  if (!p.isPublic && !isOwner && role !== 'admin') throw AppError.notFound('Playlist not found');
  return { playlist: p, isOwner: !!isOwner };
}

export async function getOwnedPlaylist(id: string, userId: string, role?: string) {
  const p = await PlaylistModel.findById(id);
  if (!p) throw AppError.notFound('Playlist not found');
  if (String(p.owner) !== userId && role !== 'admin') throw AppError.forbidden("You can't edit this playlist");
  return p;
}

/** Recomputes the playlist's track count and total length after a change. */
export async function refreshPlaylistTotals(playlistId: Types.ObjectId | string) {
  const items = await PlaylistItemModel.find({ playlist: playlistId }).select('track').lean();
  const tracks = await TrackModel.find({ _id: { $in: items.map((i) => i.track) }, ...PLAYABLE }).select('durationSec').lean();
  await PlaylistModel.updateOne(
    { _id: playlistId },
    { $set: { trackCount: items.length, durationSec: tracks.reduce((a, t) => a + (t.durationSec ?? 0), 0) } },
  );
}

export async function addTrack(playlistId: Types.ObjectId, trackId: string, userId: string) {
  const track = await TrackModel.exists({ _id: trackId, ...PLAYABLE });
  if (!track) throw AppError.notFound('Track not found');
  const last = await PlaylistItemModel.findOne({ playlist: playlistId }).sort({ position: -1 }).select('position').lean();
  try {
    await PlaylistItemModel.create({ playlist: playlistId, track: trackId, position: (last?.position ?? 0) + 1000, addedBy: userId });
  } catch (err) {
    if ((err as { code?: number }).code === 11000) throw AppError.conflict('This song is already in the playlist');
    throw err;
  }
  await refreshPlaylistTotals(playlistId);
}

export type { LeanPlaylist };
