import { seedCampaign } from './services/seedCampaign';
import { initializeMissions } from './services/missions';
import { startLeagues } from './services/leagues';
import { initializeAchievements } from './services/achievements';
import { createApp } from './app';
import { connectDB, disconnectDB } from './config/db';
import { env } from './config/env';
import { Follow } from './models/Follow';
import { Applause, Comment } from './models/Activity';
import { initializeProfiles } from './models/User';

async function start() {
  await connectDB();
  await Promise.all([Follow.createIndexes(), Applause.createIndexes(), Comment.createIndexes()]);
  await initializeProfiles();
  await seedCampaign();
  await initializeAchievements();
  await initializeMissions();
  const timer = await startLeagues();
  const app = createApp();

  const server = app.listen(env.PORT, () => {
    console.log(`REP-CLASH API running on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  });

  const shutdown = (signal: string) => {
    console.log(`${signal} received, shutting down...`);
    clearInterval(timer);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
