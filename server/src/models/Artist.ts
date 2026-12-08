import { Schema, model, type InferSchemaType, type HydratedDocument } from 'mongoose';
import { toJSONPlugin } from './plugins.js';

/**
 * Public artist profile. One per artist user account.
 * Tracks and albums point at the Artist (not the User), so a profile can later be managed by a team.
 */
const artistSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: { type: String, required: true, unique: true },
    bio: { type: String, maxlength: 4000 },
    avatarUrl: { type: String },
    bannerUrl: { type: String },
    genres: [{ type: String, lowercase: true, trim: true }],
    country: { type: String },
    links: {
      website: String,
      instagram: String,
      youtube: String,
      tiktok: String,
      x: String,
    },
    verified: { type: Boolean, default: false },
    /** Admin approval before the artist can publish. */
    status: { type: String, enum: ['pending', 'approved', 'rejected', 'suspended'], default: 'pending', index: true },
    // Denormalized counters, updated with $inc
    followerCount: { type: Number, default: 0 },
    trackCount: { type: Number, default: 0 },
    totalPlays: { type: Number, default: 0 },
    monthlyListeners: { type: Number, default: 0 },
  },
  { timestamps: true },
);

artistSchema.index({ name: 'text' });
artistSchema.plugin(toJSONPlugin);

export type Artist = InferSchemaType<typeof artistSchema>;
export type ArtistDoc = HydratedDocument<Artist>;
export const ArtistModel = model('Artist', artistSchema);
