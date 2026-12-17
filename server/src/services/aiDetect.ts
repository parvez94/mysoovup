import { openAsBlob } from 'node:fs';
import path from 'node:path';
import { env } from '../config/env.js';

/**
 * AI-generated music detection. Sightengine today; another provider can be added
 * by implementing `Detector` and choosing it in `activeDetector()`.
 */
export interface DetectionResult {
  provider: string;
  /** 0 = human-made, 1 = AI-generated */
  score: number;
}

interface Detector {
  name: string;
  detect(file: string): Promise<DetectionResult>;
}

const sightengine: Detector = {
  name: 'sightengine',
  async detect(file) {
    const form = new FormData();
    form.append('models', 'ai_music');
    form.append('api_user', env.SIGHTENGINE_API_USER!);
    form.append('api_secret', env.SIGHTENGINE_API_SECRET!);
    form.append('audio', await openAsBlob(file), path.basename(file));

    const res = await fetch('https://api.sightengine.com/1.0/audio/check.json', {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(120_000),
    });
    const body = (await res.json().catch(() => null)) as {
      status?: string;
      type?: { ai_music?: number };
      error?: { message?: string; type?: string };
    } | null;

    if (!res.ok || body?.status !== 'success') {
      throw new Error(`Sightengine ${res.status}: ${body?.error?.message ?? 'unexpected response'}`);
    }
    const score = body.type?.ai_music;
    if (typeof score !== 'number' || score < 0 || score > 1) throw new Error('Sightengine returned no ai_music score');
    return { provider: 'sightengine', score };
  },
};

/** The detector to use, or null when none is set up (songs then wait for a manual review). */
export function activeDetector(): Detector | null {
  if (env.SIGHTENGINE_API_USER && env.SIGHTENGINE_API_SECRET) return sightengine;
  return null;
}
