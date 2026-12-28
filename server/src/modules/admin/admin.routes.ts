import { Router } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import { ArtistModel, GenreModel, HomeSectionModel, PlayModel, PlaylistModel, TrackModel, UserModel, LikeModel } from '../../models/index.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { AppError } from '../../utils/AppError.js';
import { slugify } from '../../utils/slug.js';
import { publicUrl, STORAGE_ROOT } from '../../services/storage.js';
import { statfs } from 'node:fs/promises';
import { clearHomeCache } from '../catalog/catalog.routes.js';
import { toPlaylistCards, type LeanPlaylist } from '../catalog/playlists.service.js';
import { setArtistStatus, setTrackStatus, setUserAccess } from './admin.service.js';
import { enqueueAiScan } from '../../services/processing.js';
import { activeDetector } from '../../services/aiDetect.js';

/** Songs an admin has to listen to: needs_review, or flagged as AI and the artist asked for a second look. */
const AI_REVIEW_FILTER = {
  'processing.status': 'ready',
  status: { $ne: 'removed' },
  $or: [{ aiStatus: 'needs_review' }, { aiStatus: 'ai', 'aiAppeal.requestedAt': { $exists: true } }],
};

/** Everything under /api/admin requires an admin account. */
export const adminRouter = Router();
adminRouter.use(requireAuth, requireRole('admin'));

const rx = (q: string) => new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
const objectId = z.string().refine((v) => mongoose.isValidObjectId(v), 'Invalid id');
const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.string().trim().max(40).optional(),
  role: z.enum(['listener', 'artist', 'admin']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
type ListQuery = z.infer<typeof listQuery>;

// ── Overview ────────────────────────────────────────────────
adminRouter.get('/stats', async (_req, res) => {
  const since7 = new Date(Date.now() - 7 * 864e5);
  const since30 = new Date(Date.now() - 30 * 864e5);
  const [users, newUsers, artistsByStatus, tracksByStatus, plays7, plays30, likes, playsByDay, aiReview] = await Promise.all([
    UserModel.estimatedDocumentCount(),
    UserModel.countDocuments({ createdAt: { $gte: since7 } }),
    ArtistModel.aggregate<{ _id: string; n: number }>([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
    TrackModel.aggregate<{ _id: string; n: number }>([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
    PlayModel.countDocuments({ createdAt: { $gte: since7 } }),
    PlayModel.countDocuments({ createdAt: { $gte: since30 } }),
    LikeModel.estimatedDocumentCount(),
    PlayModel.aggregate<{ _id: string; n: number }>([
      { $match: { createdAt: { $gte: since30 } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, n: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    TrackModel.countDocuments(AI_REVIEW_FILTER),
  ]);
  const toMap = (rows: Array<{ _id: string; n: number }>) => Object.fromEntries(rows.map((r) => [r._id, r.n]));
  res.json({
    users,
    newUsers,
    artists: toMap(artistsByStatus),
    tracks: toMap(tracksByStatus),
    plays7,
    plays30,
    likes,
    playsByDay: playsByDay.map((d) => ({ date: d._id, plays: d.n })),
    aiReview,
    aiDetector: activeDetector()?.name ?? null,
    disk: await statfs(STORAGE_ROOT)
      .then((d) => ({ totalBytes: d.blocks * d.bsize, freeBytes: d.bavail * d.bsize }))
      .catch(() => null),
  });
});

// ── Artists ─────────────────────────────────────────────────
adminRouter.get('/artists', validate(listQuery, 'query'), async (_req, res) => {
  const { q, status, page, limit } = res.locals.query as ListQuery;
  const filter: Record<string, unknown> = {};
  if (status) filter.status = status;
  if (q) filter.name = rx(q);
  const [rows, total] = await Promise.all([
    ArtistModel.find(filter).sort({ status: 1, createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate('user', 'email displayName').lean(),
    ArtistModel.countDocuments(filter),
  ]);
  // How many tracks each artist has waiting, so reviewers know what approving will publish.
  const waiting = await TrackModel.aggregate<{ _id: mongoose.Types.ObjectId; n: number }>([
    { $match: { artist: { $in: rows.map((r) => r._id) }, status: 'pending_review' } },
    { $group: { _id: '$artist', n: { $sum: 1 } } },
  ]);
  const waitingBy = new Map(waiting.map((w) => [String(w._id), w.n]));
  res.json({
    artists: rows.map(({ _id, __v, user, ...a }) => ({
      id: String(_id),
      ...a,
      user: (() => {
        const u = user as unknown as { _id?: unknown; email?: string; displayName?: string } | null;
        return u?.email ? { id: String(u._id), email: u.email, displayName: u.displayName } : null;
      })(),
      waitingTracks: waitingBy.get(String(_id)) ?? 0,
    })),
    total,
  });
});

adminRouter.post('/artists/:id/:action', async (req, res) => {
  const action = z.enum(['approve', 'reject', 'suspend', 'reinstate']).safeParse(req.params.action);
  if (!action.success) throw AppError.notFound();
  const artist = await setArtistStatus(String(req.params.id), action.data);
  res.json({ artist: artist.toJSON() });
});

adminRouter.patch('/artists/:id', validate(z.object({ verified: z.boolean() })), async (req, res) => {
  const artist = await ArtistModel.findByIdAndUpdate(req.params.id, { $set: res.locals.body }, { new: true });
  if (!artist) throw AppError.notFound('Artist not found');
  res.json({ artist: artist.toJSON() });
});

// ── Tracks ──────────────────────────────────────────────────
adminRouter.get('/tracks', validate(listQuery, 'query'), async (_req, res) => {
  const { q, status, page, limit } = res.locals.query as ListQuery;
  const filter: Record<string, unknown> = {};
  if (status === 'processing_failed') filter['processing.status'] = 'failed';
  else if (status === 'ai_review') Object.assign(filter, AI_REVIEW_FILTER);
  else if (status) filter.status = status;
  if (q) filter.$and = [{ $or: [{ title: rx(q) }, { artistName: rx(q) }] }];
  const [rows, total] = await Promise.all([
    TrackModel.find(filter).select('+processing.detail').sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    TrackModel.countDocuments(filter),
  ]);
  res.json({
    tracks: rows.map((t) => ({
      id: String(t._id),
      title: t.title,
      artist: { id: String(t.artist), name: t.artistName },
      featuredArtists: t.featuredArtists ?? [],
      coverUrl: t.coverUrl,
      genres: t.genres,
      explicit: t.explicit,
      durationSec: t.durationSec,
      status: t.status,
      rejectionReason: t.rejectionReason,
      processing: t.processing,
      streamUrl: publicUrl(t.audio?.streamKey),
      originalFormat: t.audio?.originalFormat,
      originalSizeBytes: t.audio?.originalSizeBytes,
      playCount: t.playCount,
      likeCount: t.likeCount,
      sale: t.sale,
      aiDeclaration: t.aiDeclaration,
      aiStatus: t.aiStatus,
      aiCheck: t.aiCheck,
      aiReview: t.aiReview ? { decision: t.aiReview.decision, note: t.aiReview.note, at: t.aiReview.at } : undefined,
      aiAppeal: t.aiAppeal?.requestedAt ? t.aiAppeal : undefined,
      createdAt: t.createdAt,
      publishedAt: t.publishedAt,
    })),
    total,
  });
});

/** Final say on whether a song is human-made (sellable) or AI-generated. */
adminRouter.post(
  '/tracks/:id/ai',
  validate(z.object({ decision: z.enum(['human', 'ai']), note: z.string().trim().max(500).optional() })),
  async (req, res) => {
    const track = await TrackModel.findById(req.params.id);
    if (!track) throw AppError.notFound('Track not found');
    const { decision, note } = res.locals.body as { decision: 'human' | 'ai'; note?: string };
    track.set('aiReview', { decision, note: note || undefined, by: req.user!.id, at: new Date() });
    track.set('aiAppeal', undefined);
    await track.save();
    clearHomeCache();
    res.json({ track: { id: track.id, aiStatus: track.aiStatus } });
  },
);

adminRouter.post('/tracks/:id/ai-scan', async (req, res) => {
  if (!activeDetector()) throw AppError.badRequest('No AI detector is set up. Add your Sightengine keys to server/.env.');
  const track = await TrackModel.findById(req.params.id);
  if (!track) throw AppError.notFound('Track not found');
  if (track.processing?.status !== 'ready') throw AppError.badRequest("The audio hasn't finished processing");
  track.set('aiCheck', { status: 'pending' });
  await track.save();
  enqueueAiScan(track.id);
  res.json({ ok: true });
});

adminRouter.post(
  '/tracks/:id/:action',
  validate(z.object({ reason: z.string().trim().max(500).optional() }).default({})),
  async (req, res) => {
    const action = z.enum(['approve', 'reject', 'remove', 'restore']).safeParse(req.params.action);
    if (!action.success) throw AppError.notFound();
    const track = await setTrackStatus(String(req.params.id), action.data, res.locals.body?.reason);
    res.json({ track: { id: track.id, status: track.status, rejectionReason: track.rejectionReason } });
  },
);

// ── Users ───────────────────────────────────────────────────
adminRouter.get('/users', validate(listQuery, 'query'), async (_req, res) => {
  const { q, role, status, page, limit } = res.locals.query as ListQuery;
  const filter: Record<string, unknown> = {};
  if (role) filter.role = role;
  if (status) filter.status = status;
  if (q) filter.$or = [{ email: rx(q) }, { displayName: rx(q) }, { username: rx(q) }];
  const [rows, total] = await Promise.all([
    UserModel.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    UserModel.countDocuments(filter),
  ]);
  res.json({ users: rows.map((u) => u.toJSON()), total });
});

adminRouter.patch(
  '/users/:id',
  validate(z.object({ role: z.enum(['listener', 'artist', 'admin']).optional(), status: z.enum(['active', 'suspended']).optional() })),
  async (req, res) => {
    const user = await setUserAccess(req.user!.id, String(req.params.id), res.locals.body);
    res.json({ user: user.toJSON() });
  },
);

// ── Genres ──────────────────────────────────────────────────
const genreBody = z.object({
  name: z.string().trim().min(1, 'Add a name').max(40),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a hex color like #ff6b3d'),
  active: z.boolean().default(true),
});

adminRouter.get('/genres', async (_req, res) => {
  const genres = await GenreModel.find().sort({ order: 1 });
  const counts = await TrackModel.aggregate<{ _id: string; n: number }>([{ $match: { status: 'published' } }, { $unwind: '$genres' }, { $group: { _id: '$genres', n: { $sum: 1 } } }]);
  const bySlug = new Map(counts.map((c) => [c._id, c.n]));
  res.json({ genres: genres.map((g) => ({ ...g.toJSON(), trackCount: bySlug.get(g.slug) ?? 0 })) });
});

adminRouter.post('/genres', validate(genreBody), async (_req, res) => {
  const body = res.locals.body as z.infer<typeof genreBody>;
  const last = await GenreModel.findOne().sort({ order: -1 }).select('order').lean();
  const genre = await GenreModel.create({ ...body, slug: slugify(body.name), order: (last?.order ?? 0) + 1 });
  res.status(201).json({ genre: genre.toJSON() });
});

adminRouter.patch('/genres/:id', validate(genreBody.partial()), async (req, res) => {
  // The slug never changes, so tracks tagged with this genre stay linked when it's renamed.
  const genre = await GenreModel.findByIdAndUpdate(req.params.id, { $set: res.locals.body }, { new: true, runValidators: true });
  if (!genre) throw AppError.notFound('Genre not found');
  res.json({ genre: genre.toJSON() });
});

adminRouter.post('/genres/reorder', validate(z.object({ ids: z.array(objectId).max(200) })), async (_req, res) => {
  const { ids } = res.locals.body as { ids: string[] };
  await GenreModel.bulkWrite(ids.map((id, i) => ({ updateOne: { filter: { _id: id }, update: { $set: { order: i } } } })));
  res.json({ ok: true });
});

adminRouter.delete('/genres/:id', async (req, res) => {
  const genre = await GenreModel.findById(req.params.id);
  if (!genre) throw AppError.notFound('Genre not found');
  const used = await TrackModel.countDocuments({ genres: genre.slug });
  if (used) throw AppError.badRequest(`${used} tracks use this genre. Hide it instead of deleting it.`);
  await genre.deleteOne();
  res.json({ ok: true });
});

// ── Home page sections (CMS) ────────────────────────────────
const sectionBody = z
  .object({
    title: z.string().trim().min(1, 'Add a title').max(80),
    subtitle: z.string().trim().max(160).optional(),
    kind: z.enum(['tracks', 'albums', 'playlists', 'artists']),
    source: z.enum(['manual', 'new_releases', 'trending', 'popular_artists', 'editorial_playlists']),
    items: z.array(objectId).max(50).default([]),
    limit: z.number().int().min(1).max(50).default(12),
    active: z.boolean().default(true),
  })
  .refine(
    (s) =>
      s.source === 'manual' ||
      (s.kind === 'tracks' && ['new_releases', 'trending'].includes(s.source)) ||
      (s.kind === 'artists' && s.source === 'popular_artists') ||
      (s.kind === 'playlists' && s.source === 'editorial_playlists'),
    { path: ['source'], message: "That source doesn't fit this kind of row" },
  );

adminRouter.get('/home-sections', async (_req, res) => {
  const sections = await HomeSectionModel.find().sort({ order: 1 }).lean();
  // Names for hand-picked items so the editor can show them.
  const ids = sections.flatMap((s) => s.items);
  const [tracks, artists, playlists] = await Promise.all([
    TrackModel.find({ _id: { $in: ids } }).select('title artistName coverUrl').lean(),
    ArtistModel.find({ _id: { $in: ids } }).select('name avatarUrl').lean(),
    PlaylistModel.find({ _id: { $in: ids } }).select('title ownerName coverUrl').lean(),
  ]);
  const label = new Map<string, { id: string; label: string; sublabel?: string; image?: string }>();
  tracks.forEach((t) => label.set(String(t._id), { id: String(t._id), label: t.title, sublabel: t.artistName, image: t.coverUrl ?? undefined }));
  artists.forEach((a) => label.set(String(a._id), { id: String(a._id), label: a.name, image: a.avatarUrl ?? undefined }));
  playlists.forEach((p) => label.set(String(p._id), { id: String(p._id), label: p.title, sublabel: p.ownerName, image: p.coverUrl ?? undefined }));
  res.json({
    sections: sections.map(({ _id, __v, items, ...s }) => ({
      id: String(_id),
      ...s,
      items: items.map((i) => label.get(String(i)) ?? { id: String(i), label: 'Item no longer available' }),
    })),
  });
});

adminRouter.post('/home-sections', validate(sectionBody), async (_req, res) => {
  const last = await HomeSectionModel.findOne().sort({ order: -1 }).select('order').lean();
  const section = await HomeSectionModel.create({ ...res.locals.body, order: (last?.order ?? 0) + 10 });
  clearHomeCache();
  res.status(201).json({ section: section.toJSON() });
});

adminRouter.put('/home-sections/:id', validate(sectionBody), async (req, res) => {
  const section = await HomeSectionModel.findByIdAndUpdate(req.params.id, { $set: res.locals.body }, { new: true });
  if (!section) throw AppError.notFound('Section not found');
  clearHomeCache();
  res.json({ section: section.toJSON() });
});

adminRouter.post('/home-sections/reorder', validate(z.object({ ids: z.array(objectId).max(100) })), async (_req, res) => {
  const { ids } = res.locals.body as { ids: string[] };
  await HomeSectionModel.bulkWrite(ids.map((id, i) => ({ updateOne: { filter: { _id: id }, update: { $set: { order: (i + 1) * 10 } } } })));
  clearHomeCache();
  res.json({ ok: true });
});

adminRouter.delete('/home-sections/:id', async (req, res) => {
  await HomeSectionModel.deleteOne({ _id: req.params.id });
  clearHomeCache();
  res.json({ ok: true });
});

// ── Playlists (editorial curation) ──────────────────────────
adminRouter.get('/playlists', validate(listQuery, 'query'), async (_req, res) => {
  const { q, status, page, limit } = res.locals.query as ListQuery;
  const filter: Record<string, unknown> = {};
  if (status === 'editorial') filter.isEditorial = true;
  if (q) filter.title = rx(q);
  const [rows, total] = await Promise.all([
    PlaylistModel.find(filter).sort({ isEditorial: -1, updatedAt: -1 }).skip((page - 1) * limit).limit(limit).lean<LeanPlaylist[]>(),
    PlaylistModel.countDocuments(filter),
  ]);
  res.json({ playlists: await toPlaylistCards(rows), total });
});

adminRouter.patch('/playlists/:id', validate(z.object({ isEditorial: z.boolean() })), async (req, res) => {
  const p = await PlaylistModel.findByIdAndUpdate(req.params.id, { $set: res.locals.body }, { new: true });
  if (!p) throw AppError.notFound('Playlist not found');
  clearHomeCache();
  res.json({ ok: true });
});
