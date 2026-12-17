import path from 'node:path';
import { ArtistModel, LikeModel, PlaylistItemModel, TrackModel, type ArtistDoc, type TrackDoc } from '../../models/index.js';
import { AppError } from '../../utils/AppError.js';
import { uniqueSlug } from '../../utils/slug.js';
import { moveInto, newKey, publicUrl, removeKey } from '../../services/storage.js';
import { enqueueTrack } from '../../services/processing.js';
import { clearHomeCache } from '../catalog/catalog.routes.js';
import { isSellable } from '../../services/aiPolicy.js';
import type { CreateTrackInput, UpdateTrackInput } from './studio.schemas.js';

type UploadedFile = Express.Multer.File;

/** Track as the artist sees it in the studio. */
export function studioTrackJSON(track: TrackDoc, opts: { waveform?: boolean } = {}) {
  const t = track.toJSON() as Record<string, unknown> & { audio?: Record<string, unknown> };
  const { audio, waveform, ...rest } = t;
  return {
    ...rest,
    // The artist sees the outcome and whether a scan ran, not the raw detector score.
    aiCheck: { status: track.aiCheck?.status ?? 'pending' },
    sellable: isSellable(track),
    streamUrl: publicUrl(track.audio?.streamKey),
    previewUrl: publicUrl(track.audio?.previewKey),
    originalFormat: track.audio?.originalFormat,
    originalSizeBytes: track.audio?.originalSizeBytes,
    ...(opts.waveform ? { waveform: waveform ?? [] } : {}),
  };
}

async function storeCover(file?: UploadedFile) {
  if (!file) return undefined;
  const key = newKey('images', path.extname(file.originalname));
  await moveInto(file.path, key);
  return publicUrl(key);
}

async function removeCover(url?: string | null) {
  if (url?.startsWith('/media/')) await removeKey(url.slice('/media/'.length));
}

export async function createTrack(artist: ArtistDoc, input: CreateTrackInput, files: { audio?: UploadedFile; cover?: UploadedFile }) {
  if (!files.audio) throw AppError.badRequest('Choose an audio file to upload', { audio: 'Required' });
  if (artist.status === 'suspended' || artist.status === 'rejected') throw AppError.forbidden('Your artist profile cannot upload right now');

  const ext = path.extname(files.audio.originalname);
  const originalKey = newKey('originals', ext);
  await moveInto(files.audio.path, originalKey);
  const coverUrl = await storeCover(files.cover);

  const track = await TrackModel.create({
    ...input,
    isrc: input.isrc || undefined,
    artist: artist._id,
    artistName: artist.name,
    slug: uniqueSlug(input.title),
    coverUrl,
    audio: { originalKey, originalFormat: ext.replace('.', '').toLowerCase(), originalSizeBytes: files.audio.size },
    processing: { status: 'pending' },
    status: 'draft',
  });

  enqueueTrack(track.id);
  return track;
}

export async function getOwnTrack(artist: ArtistDoc, id: string, withWaveform = false) {
  const q = TrackModel.findOne({ _id: id, artist: artist._id, status: { $ne: 'removed' } });
  if (withWaveform) q.select('+waveform');
  const track = await q;
  if (!track) throw AppError.notFound('Track not found');
  return track;
}

export async function updateTrack(artist: ArtistDoc, id: string, input: UpdateTrackInput) {
  const track = await getOwnTrack(artist, id);
  const { sale, isrc, aiDeclaration, ...details } = input;
  track.set(details);
  if (aiDeclaration && aiDeclaration !== track.aiDeclaration) {
    // A changed answer needs a fresh decision; an earlier admin review no longer applies.
    track.aiDeclaration = aiDeclaration;
    track.set('aiReview', undefined);
    track.set('aiAppeal', undefined);
  }
  if (isrc !== undefined) track.isrc = isrc || undefined;
  if (sale) track.set('sale', sale);
  // Editing a rejected track sends it back to draft so the artist can resubmit.
  if (track.status === 'rejected') {
    track.status = 'draft';
    track.rejectionReason = undefined;
  }
  await track.save();
  return track;
}

export async function replaceCover(artist: ArtistDoc, id: string, file?: UploadedFile) {
  if (!file) throw AppError.badRequest('Choose an image', { image: 'Required' });
  const track = await getOwnTrack(artist, id);
  const old = track.coverUrl;
  track.coverUrl = await storeCover(file);
  await track.save();
  await removeCover(old);
  return track;
}

export async function publishTrack(artist: ArtistDoc, id: string) {
  const track = await getOwnTrack(artist, id);
  if (track.processing?.status !== 'ready') throw AppError.badRequest('Wait until the audio has finished processing');
  if (!track.coverUrl) throw AppError.badRequest('Add cover art before publishing', { cover: 'Required' });
  if (track.status === 'published') return track;

  if (artist.status === 'approved') {
    track.status = 'published';
    track.publishedAt = new Date();
    await track.save();
    await ArtistModel.updateOne({ _id: artist._id }, { $inc: { trackCount: 1 } });
    clearHomeCache();
  } else {
    // New artists' tracks wait for an admin to approve the artist.
    track.status = 'pending_review';
    await track.save();
  }
  return track;
}

export async function unpublishTrack(artist: ArtistDoc, id: string) {
  const track = await getOwnTrack(artist, id);
  if (track.status === 'published') {
    await ArtistModel.updateOne({ _id: artist._id }, { $inc: { trackCount: -1 } });
  }
  if (track.status === 'published' || track.status === 'pending_review') {
    track.status = 'draft';
    await track.save();
  }
  return track;
}

export async function deleteTrack(artist: ArtistDoc, id: string) {
  const track = await getOwnTrack(artist, id);
  if (track.status === 'published') {
    await ArtistModel.updateOne({ _id: artist._id }, { $inc: { trackCount: -1 } });
  }
  if (track.saleCount > 0) {
    // Sold tracks keep their record and original file so past buyers can still download.
    track.status = 'removed';
    await track.save();
    return;
  }
  await Promise.all([
    removeKey(track.audio?.originalKey),
    removeKey(track.audio?.streamKey),
    removeKey(track.audio?.previewKey),
    removeCover(track.coverUrl),
    LikeModel.deleteMany({ track: track._id }),
    PlaylistItemModel.deleteMany({ track: track._id }),
  ]);
  await track.deleteOne();
}

/** The artist asks an admin to listen again after the song was flagged as AI or is waiting. */
export async function requestAiReview(artist: ArtistDoc, id: string, message?: string) {
  const track = await getOwnTrack(artist, id);
  if (track.aiStatus === 'cleared') throw AppError.badRequest('This track is already cleared for sale');
  if (track.aiReview?.decision === 'ai' && track.aiAppeal?.requestedAt && track.aiReview.at && track.aiAppeal.requestedAt > track.aiReview.at) {
    throw AppError.badRequest('A review is already waiting');
  }
  track.set('aiAppeal', { requestedAt: new Date(), message: message || undefined });
  await track.save();
  return track;
}

export async function reprocessTrack(artist: ArtistDoc, id: string) {
  const track = await getOwnTrack(artist, id);
  if (track.processing?.status === 'processing') return track;
  track.set('processing', { status: 'pending' });
  await track.save();
  enqueueTrack(track.id);
  return track;
}

export async function overview(artist: ArtistDoc) {
  const [byStatus, totals, recent] = await Promise.all([
    TrackModel.aggregate<{ _id: string; n: number }>([{ $match: { artist: artist._id } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
    TrackModel.aggregate<{ plays: number; likes: number; sales: number }>([
      { $match: { artist: artist._id, status: { $ne: 'removed' } } },
      { $group: { _id: null, plays: { $sum: '$playCount' }, likes: { $sum: '$likeCount' }, sales: { $sum: '$saleCount' } } },
    ]),
    TrackModel.find({ artist: artist._id, status: { $ne: 'removed' } }).sort({ createdAt: -1 }).limit(5),
  ]);
  const counts = Object.fromEntries(byStatus.map((s) => [s._id, s.n]));
  return {
    artist: artist.toJSON(),
    counts: {
      total: byStatus.filter((s) => s._id !== 'removed').reduce((a, s) => a + s.n, 0),
      published: counts.published ?? 0,
      draft: counts.draft ?? 0,
      pendingReview: counts.pending_review ?? 0,
      rejected: counts.rejected ?? 0,
    },
    totals: { plays: totals[0]?.plays ?? 0, likes: totals[0]?.likes ?? 0, sales: totals[0]?.sales ?? 0, followers: artist.followerCount },
    recentTracks: recent.map((t) => studioTrackJSON(t)),
  };
}
