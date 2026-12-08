import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { ArtistModel, UserModel, type UserDoc } from '../../models/index.js';
import { AppError } from '../../utils/AppError.js';
import { slugify, uniqueSlug } from '../../utils/slug.js';
import type { LoginInput, RegisterInput } from './auth.schemas.js';

const BCRYPT_ROUNDS = 12;

export async function hashPassword(password: string) {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

async function availableUsername(displayName: string) {
  const base = slugify(displayName).replace(/-/g, '').slice(0, 20) || 'user';
  if (!(await UserModel.exists({ username: base }))) return base;
  for (let i = 0; i < 5; i++) {
    const candidate = `${base}${Math.floor(1000 + Math.random() * 9000)}`;
    if (!(await UserModel.exists({ username: candidate }))) return candidate;
  }
  return uniqueSlug(base).replace(/-/g, '');
}

async function availableArtistSlug(name: string) {
  const base = slugify(name) || 'artist';
  if (!(await ArtistModel.exists({ slug: base }))) return base;
  return uniqueSlug(name);
}

export async function registerUser(input: RegisterInput) {
  if (await UserModel.exists({ email: input.email })) {
    throw new AppError(409, 'An account with this email already exists', 'CONFLICT', { email: 'Already registered' });
  }

  const passwordHash = await hashPassword(input.password);
  const username = await availableUsername(input.displayName);

  const session = await mongoose.startSession();
  try {
    let user!: UserDoc;
    await session.withTransaction(async () => {
      [user] = await UserModel.create(
        [{ email: input.email, passwordHash, displayName: input.displayName, username, role: input.accountType }],
        { session },
      );
      if (input.accountType === 'artist') {
        await ArtistModel.create(
          [{ user: user._id, name: input.artistName!, slug: await availableArtistSlug(input.artistName!) }],
          { session },
        );
      }
    });
    return user;
  } finally {
    await session.endSession();
  }
}

export async function loginUser(input: LoginInput) {
  const user = await UserModel.findOne({ email: input.email }).select('+passwordHash +tokenVersion');
  // Same message for unknown email and wrong password, so accounts can't be discovered.
  const ok = user ? await bcrypt.compare(input.password, user.passwordHash) : false;
  if (!user || !ok) throw new AppError(401, 'Incorrect email or password', 'INVALID_CREDENTIALS');
  if (user.status === 'suspended') throw new AppError(403, 'This account is suspended', 'SUSPENDED');

  user.lastLoginAt = new Date();
  await user.save();
  return user;
}

/** Public shape of the signed-in user, including their artist profile if any. */
export async function getSessionUser(userId: string) {
  const user = await UserModel.findById(userId);
  if (!user || user.status === 'suspended') return null;
  const artist = user.role === 'artist' || user.role === 'admin' ? await ArtistModel.findOne({ user: user._id }) : null;
  return { ...user.toJSON(), artist: artist ? artist.toJSON() : null };
}
