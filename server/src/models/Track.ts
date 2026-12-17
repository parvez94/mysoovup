import { Schema, model, type InferSchemaType, type HydratedDocument } from 'mongoose';
import { toJSONPlugin } from './plugins.js';
import { computeAiStatus } from '../services/aiPolicy.js';

export const TRACK_STATUSES = ['draft', 'pending_review', 'published', 'rejected', 'removed'] as const;
export const PROCESSING_STATUSES = ['pending', 'processing', 'ready', 'failed'] as const;

/** What the artist says about how the song was made. */
export const AI_DECLARATIONS = ['human', 'assisted', 'ai'] as const;
export type AiDeclaration = (typeof AI_DECLARATIONS)[number];
/**
 * The outcome used everywhere else:
 * - cleared: human-made, may be sold in partner stores
 * - needs_review: an admin has to listen and decide
 * - ai: AI-generated; streams on mysoovup with an AI label, never sold
 */
export const AI_STATUSES = ['cleared', 'needs_review', 'ai'] as const;
export type AiStatus = (typeof AI_STATUSES)[number];

const trackSchema = new Schema(
  {
    artist: { type: Schema.Types.ObjectId, ref: 'Artist', required: true, index: true },
    artistName: { type: String, required: true }, // denormalized
    featuredArtists: [{ type: String, trim: true }],
    album: { type: Schema.Types.ObjectId, ref: 'Album', index: true },
    albumTitle: { type: String },
    trackNumber: { type: Number },

    title: { type: String, required: true, trim: true, maxlength: 200 },
    slug: { type: String, required: true, unique: true },
    coverUrl: { type: String },
    genres: [{ type: String, lowercase: true, trim: true }],
    moods: [{ type: String, lowercase: true, trim: true }],
    explicit: { type: Boolean, default: false },
    language: { type: String },
    lyrics: { type: String, maxlength: 20000 },
    credits: [{ role: String, name: String, _id: false }],
    isrc: { type: String, trim: true },
    releaseDate: { type: Date },

    // Audio files (storage keys, never full URLs — so storage can move later)
    durationSec: { type: Number, default: 0 },
    audio: {
      originalKey: { type: String }, // file as uploaded (wav/flac/mp3), used for partner downloads
      streamKey: { type: String }, // compressed version for streaming
      previewKey: { type: String }, // 30s preview clip
      originalFormat: { type: String },
      originalSizeBytes: { type: Number },
      streamBitrateKbps: { type: Number },
    },
    waveform: { type: [Number], select: false }, // ~200 peak values 0..1
    processing: {
      status: { type: String, enum: PROCESSING_STATUSES, default: 'pending' },
      error: { type: String }, // shown to the artist
      detail: { type: String, select: false }, // technical reason, for debugging
      finishedAt: { type: Date },
    },

    status: { type: String, enum: TRACK_STATUSES, default: 'draft', index: true },
    rejectionReason: { type: String },
    publishedAt: { type: Date },

    // ── AI-generated music check ──────────────────────────────
    aiDeclaration: { type: String, enum: AI_DECLARATIONS }, // empty on tracks uploaded before the check existed
    aiCheck: {
      status: { type: String, enum: ['pending', 'done', 'failed', 'skipped'], default: 'pending' },
      provider: { type: String },
      score: { type: Number, min: 0, max: 1 }, // 0 = human, 1 = AI
      error: { type: String },
      checkedAt: { type: Date },
    },
    /** An admin's decision always wins over the declaration and the scan. */
    aiReview: {
      decision: { type: String, enum: ['human', 'ai'] },
      note: { type: String },
      by: { type: Schema.Types.ObjectId, ref: 'User' },
      at: { type: Date },
    },
    /** The artist asked for a human review of an AI flag. */
    aiAppeal: {
      requestedAt: { type: Date },
      message: { type: String, maxlength: 1000 },
    },
    aiStatus: { type: String, enum: AI_STATUSES, default: 'needs_review', index: true },

    /** Whether partner apps may sell this track, and the artist's price. Only applies when aiStatus is "cleared". */
    sale: {
      enabled: { type: Boolean, default: false },
      priceCents: { type: Number, min: 0 },
      currency: { type: String, default: 'USD' },
    },

    // Denormalized counters
    playCount: { type: Number, default: 0 },
    likeCount: { type: Number, default: 0 },
    saleCount: { type: Number, default: 0 },
  },
  { timestamps: true },
);

trackSchema.index({ title: 'text', artistName: 'text', albumTitle: 'text' }, { weights: { title: 5, artistName: 3, albumTitle: 1 } });
trackSchema.index({ status: 1, publishedAt: -1 });
trackSchema.index({ status: 1, playCount: -1 });
trackSchema.index({ status: 1, genres: 1, publishedAt: -1 });
trackSchema.index({ 'sale.enabled': 1, aiStatus: 1, status: 1, publishedAt: -1 });
trackSchema.index({ album: 1, trackNumber: 1 });
// aiStatus is derived; recompute it on every save so it can never drift from its inputs.
trackSchema.pre('save', function () {
  this.aiStatus = computeAiStatus({
    aiDeclaration: this.aiDeclaration as AiDeclaration | undefined,
    aiCheck: this.aiCheck,
    aiReview: this.aiReview as { decision?: 'human' | 'ai' } | undefined,
  });
});

trackSchema.plugin(toJSONPlugin);

export type Track = InferSchemaType<typeof trackSchema>;
export type TrackDoc = HydratedDocument<Track>;
export const TrackModel = model('Track', trackSchema);
