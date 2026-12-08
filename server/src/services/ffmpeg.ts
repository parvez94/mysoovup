import { spawn } from 'node:child_process';
import { env } from '../config/env.js';

/** Runs a command and resolves with stdout (as a Buffer). Rejects with stderr on failure. */
function run(cmd: string, args: string[], timeoutMs = 10 * 60_000): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    const out: Buffer[] = [];
    let err = '';
    const timer = setTimeout(() => child.kill('SIGKILL'), timeoutMs);
    child.stdout.on('data', (d: Buffer) => out.push(d));
    child.stderr.on('data', (d: Buffer) => {
      err += d.toString();
      if (err.length > 20_000) err = err.slice(-10_000);
    });
    child.on('error', (e) => {
      clearTimeout(timer);
      reject(e);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(Buffer.concat(out));
      else reject(new Error(`${cmd} exited with code ${code}: ${err.trim().split('\n').slice(-3).join(' | ')}`));
    });
  });
}

export async function ffmpegAvailable() {
  try {
    await run(env.FFMPEG_PATH, ['-version'], 10_000);
    await run(env.FFPROBE_PATH, ['-version'], 10_000);
    return true;
  } catch {
    return false;
  }
}

export interface ProbeResult {
  durationSec: number;
  hasAudio: boolean;
  hasCoverArt: boolean;
  formatName: string;
  bitRate?: number;
}

export async function probe(file: string): Promise<ProbeResult> {
  const out = await run(env.FFPROBE_PATH, ['-v', 'error', '-show_entries', 'format=duration,format_name,bit_rate:stream=codec_type', '-of', 'json', file]);
  const json = JSON.parse(out.toString()) as {
    format?: { duration?: string; format_name?: string; bit_rate?: string };
    streams?: Array<{ codec_type?: string }>;
  };
  const streams = json.streams ?? [];
  return {
    durationSec: Math.round(Number(json.format?.duration ?? 0)),
    hasAudio: streams.some((s) => s.codec_type === 'audio'),
    hasCoverArt: streams.some((s) => s.codec_type === 'video'),
    formatName: json.format?.format_name ?? 'unknown',
    bitRate: json.format?.bit_rate ? Number(json.format.bit_rate) : undefined,
  };
}

export const STREAM_BITRATE_KBPS = 256;

/** Full-length streaming file: AAC in .m4a with the index at the front, so playback and seeking start instantly. */
export async function transcodeStream(input: string, output: string) {
  await run(env.FFMPEG_PATH, [
    '-y', '-i', input,
    '-vn', '-map_metadata', '-1',
    '-ac', '2', '-ar', '44100',
    '-c:a', 'aac', '-b:a', `${STREAM_BITRATE_KBPS}k`,
    '-movflags', '+faststart',
    output,
  ]);
}

/** 30-second preview taken from about a third into the song, with a short fade in and out. */
export async function makePreview(input: string, output: string, durationSec: number, length = 30) {
  const clip = Math.min(length, Math.max(1, durationSec));
  const start = durationSec > clip ? Math.min(Math.floor(durationSec * 0.3), durationSec - clip) : 0;
  const fadeOutStart = Math.max(0, clip - 2);
  await run(env.FFMPEG_PATH, [
    '-y', '-ss', String(start), '-t', String(clip), '-i', input,
    '-vn', '-map_metadata', '-1',
    '-af', `afade=t=in:d=1,afade=t=out:st=${fadeOutStart}:d=2`,
    '-ac', '2', '-c:a', 'aac', '-b:a', '128k',
    '-movflags', '+faststart',
    output,
  ]);
}

/** ~`points` peak values between 0 and 1, for drawing a waveform. */
export async function waveform(input: string, points = 200): Promise<number[]> {
  const pcm = await run(env.FFMPEG_PATH, ['-v', 'error', '-i', input, '-ac', '1', '-ar', '4000', '-f', 's16le', '-acodec', 'pcm_s16le', '-']);
  const samples = Math.floor(pcm.length / 2);
  if (samples === 0) return Array(points).fill(0);
  const per = Math.max(1, Math.floor(samples / points));
  const peaks: number[] = [];
  for (let p = 0; p < points; p++) {
    let max = 0;
    const end = Math.min(samples, (p + 1) * per);
    for (let i = p * per; i < end; i++) {
      const v = Math.abs(pcm.readInt16LE(i * 2));
      if (v > max) max = v;
    }
    peaks.push(max / 32768);
  }
  const top = Math.max(...peaks) || 1;
  return peaks.map((v) => Math.round((v / top) * 1000) / 1000);
}

/** Pulls embedded cover art (common in MP3/FLAC files) out as a JPEG. */
export async function extractCover(input: string, output: string) {
  await run(env.FFMPEG_PATH, ['-y', '-i', input, '-map', '0:v:0', '-frames:v', '1', '-vf', 'scale=1000:1000:force_original_aspect_ratio=decrease', output], 60_000);
}
