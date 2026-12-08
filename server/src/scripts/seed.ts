/**
 * Prepares the database: builds all indexes, creates the first admin account
 * and a starter set of genres and home-page sections. Safe to run more than once.
 *
 *   npm run seed
 */
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { GenreModel, HomeSectionModel, UserModel } from '../models/index.js';
import { hashPassword } from '../modules/auth/auth.service.js';
import { slugify } from '../utils/slug.js';

const GENRES: Array<[string, string]> = [
  ['Pop', '#ec4899'],
  ['Hip-Hop', '#f59e0b'],
  ['R&B', '#8b5cf6'],
  ['Rock', '#ef4444'],
  ['Electronic', '#06b6d4'],
  ['Jazz', '#d97706'],
  ['Blues', '#2563eb'],
  ['Country', '#a16207'],
  ['Gospel', '#eab308'],
  ['Soul', '#db2777'],
  ['Indie', '#10b981'],
  ['Latin', '#f97316'],
  ['Classical', '#64748b'],
  ['Reggae', '#16a34a'],
  ['Lo-Fi', '#7c3aed'],
  ['Acoustic', '#b45309'],
];

const SECTIONS = [
  { title: 'New releases', kind: 'tracks', source: 'new_releases', order: 10 },
  { title: 'Trending now', kind: 'tracks', source: 'trending', order: 20 },
  { title: 'Popular artists', kind: 'artists', source: 'popular_artists', order: 30 },
  { title: 'Made for you', kind: 'playlists', source: 'editorial_playlists', order: 40 },
] as const;

async function run() {
  await connectDB();

  console.log('• Syncing indexes...');
  for (const name of mongoose.modelNames()) {
    await mongoose.model(name).syncIndexes();
  }

  if (env.ADMIN_EMAIL && env.ADMIN_PASSWORD) {
    const exists = await UserModel.exists({ email: env.ADMIN_EMAIL.toLowerCase() });
    if (exists) {
      console.log(`• Admin ${env.ADMIN_EMAIL} already exists`);
    } else {
      await UserModel.create({
        email: env.ADMIN_EMAIL,
        passwordHash: await hashPassword(env.ADMIN_PASSWORD),
        username: 'admin',
        displayName: 'mysoovup Admin',
        role: 'admin',
        emailVerified: true,
      });
      console.log(`• Created admin ${env.ADMIN_EMAIL}`);
    }
  } else {
    console.log('• ADMIN_EMAIL / ADMIN_PASSWORD not set, skipping admin account');
  }

  for (const [i, [name, color]] of GENRES.entries()) {
    await GenreModel.updateOne(
      { slug: slugify(name) },
      { $setOnInsert: { name, slug: slugify(name), color, order: i } },
      { upsert: true },
    );
  }
  console.log(`• Genres ready (${await GenreModel.countDocuments()})`);

  if ((await HomeSectionModel.countDocuments()) === 0) {
    await HomeSectionModel.insertMany(SECTIONS);
    console.log('• Created default home sections');
  }

  await disconnectDB();
  console.log('✅ Seed complete');
}

run().catch(async (err) => {
  console.error(err);
  await disconnectDB();
  process.exit(1);
});
