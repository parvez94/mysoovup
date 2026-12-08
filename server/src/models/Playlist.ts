import { Schema, model, type InferSchemaType, type HydratedDocument } from 'mongoose';
import { toJSONPlugin } from './plugins.js';

const playlistSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    ownerName: { type: String, required: true }, // denormalized
    title: { type: String, required: true, trim: true, maxlength: 120 },
    slug: { type: String, required: true, unique: true },
    description: { type: String, maxlength: 1000 },
    coverUrl: { type: String },
    isPublic: { type: Boolean, default: true },
    /** Curated by mysoovup admins and shown on the home page. */
    isEditorial: { type: Boolean, default: false, index: true },
    trackCount: { type: Number, default: 0 },
    durationSec: { type: Number, default: 0 },
    followerCount: { type: Number, default: 0 },
  },
  { timestamps: true },
);

playlistSchema.index({ title: 'text' });
playlistSchema.plugin(toJSONPlugin);

export type Playlist = InferSchemaType<typeof playlistSchema>;
export type PlaylistDoc = HydratedDocument<Playlist>;
export const PlaylistModel = model('Playlist', playlistSchema);

/**
 * Tracks inside a playlist live in their own collection, so playlists can grow
 * without hitting MongoDB's 16 MB document limit.
 */
const playlistItemSchema = new Schema(
  {
    playlist: { type: Schema.Types.ObjectId, ref: 'Playlist', required: true },
    track: { type: Schema.Types.ObjectId, ref: 'Track', required: true },
    position: { type: Number, required: true },
    addedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: { createdAt: 'addedAt', updatedAt: false } },
);

playlistItemSchema.index({ playlist: 1, position: 1 });
playlistItemSchema.index({ playlist: 1, track: 1 }, { unique: true });
playlistItemSchema.index({ track: 1 });
playlistItemSchema.plugin(toJSONPlugin);

export type PlaylistItem = InferSchemaType<typeof playlistItemSchema>;
export const PlaylistItemModel = model('PlaylistItem', playlistItemSchema);
