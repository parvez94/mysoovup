import { z } from 'zod';

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  JWT_ACCESS_SECRET: z.string().min(16, 'JWT_ACCESS_SECRET must be at least 16 characters'),
  JWT_REFRESH_SECRET: z.string().min(16, 'JWT_REFRESH_SECRET must be at least 16 characters'),
  CLIENT_URL: z.string().url().default('http://localhost:5173'),
  STORAGE_DIR: z.string().default('./storage'),
  // Leave empty to use the ffmpeg bundled with the app (recommended).
  FFMPEG_PATH: z.string().optional(),
  FFPROBE_PATH: z.string().optional(),
  // CPU threads per ffmpeg job. Keeps audio processing from slowing other apps on the same server.
  FFMPEG_THREADS: z.coerce.number().int().min(1).max(32).default(2),
  MAX_AUDIO_MB: z.coerce.number().default(1024),
  // AI-generated music check (Sightengine). Without keys, every song waits for an admin review.
  SIGHTENGINE_API_USER: z.string().optional(),
  SIGHTENGINE_API_SECRET: z.string().optional(),
  AI_SCORE_BLOCK: z.coerce.number().min(0).max(1).default(0.85), // at or above: AI, not sellable
  AI_SCORE_REVIEW: z.coerce.number().min(0).max(1).default(0.5), // at or above: admin reviews it
  ADMIN_EMAIL: z.string().email().optional(),
  ADMIN_PASSWORD: z.string().min(8).optional(),
});

const parsed = EnvSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Invalid environment variables:');
  for (const issue of parsed.error.issues) {
    console.error(`   ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = parsed.data;
export const isProd = env.NODE_ENV === 'production';
