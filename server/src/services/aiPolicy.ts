import { env } from '../config/env.js';
import type { AiDeclaration, AiStatus } from '../models/Track.js';

export interface AiInputs {
  aiDeclaration?: AiDeclaration | null;
  aiCheck?: { status?: string | null; score?: number | null } | null;
  aiReview?: { decision?: 'human' | 'ai' | null } | null;
}

/**
 * The single rule that decides whether a song is cleared for sale, needs a review,
 * or is AI-generated. Everything (studio, admin, listener app, partner API) uses this result.
 *
 * 1. An admin's decision always wins.
 * 2. The artist declaring "fully AI" makes it AI.
 * 3. A scan score at or above AI_SCORE_BLOCK makes it AI.
 * 4. "Made with some AI help", a borderline scan, or no completed scan → an admin reviews it.
 * 5. Otherwise (declared human-made and the scan came back low) → cleared.
 */
export function computeAiStatus(t: AiInputs): AiStatus {
  if (t.aiReview?.decision === 'human') return 'cleared';
  if (t.aiReview?.decision === 'ai') return 'ai';
  if (t.aiDeclaration === 'ai') return 'ai';

  const score = t.aiCheck?.status === 'done' ? t.aiCheck.score : undefined;
  if (typeof score === 'number' && score >= env.AI_SCORE_BLOCK) return 'ai';

  if (t.aiDeclaration !== 'human') return 'needs_review'; // "assisted", or uploaded before the check existed
  if (typeof score !== 'number') return 'needs_review'; // not scanned yet, scan failed, or no scanner set up
  if (score >= env.AI_SCORE_REVIEW) return 'needs_review';
  return 'cleared';
}

/** True when partner stores may sell the song. */
export const isSellable = (t: { aiStatus?: string | null; sale?: { enabled?: boolean | null } | null }) =>
  t.aiStatus === 'cleared' && !!t.sale?.enabled;
