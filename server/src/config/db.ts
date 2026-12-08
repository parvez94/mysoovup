import mongoose from 'mongoose';
import { env, isProd } from './env.js';

export async function connectDB(uri: string = env.MONGODB_URI) {
  mongoose.set('strictQuery', true);
  // Build indexes automatically in development; in production run `npm run seed` (syncIndexes) on deploy.
  mongoose.set('autoIndex', !isProd);

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
  console.log(`✅ MongoDB connected (${mongoose.connection.name})`);
  return mongoose.connection;
}

export async function disconnectDB() {
  await mongoose.disconnect();
}
