import { Schema, model, type InferSchemaType } from 'mongoose';
import { toJSONPlugin } from './plugins.js';

/**
 * CMS: rows on the home page, managed from the admin panel.
 * Either a hand-picked list (`items`) or an automatic feed (`source`).
 */
const homeSectionSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    subtitle: { type: String },
    kind: { type: String, enum: ['tracks', 'albums', 'playlists', 'artists'], required: true },
    source: {
      type: String,
      enum: ['manual', 'new_releases', 'trending', 'popular_artists', 'editorial_playlists'],
      default: 'manual',
    },
    items: [{ type: Schema.Types.ObjectId }],
    limit: { type: Number, default: 12, min: 1, max: 50 },
    order: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

homeSectionSchema.index({ active: 1, order: 1 });
homeSectionSchema.plugin(toJSONPlugin);

export type HomeSection = InferSchemaType<typeof homeSectionSchema>;
export const HomeSectionModel = model('HomeSection', homeSectionSchema);
