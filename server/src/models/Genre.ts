import { Schema, model, type InferSchemaType } from 'mongoose';
import { toJSONPlugin } from './plugins.js';

/** Admin-managed list of genres (shown as browse tiles). */
const genreSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true },
    color: { type: String, default: '#7c3aed' },
    coverUrl: { type: String },
    order: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

genreSchema.plugin(toJSONPlugin);

export type Genre = InferSchemaType<typeof genreSchema>;
export const GenreModel = model('Genre', genreSchema);
