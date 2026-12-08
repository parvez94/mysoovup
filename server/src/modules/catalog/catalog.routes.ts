import { Router } from 'express';
import { GenreModel } from '../../models/index.js';

/** Public browse endpoints. Track, album and artist endpoints are added in phase 3. */
export const catalogRouter = Router();

catalogRouter.get('/genres', async (_req, res) => {
  const genres = await GenreModel.find({ active: true }).sort({ order: 1 }).lean();
  res.set('Cache-Control', 'public, max-age=300');
  res.json({ genres: genres.map(({ _id, __v, ...g }) => ({ id: String(_id), ...g })) });
});
