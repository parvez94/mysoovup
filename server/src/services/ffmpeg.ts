import { spawn } from 'node:child_process';
import os from 'node:os';
import { createRequire } from 'node:module';
import { accessSync, chmodSync, constants, existsSync } from 'node:fs';
import { env } from '../config/env.js';

/**
 * Which ffmpeg/ffprobe to run, in order of preference:
 * 1. FFMPEG_PATH / FFPROBE_PATH from .env, if set
 * 2. The copies bundled with the app (ffmpeg-static, @ffprobe-installer) — no system install needed
 * 3. Whatever is installed on the system PATH
 */
const require = createRequire(import.meta.url);
function bundled(load: () => string | null | undefined) {
  try {
    const p = load();
    if (!p || !existsSync(p)) return undefined;
    // Some installs drop the "executable" permission on these binaries; restore it.
    try {
      accessSync(p, constants.X_OK);
    } catch {
      chmodSync(p, 0o755);
    }
    return p;
  } catch {
    return undefined;
  }
}
export const FFMPEG = env.FFMPEG_PATH || bundled(() => require('ffmpeg-static') as string | null) || 'ffmpeg';
export const FFPROBE = env.FFPROBE_PATH || bundled(() => (require('@ffprobe-installer/ffprobe') as { path: string }).path) || 'ffprobe';

/** Runs a command and resolves with stdout (as a Buffer). Rejects with stderr on failure. */
function run(cmd: string, args: string[], timeoutMs = 10 * 60_000): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    // ffmpeg gets thread-limited and low priority, so a busy upload queue never slows the website.
    const finalArgs = cmd === FFMPEG && args[0] !== '-version' ? ['-threads', String(env.FFMPEG_THREADS), ...args] : args;
    const child = spawn(cmd, finalArgs, { stdio: ['ignore', 'pipe', 'pipe'] });
    if (child.pid) {
      try {
        os.setPriority(child.pid, 10);
      } catch {
        /* not permitted on this system; runs at normal priority */
      }
    }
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
      reject(new Error(`${cmd} could not start: ${e.message}`));
    });
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      if (code === 0) resolve(Buffer.concat(out));
      else reject(new Error(`${cmd} exited with code ${code}${signal ? ` (signal ${signal})` : ''}: ${err.trim().split('\n').slice(-4).join(' | ')}`));
    });
  });
}

/** Checks both tools actually run here. Returns the reason when one doesn't. */
export async function ffmpegAvailable(): Promise<{ ok: true } | { ok: false; reason: string }> {
  for (const bin of [FFMPEG, FFPROBE]) {
    try {
      await run(bin, ['-version'], 10_000);
    } catch (err) {
      return { ok: false, reason: err instanceof Error ? err.message : String(err) };
    }
  }
  return { ok: true };
}

export interface ProbeResult {
  durationSec: number;
  hasAudio: boolean;
  hasCoverArt: boolean;
  formatName: string;
  bitRate?: number;
}

export async function probe(file: string): Promise<ProbeResult> {
  const out = await run(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration,format_name,bit_rate:stream=codec_type', '-of', 'json', file]);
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
  await run(FFMPEG, [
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
  await run(FFMPEG, [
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
  const pcm = await run(FFMPEG, ['-v', 'error', '-i', input, '-ac', '1', '-ar', '4000', '-f', 's16le', '-acodec', 'pcm_s16le', '-']);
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
  await run(FFMPEG, ['-y', '-i', input, '-map', '0:v:0', '-frames:v', '1', '-vf', 'scale=1000:1000:force_original_aspect_ratio=decrease', output], 60_000);
}

/**
 * Excerpt sent to the AI-music detector: up to 60 seconds from about a quarter into the song,
 * as a high-bitrate MP3 so it uploads quickly but keeps the detail detectors look at.
 */
export async function makeDetectionExcerpt(input: string, output: string, durationSec: number, length = 60) {
  const clip = Math.min(length, Math.max(1, durationSec));
  const start = durationSec > clip ? Math.min(Math.floor(durationSec * 0.25), durationSec - clip) : 0;
  await run(FFMPEG, ['-y', '-ss', String(start), '-t', String(clip), '-i', input, '-vn', '-map_metadata', '-1', '-ac', '2', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '320k', output]);
}
