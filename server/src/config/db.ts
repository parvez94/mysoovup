import dns from 'node:dns';
import mongoose from 'mongoose';
import { env, isProd } from './env.js';

/** Public resolvers used when the local network can't answer the SRV/TXT lookups `mongodb+srv://` needs. */
const PUBLIC_DNS = ['1.1.1.1', '8.8.8.8', '1.0.0.1', '8.8.4.4'];
const DNS_ERRORS = /ETIMEOUT|ECONNREFUSED|ESERVFAIL|EREFUSED|ENOTFOUND|ENODATA|querySrv|queryTxt/;

let usingPublicDns = false;

function isDnsFailure(err: unknown) {
  const e = err as { code?: string; syscall?: string; message?: string };
  return DNS_ERRORS.test(`${e?.code ?? ''} ${e?.syscall ?? ''} ${e?.message ?? ''}`);
}

async function tryConnect(uri: string) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
}

/**
 * Connects to MongoDB, and keeps trying until it works instead of crashing:
 * - If the network's DNS can't resolve the Atlas address, switches to public DNS and retries at once.
 * - Otherwise retries with a growing delay (5s → 30s), logging the reason each time.
 */
export async function connectDB(uri: string = env.MONGODB_URI, onConnected?: () => void | Promise<void>) {
  mongoose.set('strictQuery', true);
  // Build indexes automatically in development; in production run `npm run seed` (syncIndexes) on deploy.
  mongoose.set('autoIndex', !isProd);

  let delay = 5_000;
  for (let attempt = 1; ; attempt++) {
    try {
      await tryConnect(uri);
      console.log(`✅ MongoDB connected (${mongoose.connection.name})${usingPublicDns ? ' via public DNS' : ''}`);
      await onConnected?.();
      return mongoose.connection;
    } catch (err) {
      if (uri.startsWith('mongodb+srv://') && isDnsFailure(err) && !usingPublicDns) {
        usingPublicDns = true;
        dns.setServers(PUBLIC_DNS);
        console.warn('⚠️  Your network could not look up the database address. Retrying with public DNS (1.1.1.1 / 8.8.8.8)...');
        continue;
      }
      const reason = err instanceof Error ? err.message.split('\n')[0] : String(err);
      console.error(`❌ MongoDB connection failed (attempt ${attempt}): ${reason}`);
      if (attempt === 1) {
        console.error('   Check your internet connection, the MONGODB_URI in server/.env, and Atlas → Network Access.');
      }
      console.error(`   Retrying in ${delay / 1000}s...`);
      await new Promise((r) => setTimeout(r, delay));
      delay = Math.min(delay * 2, 30_000);
    }
  }
}

export async function disconnectDB() {
  await mongoose.disconnect();
}
