import { Schema, model, type InferSchemaType } from 'mongoose';
import { toJSONPlugin } from './plugins.js';

/** A user liking a track ("Liked Songs"). */
const likeSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    track: { type: Schema.Types.ObjectId, ref: 'Track', required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
likeSchema.index({ user: 1, track: 1 }, { unique: true });
likeSchema.index({ user: 1, createdAt: -1 });
likeSchema.plugin(toJSONPlugin);
export type Like = InferSchemaType<typeof likeSchema>;
export const LikeModel = model('Like', likeSchema);

/** A user following an artist. */
const followSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    artist: { type: Schema.Types.ObjectId, ref: 'Artist', required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
followSchema.index({ user: 1, artist: 1 }, { unique: true });
followSchema.index({ artist: 1, createdAt: -1 });
followSchema.plugin(toJSONPlugin);
export type Follow = InferSchemaType<typeof followSchema>;
export const FollowModel = model('Follow', followSchema);

/** A user saving a playlist or album to their library. */
const savedItemSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    kind: { type: String, enum: ['playlist', 'album'], required: true },
    item: { type: Schema.Types.ObjectId, required: true, refPath: 'kindModel' },
    kindModel: { type: String, enum: ['Playlist', 'Album'], required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
savedItemSchema.index({ user: 1, kind: 1, item: 1 }, { unique: true });
savedItemSchema.plugin(toJSONPlugin);
export type SavedItem = InferSchemaType<typeof savedItemSchema>;
export const SavedItemModel = model('SavedItem', savedItemSchema);

/**
 * One row per listen (counted after 30s, like other platforms).
 * Raw plays feed artist stats and "recently played"; old rows can be rolled up later.
 */
const playSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User' }, // empty for signed-out listeners
    track: { type: Schema.Types.ObjectId, ref: 'Track', required: true },
    artist: { type: Schema.Types.ObjectId, ref: 'Artist', required: true },
    listenedSec: { type: Number, default: 0 },
    source: { type: String, enum: ['album', 'playlist', 'artist', 'search', 'home', 'library', 'other'], default: 'other' },
    country: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
playSchema.index({ track: 1, createdAt: -1 });
playSchema.index({ artist: 1, createdAt: -1 });
playSchema.index({ user: 1, createdAt: -1 });
playSchema.index({ createdAt: -1 }); // trending window
export type Play = InferSchemaType<typeof playSchema>;
export const PlayModel = model('Play', playSchema);
