import { createApp } from './app';
import { connectDb } from './config/db';
import { env } from './config/env';
import { startCron } from './jobs';

async function main(): Promise<void> {
  await connectDb();
  // eslint-disable-next-line no-console
  console.log('[ledgr-api] connected to MongoDB');

  const app = createApp();
  app.listen(env.port, () => {
    // eslint-disable-next-line no-console
    console.log(`[ledgr-api] listening on http://localhost:${env.port}`);
  });

  if (env.enableCron) {
    startCron();
    // eslint-disable-next-line no-console
    console.log('[ledgr-api] cron scheduler started');
  }
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('[ledgr-api] fatal', err);
  process.exit(1);
});
