import { Schema, model, type InferSchemaType, type HydratedDocument } from 'mongoose';
import { toJSONPlugin } from './plugins.js';

/**
 * An external app allowed to read the catalog and sell tracks.
 * Only a hash of the API key is stored; the full key is shown once when it is created.
 */
const partnerSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true },
    contactEmail: { type: String },
    apiKeyPrefix: { type: String, required: true, index: true }, // first chars, to find the key and show in admin
    apiKeyHash: { type: String, required: true, select: false },
    status: { type: String, enum: ['active', 'disabled'], default: 'active' },
    webhookUrl: { type: String },
    webhookSecret: { type: String, select: false },
    /** Platform share of each sale, in percent (artist gets the rest). */
    commissionPercent: { type: Number, default: 0, min: 0, max: 100 },
    lastUsedAt: { type: Date },
  },
  { timestamps: true },
);

partnerSchema.plugin(toJSONPlugin);

export type Partner = InferSchemaType<typeof partnerSchema>;
export type PartnerDoc = HydratedDocument<Partner>;
export const PartnerModel = model('Partner', partnerSchema);

/** A track sold in a partner app, reported to mysoovup through the partner API. */
const saleSchema = new Schema(
  {
    partner: { type: Schema.Types.ObjectId, ref: 'Partner', required: true },
    track: { type: Schema.Types.ObjectId, ref: 'Track', required: true },
    artist: { type: Schema.Types.ObjectId, ref: 'Artist', required: true },
    externalOrderId: { type: String, required: true }, // the partner's order id — makes reporting idempotent
    buyerRef: { type: String }, // partner's anonymous buyer id, no personal data
    amountCents: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'USD' },
    downloadCount: { type: Number, default: 0 },
    maxDownloads: { type: Number, default: 5 },
    status: { type: String, enum: ['completed', 'refunded'], default: 'completed' },
  },
  { timestamps: true },
);

saleSchema.index({ partner: 1, externalOrderId: 1 }, { unique: true });
saleSchema.index({ artist: 1, createdAt: -1 });
saleSchema.index({ track: 1, createdAt: -1 });
saleSchema.plugin(toJSONPlugin);

export type Sale = InferSchemaType<typeof saleSchema>;
export const SaleModel = model('Sale', saleSchema);
