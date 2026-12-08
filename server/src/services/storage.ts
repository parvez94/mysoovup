import fs from 'node:fs/promises';
import { createReadStream, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { env } from '../config/env.js';

/**
 * File storage on the server's disk.
 * The database stores keys such as "stream/abc.m4a", never full paths or URLs,
 * so files can move to object storage (S3, R2) later by swapping this module.
 */
export const STORAGE_ROOT = path.resolve(env.STORAGE_DIR);

/** Folders under the storage root. Only the public ones are served at /media. */
export const FOLDERS = {
  originals: 'originals', // private: files exactly as uploaded
  stream: 'stream', // public: compressed audio for streaming
  previews: 'previews', // public: 30-second clips
  images: 'images', // public: covers, avatars, banners
  tmp: 'tmp',
} as const;
export type Folder = keyof typeof FOLDERS;
export const PUBLIC_FOLDERS: Folder[] = ['stream', 'previews', 'images'];

export function ensureStorageDirs() {
  for (const dir of Object.values(FOLDERS)) {
    const full = path.join(STORAGE_ROOT, dir);
    if (!existsSync(full)) mkdirSync(full, { recursive: true });
  }
}

export function newKey(folder: Folder, ext: string) {
  const clean = ext.replace(/^\./, '').toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin';
  return `${FOLDERS[folder]}/${randomUUID()}.${clean}`;
}

export function absPath(key: string) {
  const full = path.resolve(STORAGE_ROOT, key);
  if (!full.startsWith(STORAGE_ROOT + path.sep)) throw new Error('Invalid storage key');
  return full;
}

/** URL the browser can load (only for public folders). */
export function publicUrl(key?: string | null) {
  if (!key) return undefined;
  return `/media/${key}`;
}

export async function moveInto(tmpFile: string, key: string) {
  const dest = absPath(key);
  try {
    await fs.rename(tmpFile, dest);
  } catch {
    // rename fails across disks; fall back to copy
    await fs.copyFile(tmpFile, dest);
    await fs.rm(tmpFile, { force: true });
  }
  return key;
}

export async function removeKey(key?: string | null) {
  if (!key) return;
  await fs.rm(absPath(key), { force: true });
}

export async function fileSize(key: string) {
  return (await fs.stat(absPath(key))).size;
}

export function readStream(key: string) {
  return createReadStream(absPath(key));
}
