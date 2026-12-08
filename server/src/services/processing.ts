import { TrackModel } from '../models/index.js';
import { absPath, newKey, removeKey, fileSize } from './storage.js';
import { extractCover, makePreview, probe, transcodeStream, waveform, STREAM_BITRATE_KBPS } from './ffmpeg.js';

/**
 * In-process job queue for audio processing.
 * One track at a time keeps CPU use predictable on a single VPS.
 * Unfinished jobs are picked up again when the server restarts.
 */
const queue: string[] = [];
let running = false;

export function enqueueTrack(trackId: string) {
  if (!queue.includes(trackId)) queue.push(trackId);
  void drain();
}

async function drain() {
  if (running) return;
  running = true;
  try {
    while (queue.length) {
      const id = queue.shift()!;
      await processTrack(id).catch((err) => console.error(`[processing] ${id} crashed:`, err));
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

/** On startup, re-queue tracks that were waiting or mid-way when the server stopped. */
export async function resumePendingJobs() {
  const pending = await TrackModel.find({ 'processing.status': { $in: ['pending', 'processing'] }, 'audio.originalKey': { $exists: true } })
    .select('_id')
    .lean();
  for (const t of pending) enqueueTrack(String(t._id));
  if (pending.length) console.log(`[processing] resumed ${pending.length} job(s)`);
}
