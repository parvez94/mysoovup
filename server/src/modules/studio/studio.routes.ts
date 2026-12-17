import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { ArtistModel, TrackModel, type ArtistDoc } from '../../models/index.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { imageUpload, trackUpload } from '../../middleware/upload.js';
import { AppError } from '../../utils/AppError.js';
import { moveInto, newKey, publicUrl, removeKey } from '../../services/storage.js';
import { aiAppealSchema, createTrackSchema, listTracksQuery, updateTrackSchema } from './studio.schemas.js';
import * as studio from './studio.service.js';
import path from 'node:path';

export const studioRouter = Router();

/** Loads the signed-in user's artist profile into res.locals.artist. */
const loadArtist: RequestHandler = async (req, res, next) => {
  const artist = await ArtistModel.findOne({ user: req.user!.id });
  if (!artist) return next(AppError.forbidden('This account has no artist profile'));
  res.locals.artist = artist;
  next();
};

studioRouter.use(requireAuth, requireRole('artist'), loadArtist);

const artistOf = (res: Parameters<RequestHandler>[1]) => res.locals.artist as ArtistDoc;
const idParam = (req: { params: Record<string, unknown> }) => String(req.params.id);

// ── Overview ────────────────────────────────────────────────
studioRouter.get('/overview', async (_req, res) => {
  res.json(await studio.overview(artistOf(res)));
});

// ── Profile ─────────────────────────────────────────────────
const profileSchema = z.object({
  name: z.string().trim().min(1, 'Add your artist name').max(100).optional(),
  bio: z.string().max(4000).optional(),
  country: z.string().trim().max(60).optional(),
  genres: z.array(z.string().trim().toLowerCase()).max(5).optional(),
  links: z
    .object({
      website: z.string().url().or(z.literal('')).optional(),
      instagram: z.string().max(200).optional(),
      youtube: z.string().max(200).optional(),
      tiktok: z.string().max(200).optional(),
      x: z.string().max(200).optional(),
    })
    .optional(),
});

studioRouter.patch('/profile', validate(profileSchema), async (_req, res) => {
  const artist = artistOf(res);
  const input = res.locals.body as z.infer<typeof profileSchema>;
  const nameChanged = input.name && input.name !== artist.name;
  artist.set(input);
  await artist.save();
  if (nameChanged) {
    // Keep the denormalized artist name on tracks in sync.
    await TrackModel.updateMany({ artist: artist._id }, { $set: { artistName: artist.name } });
  }
  res.json({ artist: artist.toJSON() });
});

studioRouter.post('/profile/:field', imageUpload, async (req, res) => {
  const field = req.params.field;
  if (field !== 'avatar' && field !== 'banner') throw AppError.notFound();
  if (!req.file) throw AppError.badRequest('Choose an image', { image: 'Required' });
  const artist = artistOf(res);
  const key = newKey('images', path.extname(req.file.originalname));
  await moveInto(req.file.path, key);
  const prop = field === 'avatar' ? 'avatarUrl' : 'bannerUrl';
  const old = artist[prop];
  artist[prop] = publicUrl(key);
  await artist.save();
  if (old?.startsWith('/media/')) await removeKey(old.slice(7));
  res.json({ artist: artist.toJSON() });
});

// ── Tracks ──────────────────────────────────────────────────
studioRouter.get('/tracks', validate(listTracksQuery, 'query'), async (_req, res) => {
  const { status, q, page, limit } = res.locals.query as z.infer<typeof listTracksQuery>;
  const filter: Record<string, unknown> = { artist: artistOf(res)._id };
  filter.status = status ?? { $ne: 'removed' };
  if (q) filter.title = { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };

  const [items, total] = await Promise.all([
    TrackModel.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    TrackModel.countDocuments(filter),
  ]);
  res.json({ tracks: items.map((t) => studio.studioTrackJSON(t)), total, page, limit });
});

studioRouter.post('/tracks', trackUpload, validate(createTrackSchema), async (req, res) => {
  const files = req.files as Record<string, Express.Multer.File[]> | undefined;
  const track = await studio.createTrack(artistOf(res), res.locals.body, { audio: files?.audio?.[0], cover: files?.cover?.[0] });
  res.status(201).json({ track: studio.studioTrackJSON(track) });
});

studioRouter.get('/tracks/:id', async (req, res) => {
  const track = await studio.getOwnTrack(artistOf(res), idParam(req), true);
  res.json({ track: studio.studioTrackJSON(track, { waveform: true }) });
});

studioRouter.patch('/tracks/:id', validate(updateTrackSchema), async (req, res) => {
  const track = await studio.updateTrack(artistOf(res), idParam(req), res.locals.body);
  res.json({ track: studio.studioTrackJSON(track) });
});

studioRouter.post('/tracks/:id/cover', imageUpload, async (req, res) => {
  const track = await studio.replaceCover(artistOf(res), idParam(req), req.file);
  res.json({ track: studio.studioTrackJSON(track) });
});

studioRouter.post('/tracks/:id/publish', async (req, res) => {
  const track = await studio.publishTrack(artistOf(res), idParam(req));
  res.json({ track: studio.studioTrackJSON(track) });
});

studioRouter.post('/tracks/:id/unpublish', async (req, res) => {
  const track = await studio.unpublishTrack(artistOf(res), idParam(req));
  res.json({ track: studio.studioTrackJSON(track) });
});

studioRouter.post('/tracks/:id/ai-review', validate(aiAppealSchema), async (req, res) => {
  const track = await studio.requestAiReview(artistOf(res), idParam(req), res.locals.body?.message);
  res.json({ track: studio.studioTrackJSON(track) });
});

studioRouter.post('/tracks/:id/reprocess', async (req, res) => {
  const track = await studio.reprocessTrack(artistOf(res), idParam(req));
  res.json({ track: studio.studioTrackJSON(track) });
});

studioRouter.delete('/tracks/:id', async (req, res) => {
  await studio.deleteTrack(artistOf(res), idParam(req));
  res.json({ ok: true });
});
