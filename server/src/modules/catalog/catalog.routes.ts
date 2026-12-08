import { Router } from 'express';
import { z } from 'zod';
import { ArtistModel, GenreModel, HomeSectionModel, PlaylistModel, TrackModel } from '../../models/index.js';
import { PlayModel } from '../../models/index.js';
import { optionalAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { AppError } from '../../utils/AppError.js';
import { ARTIST_FIELDS, PLAYABLE, TRACK_FIELDS, findTracks, isFollowing, toPublicArtist, toPublicTracks, tracksByIds, type LeanArtist, type LeanTrack } from './serialize.js';
import { toPlaylistCards, type LeanPlaylist } from './playlists.service.js';

/** Public browse endpoints for the listener app. Signed-in users also get `liked` / `following` flags. */
export const catalogRouter = Router();
catalogRouter.use(optionalAuth);

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ── Genres ──────────────────────────────────────────────────
catalogRouter.get('/genres', async (_req, res) => {
  const genres = await GenreModel.find({ active: true }).sort({ order: 1 }).lean();
  res.set('Cache-Control', 'public, max-age=300');
  res.json({ genres: genres.map(({ _id, __v, ...g }) => ({ id: String(_id), ...g })) });
});

catalogRouter.get('/genres/:slug', async (req, res) => {
  const genre = await GenreModel.findOne({ slug: req.params.slug, active: true }).lean();
  if (!genre) throw AppError.notFound('Genre not found');
  const uid = req.user?.id;
  const [popular, latest, artists] = await Promise.all([
    findTracks({ genres: genre.slug }, { playCount: -1 }, 20, uid),
    findTracks({ genres: genre.slug }, { publishedAt: -1 }, 20, uid),
    ArtistModel.find({ status: 'approved', trackCount: { $gt: 0 }, genres: genre.slug }).select(ARTIST_FIELDS).sort({ totalPlays: -1 }).limit(12).lean<LeanArtist[]>(),
  ]);
  const { _id, __v, ...g } = genre;
  res.json({ genre: { id: String(_id), ...g }, popular, latest, artists: artists.map((a) => toPublicArtist(a)) });
});

// ── Home feed ───────────────────────────────────────────────
// Sections are shared by everyone, so they are cached briefly; liked flags are added per request.
let homeCache: { at: number; data: Array<{ id: string; title: string; subtitle?: string; kind: string; ids: string[]; cards?: unknown[] }> } | null = null;
const HOME_TTL_MS = 60_000;

async function trendingTrackIds(limit: number) {
  const since = new Date(Date.now() - 7 * 24 * 3600 * 1000);
  const rows = await PlayModel.aggregate<{ _id: string }>([
    { $match: { createdAt: { $gte: since } } },
    { $group: { _id: '$track', n: { $sum: 1 } } },
    { $sort: { n: -1 } },
    { $limit: limit * 2 },
  ]);
  const ids = rows.map((r) => String(r._id));
  if (ids.length >= limit) return ids;
  // Not enough recent plays yet: top up with all-time popular tracks.
  const extra = await TrackModel.find({ ...PLAYABLE, _id: { $nin: ids } }).sort({ playCount: -1, publishedAt: -1 }).limit(limit).select('_id').lean();
  return [...ids, ...extra.map((t) => String(t._id))];
}

async function buildHome() {
  const sections = await HomeSectionModel.find({ active: true }).sort({ order: 1 }).lean();
  const out: NonNullable<typeof homeCache>['data'] = [];

  for (const s of sections) {
    const limit = s.limit ?? 12;
    let ids: string[] = [];
    let cards: unknown[] | undefined;

    if (s.kind === 'tracks') {
      if (s.source === 'new_releases') ids = (await TrackModel.find(PLAYABLE).sort({ publishedAt: -1 }).limit(limit).select('_id').lean()).map((t) => String(t._id));
      else if (s.source === 'trending') ids = (await trendingTrackIds(limit)).slice(0, limit);
      else ids = s.items.map(String);
    } else if (s.kind === 'artists') {
      const filter = s.source === 'manual' ? { _id: { $in: s.items } } : { status: 'approved', trackCount: { $gt: 0 } };
      const artists = await ArtistModel.find(filter).select(ARTIST_FIELDS).sort({ totalPlays: -1, followerCount: -1 }).limit(limit).lean<LeanArtist[]>();
      cards = artists.map((a) => toPublicArtist(a));
    } else if (s.kind === 'playlists') {
      const filter = s.source === 'manual' ? { _id: { $in: s.items }, isPublic: true } : { isEditorial: true, isPublic: true, trackCount: { $gt: 0 } };
      const pls = await PlaylistModel.find(filter).sort({ updatedAt: -1 }).limit(limit).lean<LeanPlaylist[]>();
      cards = await toPlaylistCards(pls);
    }

    if (ids.length || cards?.length) out.push({ id: String(s._id), title: s.title, subtitle: s.subtitle ?? undefined, kind: s.kind, ids, cards });
  }
  return out;
}

export function clearHomeCache() {
  homeCache = null;
}

catalogRouter.get('/home', async (req, res) => {
  if (!homeCache || Date.now() - homeCache.at > HOME_TTL_MS) homeCache = { at: Date.now(), data: await buildHome() };
  const sections = await Promise.all(
    homeCache.data.map(async (s) => ({
      id: s.id,
      title: s.title,
      subtitle: s.subtitle,
      kind: s.kind,
      items: s.kind === 'tracks' ? await tracksByIds(s.ids, req.user?.id) : s.cards,
    })),
  );
  res.json({ sections: sections.filter((s) => s.items?.length) });
});

// ── Tracks ──────────────────────────────────────────────────
catalogRouter.get('/tracks/:id', async (req, res) => {
  const t = await TrackModel.findOne({ _id: req.params.id, ...PLAYABLE }).select(`${TRACK_FIELDS} lyrics credits releaseDate`).lean<LeanTrack & { lyrics?: string; credits?: unknown[]; releaseDate?: Date }>();
  if (!t) throw AppError.notFound('Song not found');
  const [track] = await toPublicTracks([t], req.user?.id);
  res.json({ track: { ...track, lyrics: t.lyrics, credits: t.credits ?? [], releaseDate: t.releaseDate } });
});

// ── Artists ─────────────────────────────────────────────────
catalogRouter.get('/artists/:slug', async (req, res) => {
  const a = await ArtistModel.findOne({ slug: req.params.slug, status: 'approved' }).select(ARTIST_FIELDS).lean<LeanArtist>();
  if (!a) throw AppError.notFound('Artist not found');
  const uid = req.user?.id;
  const [popular, latest, following] = await Promise.all([
    findTracks({ artist: a._id }, { playCount: -1, publishedAt: -1 }, 10, uid),
    findTracks({ artist: a._id }, { publishedAt: -1 }, 50, uid),
    isFollowing(uid, a._id),
  ]);
  res.json({ artist: toPublicArtist(a, following === undefined ? {} : { following }), popular, latest });
});

// ── Search ──────────────────────────────────────────────────
const searchQuery = z.object({ q: z.string().trim().min(1).max(100), limit: z.coerce.number().int().min(1).max(50).default(20) });

catalogRouter.get('/search', validate(searchQuery, 'query'), async (req, res) => {
  const { q, limit } = res.locals.query as z.infer<typeof searchQuery>;
  const uid = req.user?.id;
  // Word-start match: "gulf" finds "Gulf Breeze", "bree" finds "Gulf Breeze" too.
  const rx = new RegExp(`(^|\\s|\\b)${escapeRegex(q)}`, 'i');

  const [tracks, artists, playlists] = await Promise.all([
    findTracks({ $or: [{ title: rx }, { artistName: rx }, { featuredArtists: rx }, { albumTitle: rx }] }, { playCount: -1 }, limit, uid),
    ArtistModel.find({ status: 'approved', name: rx }).select(ARTIST_FIELDS).sort({ followerCount: -1 }).limit(10).lean<LeanArtist[]>(),
    PlaylistModel.find({ isPublic: true, trackCount: { $gt: 0 }, title: rx }).sort({ followerCount: -1 }).limit(10).lean<LeanPlaylist[]>(),
  ]);

  // Top result: an exact-ish artist name match beats tracks.
  const lower = q.toLowerCase();
  const topArtist = artists.find((a) => a.name.toLowerCase() === lower || a.name.toLowerCase().startsWith(lower));
  const top = topArtist ? { type: 'artist' as const, item: toPublicArtist(topArtist) } : tracks[0] ? { type: 'track' as const, item: tracks[0] } : null;

  res.json({ q, top, tracks, artists: artists.map((a) => toPublicArtist(a)), playlists: await toPlaylistCards(playlists) });
});
