import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import mongoose from 'mongoose';
import { ArtistModel, FollowModel, LikeModel, PlayModel, PlaylistItemModel, PlaylistModel, TrackModel, UserModel } from '../../models/index.js';
import { optionalAuth, requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { AppError } from '../../utils/AppError.js';
import { uniqueSlug } from '../../utils/slug.js';
import { ARTIST_FIELDS, PLAYABLE, toPublicArtist, tracksByIds, type LeanArtist } from './serialize.js';
import { addTrack, getOwnedPlaylist, getViewablePlaylist, refreshPlaylistTotals, toPlaylistCards, type LeanPlaylist } from './playlists.service.js';

/** Likes, follows, play reporting, the user's library and playlists. */
export const listenerRouter = Router();

const objectId = z.string().refine((v) => mongoose.isValidObjectId(v), 'Invalid id');
const page = z.object({ page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(200).default(100) });

// ── Likes ───────────────────────────────────────────────────
listenerRouter.post('/tracks/:id/like', requireAuth, async (req, res) => {
  const track = await TrackModel.exists({ _id: req.params.id, ...PLAYABLE });
  if (!track) throw AppError.notFound('Song not found');
  const result = await LikeModel.updateOne({ user: req.user!.id, track: track._id }, { $setOnInsert: { user: req.user!.id, track: track._id } }, { upsert: true });
  if (result.upsertedCount) await TrackModel.updateOne({ _id: track._id }, { $inc: { likeCount: 1 } });
  res.json({ liked: true });
});

listenerRouter.delete('/tracks/:id/like', requireAuth, async (req, res) => {
  const result = await LikeModel.deleteOne({ user: req.user!.id, track: req.params.id });
  if (result.deletedCount) await TrackModel.updateOne({ _id: req.params.id }, { $inc: { likeCount: -1 } });
  res.json({ liked: false });
});

listenerRouter.get('/me/likes', requireAuth, validate(page, 'query'), async (req, res) => {
  const { page: p, limit } = res.locals.query as z.infer<typeof page>;
  const [likes, total] = await Promise.all([
    LikeModel.find({ user: req.user!.id }).sort({ createdAt: -1 }).skip((p - 1) * limit).limit(limit).select('track createdAt').lean(),
    LikeModel.countDocuments({ user: req.user!.id }),
  ]);
  const tracks = await tracksByIds(likes.map((l) => l.track), req.user!.id);
  const likedAt = new Map(likes.map((l) => [String(l.track), l.createdAt]));
  res.json({ tracks: tracks.map((t) => ({ ...t, likedAt: likedAt.get(t.id) })), total });
});

// ── Follows ─────────────────────────────────────────────────
listenerRouter.post('/artists/:id/follow', requireAuth, async (req, res) => {
  const artist = await ArtistModel.exists({ _id: req.params.id, status: 'approved' });
  if (!artist) throw AppError.notFound('Artist not found');
  const result = await FollowModel.updateOne({ user: req.user!.id, artist: artist._id }, { $setOnInsert: { user: req.user!.id, artist: artist._id } }, { upsert: true });
  if (result.upsertedCount) await ArtistModel.updateOne({ _id: artist._id }, { $inc: { followerCount: 1 } });
  res.json({ following: true });
});

listenerRouter.delete('/artists/:id/follow', requireAuth, async (req, res) => {
  const result = await FollowModel.deleteOne({ user: req.user!.id, artist: req.params.id });
  if (result.deletedCount) await ArtistModel.updateOne({ _id: req.params.id }, { $inc: { followerCount: -1 } });
  res.json({ following: false });
});

listenerRouter.get('/me/following', requireAuth, async (req, res) => {
  const follows = await FollowModel.find({ user: req.user!.id }).sort({ createdAt: -1 }).limit(500).select('artist').lean();
  const artists = await ArtistModel.find({ _id: { $in: follows.map((f) => f.artist) }, status: 'approved' }).select(ARTIST_FIELDS).lean<LeanArtist[]>();
  const byId = new Map(artists.map((a) => [String(a._id), a]));
  res.json({ artists: follows.map((f) => byId.get(String(f.artist))).filter((a): a is LeanArtist => !!a).map((a) => toPublicArtist(a, { following: true })) });
});

// ── Plays ───────────────────────────────────────────────────
// The player reports a play once someone has listened for 30 seconds (or half of a short track).
// The same listener replaying the same track is only counted again after the track's length has passed.
const recentPlays = new Map<string, number>();
setInterval(() => {
  const cutoff = Date.now() - 30 * 60_000;
  for (const [k, at] of recentPlays) if (at < cutoff) recentPlays.delete(k);
}, 5 * 60_000).unref();

const playSchema = z.object({
  trackId: objectId,
  listenedSec: z.number().min(0).max(24 * 3600),
  source: z.enum(['album', 'playlist', 'artist', 'search', 'home', 'library', 'other']).default('other'),
});

const playLimiter = rateLimit({ windowMs: 60_000, limit: 60, standardHeaders: 'draft-8', legacyHeaders: false });

listenerRouter.post('/plays', playLimiter, optionalAuth, validate(playSchema), async (req, res) => {
  const { trackId, listenedSec, source } = res.locals.body as z.infer<typeof playSchema>;
  const track = await TrackModel.findOne({ _id: trackId, ...PLAYABLE }).select('artist durationSec').lean();
  if (!track) throw AppError.notFound('Song not found');

  const needed = Math.min(30, Math.max(1, (track.durationSec ?? 60) / 2));
  if (listenedSec < needed) {
    res.json({ counted: false });
    return;
  }

  const who = req.user?.id ?? req.ip ?? 'anon';
  const key = `${who}:${trackId}`;
  const last = recentPlays.get(key);
  if (last && Date.now() - last < Math.max(30, track.durationSec ?? 0) * 1000) {
    res.json({ counted: false });
    return;
  }
  recentPlays.set(key, Date.now());

  await Promise.all([
    PlayModel.create({ user: req.user?.id, track: track._id, artist: track.artist, listenedSec: Math.round(listenedSec), source }),
    TrackModel.updateOne({ _id: track._id }, { $inc: { playCount: 1 } }),
    ArtistModel.updateOne({ _id: track.artist }, { $inc: { totalPlays: 1 } }),
  ]);
  res.json({ counted: true });
});

listenerRouter.get('/me/recent', requireAuth, async (req, res) => {
  const rows = await PlayModel.aggregate<{ _id: mongoose.Types.ObjectId }>([
    { $match: { user: new mongoose.Types.ObjectId(req.user!.id) } },
    { $sort: { createdAt: -1 } },
    { $limit: 300 },
    { $group: { _id: '$track', last: { $first: '$createdAt' } } },
    { $sort: { last: -1 } },
    { $limit: 30 },
  ]);
  res.json({ tracks: await tracksByIds(rows.map((r) => r._id), req.user!.id) });
});

// ── Playlists ───────────────────────────────────────────────
const playlistBody = z.object({
  title: z.string().trim().min(1, 'Give your playlist a name').max(120),
  description: z.string().trim().max(1000).optional(),
  isPublic: z.boolean().optional(),
});

listenerRouter.get('/me/playlists', requireAuth, async (req, res) => {
  const pls = await PlaylistModel.find({ owner: req.user!.id }).sort({ updatedAt: -1 }).lean<LeanPlaylist[]>();
  res.json({ playlists: await toPlaylistCards(pls) });
});

listenerRouter.post('/playlists', requireAuth, validate(playlistBody.partial({ title: true })), async (req, res) => {
  const body = res.locals.body as Partial<z.infer<typeof playlistBody>>;
  const user = await UserModel.findById(req.user!.id).select('displayName').lean();
  if (!user) throw AppError.unauthorized();
  const count = await PlaylistModel.countDocuments({ owner: req.user!.id });
  const title = body.title || `My playlist #${count + 1}`;
  const p = await PlaylistModel.create({
    owner: req.user!.id,
    ownerName: user.displayName,
    title,
    slug: uniqueSlug(title),
    description: body.description,
    isPublic: body.isPublic ?? true,
    isEditorial: false,
  });
  const [card] = await toPlaylistCards([p.toObject() as unknown as LeanPlaylist]);
  res.status(201).json({ playlist: card });
});

listenerRouter.get('/playlists/:id', optionalAuth, async (req, res) => {
  const { playlist, isOwner } = await getViewablePlaylist(String(req.params.id), req.user?.id, req.user?.role);
  const items = await PlaylistItemModel.find({ playlist: playlist._id }).sort({ position: 1 }).select('track addedAt').lean();
  const tracks = await tracksByIds(items.map((i) => i.track), req.user?.id);
  const addedAt = new Map(items.map((i) => [String(i.track), (i as { addedAt?: Date }).addedAt]));
  const [card] = await toPlaylistCards([playlist]);
  res.json({ playlist: { ...card, isOwner }, tracks: tracks.map((t) => ({ ...t, addedAt: addedAt.get(t.id) })) });
});

listenerRouter.patch('/playlists/:id', requireAuth, validate(playlistBody.partial()), async (req, res) => {
  const p = await getOwnedPlaylist(String(req.params.id), req.user!.id, req.user!.role);
  p.set(res.locals.body);
  await p.save();
  const [card] = await toPlaylistCards([p.toObject() as unknown as LeanPlaylist]);
  res.json({ playlist: card });
});

listenerRouter.delete('/playlists/:id', requireAuth, async (req, res) => {
  const p = await getOwnedPlaylist(String(req.params.id), req.user!.id, req.user!.role);
  await PlaylistItemModel.deleteMany({ playlist: p._id });
  await p.deleteOne();
  res.json({ ok: true });
});

listenerRouter.post('/playlists/:id/tracks', requireAuth, validate(z.object({ trackId: objectId })), async (req, res) => {
  const p = await getOwnedPlaylist(String(req.params.id), req.user!.id, req.user!.role);
  await addTrack(p._id, res.locals.body.trackId, req.user!.id);
  await PlaylistModel.updateOne({ _id: p._id }, { $currentDate: { updatedAt: true } });
  res.status(201).json({ ok: true });
});

listenerRouter.delete('/playlists/:id/tracks/:trackId', requireAuth, async (req, res) => {
  const p = await getOwnedPlaylist(String(req.params.id), req.user!.id, req.user!.role);
  await PlaylistItemModel.deleteOne({ playlist: p._id, track: req.params.trackId });
  await refreshPlaylistTotals(p._id);
  res.json({ ok: true });
});

/** Reorder: move one track before another (or to the end when `beforeTrackId` is empty). */
listenerRouter.post(
  '/playlists/:id/reorder',
  requireAuth,
  validate(z.object({ trackId: objectId, beforeTrackId: objectId.optional() })),
  async (req, res) => {
    const p = await getOwnedPlaylist(String(req.params.id), req.user!.id, req.user!.role);
    const { trackId, beforeTrackId } = res.locals.body as { trackId: string; beforeTrackId?: string };
    const items = await PlaylistItemModel.find({ playlist: p._id }).sort({ position: 1 }).select('track').lean();
    const order = items.map((i) => String(i.track)).filter((t) => t !== trackId);
    const at = beforeTrackId ? order.indexOf(beforeTrackId) : -1;
    order.splice(at === -1 ? order.length : at, 0, trackId);
    const ops = order.map((t, i) => ({
      updateOne: { filter: { playlist: p._id, track: new mongoose.Types.ObjectId(t) }, update: { $set: { position: (i + 1) * 1000 } } },
    }));
    // The schema's custom timestamp name confuses mongoose's bulkWrite typings; the operations are plain updates.
    await PlaylistItemModel.bulkWrite(ops as unknown as Parameters<typeof PlaylistItemModel.bulkWrite>[0]);
    res.json({ ok: true });
  },
);
