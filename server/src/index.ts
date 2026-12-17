import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { createApp } from './app.js';
import { FFMPEG, FFPROBE, ffmpegAvailable } from './services/ffmpeg.js';
import { backfillAiStatus, resumePendingJobs } from './services/processing.js';

async function main() {
  // Start the web server first, so the app gets a clear "database not ready" answer
  // instead of a refused connection while MongoDB is still connecting.
  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`🎧 mysoovup API running on http://localhost:${env.PORT}`);
  });
  // Large master files on slow connections can take a long time to upload.
  server.requestTimeout = 60 * 60 * 1000;
  server.headersTimeout = 65 * 1000;

  const ff = await ffmpegAvailable();
  if (ff.ok) {
    console.log(`🎛️  ffmpeg ready (${FFMPEG.includes('node_modules') ? 'bundled' : FFMPEG}, probe: ${FFPROBE.includes('node_modules') ? 'bundled' : FFPROBE})`);
  } else {
    console.warn(`⚠️  ffmpeg can't run, so uploads won't be processed.\n   Reason: ${ff.reason}`);
  }

  // Keeps retrying until MongoDB is reachable; resumes unfinished audio jobs once it is.
  void connectDB(undefined, async () => {
    await backfillAiStatus();
    if (ff.ok) await resumePendingJobs();
  });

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
