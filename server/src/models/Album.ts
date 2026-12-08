import { Schema, model, type InferSchemaType, type HydratedDocument } from 'mongoose';
import { toJSONPlugin } from './plugins.js';

const albumSchema = new Schema(
  {
    artist: { type: Schema.Types.ObjectId, ref: 'Artist', required: true, index: true },
    artistName: { type: String, required: true }, // denormalized for fast lists
    title: { type: String, required: true, trim: true, maxlength: 200 },
    slug: { type: String, required: true, unique: true },
    type: { type: String, enum: ['album', 'ep', 'single'], default: 'album' },
    coverUrl: { type: String },
    description: { type: String, maxlength: 4000 },
    genres: [{ type: String, lowercase: true, trim: true }],
    releaseDate: { type: Date },
    label: { type: String },
    status: { type: String, enum: ['draft', 'published', 'removed'], default: 'draft', index: true },
    trackCount: { type: Number, default: 0 },
    durationSec: { type: Number, default: 0 },
    publishedAt: { type: Date },
  },
  { timestamps: true },
);

albumSchema.index({ title: 'text', artistName: 'text' });
albumSchema.index({ status: 1, releaseDate: -1 });
albumSchema.plugin(toJSONPlugin);

export type Album = InferSchemaType<typeof albumSchema>;
export type AlbumDoc = HydratedDocument<Album>;
export const AlbumModel = model('Album', albumSchema);
