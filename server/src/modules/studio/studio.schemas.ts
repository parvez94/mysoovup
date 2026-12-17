import { z } from 'zod';

/** Multipart forms send everything as strings, so booleans and lists are parsed here. */
const boolish = z.union([z.boolean(), z.enum(['true', 'false']).transform((v) => v === 'true')]);
const list = (max: number) =>
  z
    .union([z.array(z.string()), z.string()])
    .transform((v) => (Array.isArray(v) ? v : v.split(',')))
    .transform((arr) => [...new Set(arr.map((s) => s.trim().toLowerCase()).filter(Boolean))].slice(0, max));

const credit = z.object({ role: z.string().trim().min(1).max(60), name: z.string().trim().min(1).max(100) });

export const trackDetailsSchema = z.object({
  title: z.string().trim().min(1, 'Add a title').max(200),
  genres: list(3).optional(),
  moods: list(5).optional(),
  featuredArtists: list(10).optional(),
  explicit: boolish.optional(),
  language: z.string().trim().max(40).optional(),
  lyrics: z.string().max(20000).optional(),
  isrc: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}-?[A-Z0-9]{3}-?\d{2}-?\d{5}$/, 'ISRC looks like US-ABC-24-00001')
    .optional()
    .or(z.literal('')),
  releaseDate: z.coerce.date().optional(),
  credits: z
    .union([z.array(credit), z.string().transform((s, ctx) => {
      try {
        return z.array(credit).parse(JSON.parse(s));
      } catch {
        ctx.addIssue({ code: 'custom', message: 'Invalid credits' });
        return z.NEVER;
      }
    })])
    .optional(),
});

const aiDeclaration = z.enum(['human', 'assisted', 'ai'], { message: 'Tell us how this track was made' });

export const createTrackSchema = trackDetailsSchema.extend({ aiDeclaration });
export type CreateTrackInput = z.infer<typeof createTrackSchema>;

export const updateTrackSchema = trackDetailsSchema.partial().extend({
  aiDeclaration: aiDeclaration.optional(),
  sale: z
    .object({
      enabled: z.boolean(),
      priceCents: z.number().int().min(0).max(100_000).optional(),
      currency: z.enum(['USD']).default('USD'),
    })
    .refine((s) => !s.enabled || (s.priceCents ?? 0) > 0, { path: ['priceCents'], message: 'Set a price to sell this track' })
    .optional(),
});
export type UpdateTrackInput = z.infer<typeof updateTrackSchema>;

export const listTracksQuery = z.object({
  status: z.enum(['draft', 'pending_review', 'published', 'rejected', 'removed']).optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const aiAppealSchema = z.object({ message: z.string().trim().max(1000).optional() });
