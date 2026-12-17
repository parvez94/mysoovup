import fs from 'node:fs/promises';
import { TrackModel } from '../models/index.js';
import { absPath, newKey, removeKey, fileSize } from './storage.js';
import { extractCover, makeDetectionExcerpt, makePreview, probe, transcodeStream, waveform, STREAM_BITRATE_KBPS } from './ffmpeg.js';
import { activeDetector } from './aiDetect.js';

/**
 * In-process job queue: audio processing, then the AI-music scan.
 * One job at a time keeps CPU use predictable on a single VPS.
 * Unfinished jobs are picked up again when the server restarts.
 */
type Job = { kind: 'process' | 'ai-scan'; id: string };
const queue: Job[] = [];
let running = false;

function enqueue(job: Job) {
  if (!queue.some((j) => j.kind === job.kind && j.id === job.id)) queue.push(job);
  void drain();
}

export const enqueueTrack = (trackId: string) => enqueue({ kind: 'process', id: trackId });
export const enqueueAiScan = (trackId: string) => enqueue({ kind: 'ai-scan', id: trackId });

async function drain() {
  if (running) return;
  running = true;
  try {
    while (queue.length) {
      const job = queue.shift()!;
      const run = job.kind === 'process' ? processTrack : scanTrackForAi;
      await run(job.id).catch((err) => console.error(`[${job.kind}] ${job.id} crashed:`, err));
    }
  } finally {
    running = false;
  }
}

export async function processTrack(trackId: string) {
  const track = await TrackModel.findById(trackId);
  if (!track?.audio?.originalKey) return;

  const started = Date.now();
  track.set('processing', { status: 'processing' });
  await track.save();

  const input = absPath(track.audio.originalKey);
  const streamKey = newKey('stream', 'm4a');
  const previewKey = newKey('previews', 'm4a');
  let coverKey: string | undefined;

  try {
    const info = await probe(input);
    if (!info.hasAudio || info.durationSec < 1) throw new Error("This file doesn't contain playable audio.");

    await transcodeStream(input, absPath(streamKey));
    await makePreview(input, absPath(previewKey), info.durationSec);
    const peaks = await waveform(absPath(streamKey));

    if (!track.coverUrl && info.hasCoverArt) {
      coverKey = newKey('images', 'jpg');
      await extractCover(input, absPath(coverKey)).catch(() => (coverKey = undefined));
    }

    // Replace old processed files if this is a re-process.
    const oldStream = track.audio.streamKey;
    const oldPreview = track.audio.previewKey;

    track.durationSec = info.durationSec;
    track.set('audio.streamKey', streamKey);
    track.set('audio.previewKey', previewKey);
    track.set('audio.streamBitrateKbps', STREAM_BITRATE_KBPS);
    track.set('audio.originalSizeBytes', await fileSize(track.audio.originalKey));
    track.set('waveform', peaks);
    if (coverKey) track.coverUrl = `/media/${coverKey}`;
    track.set('processing', { status: 'ready', finishedAt: new Date() });
    await track.save();

    await Promise.all([removeKey(oldStream), removeKey(oldPreview)]);
    console.log(`[processing] ${track.title} ready in ${((Date.now() - started) / 1000).toFixed(1)}s`);
    enqueueAiScan(track.id);
  } catch (err) {
    await Promise.all([removeKey(streamKey), removeKey(previewKey), removeKey(coverKey)]);
    const message = err instanceof Error ? err.message : String(err);
    const cantRun = /ENOENT|EACCES|EPERM|Bad CPU|dyld|Symbol not found|killed|SIGKILL|SIGABRT|code null/i.test(message);
    const friendly = cantRun
      ? "The server's audio converter couldn't run. This is a server setup problem, not your file."
      : message.startsWith('This file')
        ? message
        : "We couldn't read this audio file. Try exporting it again as WAV, FLAC or MP3.";
    track.set('processing', { status: 'failed', error: friendly, detail: message.slice(0, 2000), finishedAt: new Date() });
    await track.save();
    console.error(`[processing] ${trackId} failed:`, message);
  }
}

/**
 * Sends an excerpt of the original upload to the AI-music detector and stores the score.
 * A failed or skipped scan never blocks anything: the song simply waits for an admin review.
 */
export async function scanTrackForAi(trackId: string) {
  const track = await TrackModel.findById(trackId);
  if (!track?.audio?.originalKey || track.processing?.status !== 'ready') return;

  const detector = activeDetector();
  if (!detector) {
    track.set('aiCheck', { status: 'skipped', error: 'No AI detector is set up', checkedAt: new Date() });
    await track.save();
    return;
  }

  const excerpt = absPath(newKey('tmp', 'mp3'));
  try {
    await makeDetectionExcerpt(absPath(track.audio.originalKey), excerpt, track.durationSec || 60);
    const result = await detector.detect(excerpt);
    track.set('aiCheck', { status: 'done', provider: result.provider, score: result.score, checkedAt: new Date() });
    await track.save();
    console.log(`[ai-scan] ${track.title}: score ${result.score.toFixed(3)} → ${track.aiStatus}`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    track.set('aiCheck', { status: 'failed', provider: detector.name, error: message.slice(0, 500), checkedAt: new Date() });
    await track.save();
    console.error(`[ai-scan] ${trackId} failed:`, message);
  } finally {
    await fs.rm(excerpt, { force: true });
  }
}

/** Tracks uploaded before the AI check existed get a status so they show up for review. */
export async function backfillAiStatus() {
  const res = await TrackModel.updateMany(
    { aiStatus: { $exists: false } },
    { $set: { aiStatus: 'needs_review', 'aiCheck.status': 'pending' } },
  );
  if (res.modifiedCount) console.log(`[ai-scan] marked ${res.modifiedCount} older track(s) for AI review`);
}

/** On startup, re-queue anything unfinished: processing, and AI scans not yet done. */
export async function resumePendingJobs() {
  const pending = await TrackModel.find({ 'processing.status': { $in: ['pending', 'processing'] }, 'audio.originalKey': { $exists: true } })
    .select('_id')
    .lean();
  for (const t of pending) enqueueTrack(String(t._id));

  // Scan anything never scanned; when a detector is set up, also retry skipped and failed scans.
  const scanStates = activeDetector() ? ['pending', 'skipped', 'failed'] : ['pending'];
  const unscanned = await TrackModel.find({
    'processing.status': 'ready',
    'aiReview.decision': { $exists: false },
    $or: [{ 'aiCheck.status': { $in: scanStates } }, { aiCheck: { $exists: false } }],
  })
    .select('_id')
    .lean();
  for (const t of unscanned) enqueueAiScan(String(t._id));

  if (pending.length || unscanned.length) console.log(`[jobs] resumed ${pending.length} processing and ${unscanned.length} AI scan job(s)`);
}
