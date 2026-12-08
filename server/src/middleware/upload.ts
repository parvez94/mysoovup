import multer from 'multer';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { FOLDERS, STORAGE_ROOT } from '../services/storage.js';

export const AUDIO_EXTENSIONS = ['.wav', '.flac', '.mp3', '.m4a', '.aac', '.aiff', '.aif', '.ogg'];
export const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];

// Files land in storage/tmp first and are moved into place once the request is valid.
const storage = multer.diskStorage({
  destination: path.join(STORAGE_ROOT, FOLDERS.tmp),
  filename: (_req, file, cb) => cb(null, `${randomUUID()}${path.extname(file.originalname).toLowerCase()}`),
});

/** Accepts `audio` (one audio file) and `cover` (one image) fields. */
export const trackUpload = multer({
  storage,
  limits: { fileSize: env.MAX_AUDIO_MB * 1024 * 1024, files: 2 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (file.fieldname === 'audio' && AUDIO_EXTENSIONS.includes(ext)) return cb(null, true);
    if (file.fieldname === 'cover' && IMAGE_EXTENSIONS.includes(ext)) return cb(null, true);
    cb(
      AppError.badRequest(
        file.fieldname === 'cover' ? 'Cover must be a JPG, PNG or WebP image' : 'Upload a WAV, FLAC, MP3, M4A, AIFF or OGG file',
        { [file.fieldname]: 'Unsupported file type' },
      ),
    );
  },
}).fields([
  { name: 'audio', maxCount: 1 },
  { name: 'cover', maxCount: 1 },
]);

/** Accepts one `image` field, max 8 MB. */
export const imageUpload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (IMAGE_EXTENSIONS.includes(ext)) return cb(null, true);
    cb(AppError.badRequest('Image must be a JPG, PNG or WebP file', { image: 'Unsupported file type' }));
  },
}).single('image');
