import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { createApp } from './app.js';
import { FFMPEG, ffmpegAvailable } from './services/ffmpeg.js';
import { resumePendingJobs } from './services/processing.js';

async function main() {
  await connectDB();
  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`🎧 mysoovup API running on http://localhost:${env.PORT}`);
  });
  // Large master files on slow connections can take a long time to upload.
  server.requestTimeout = 60 * 60 * 1000;
  server.headersTimeout = 65 * 1000;

  if (await ffmpegAvailable()) {
    console.log(`🎛️  ffmpeg ready (${FFMPEG.includes('node_modules') ? 'bundled' : FFMPEG})`);
    await resumePendingJobs();
  } else {
    console.warn('⚠️  ffmpeg not found. Uploads can not be processed. Run npm install again, or set FFMPEG_PATH in server/.env.');
  }

  const shutdown = async (signal: string) => {
    console.log(`\n${signal} received, shutting down...`);
    server.close();
    await disconnectDB();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((err) => {
  console.error('❌ Failed to start server:', err);
  process.exit(1);
});
