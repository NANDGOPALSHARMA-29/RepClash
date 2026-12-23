import { createServer } from 'node:http';
import { attachCombat } from './services/combat';
import { initializeBattles } from './models/Battle';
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

  await initializeBattles();
  const server = createServer(app);
  const io = attachCombat(server);
  server.listen(env.PORT, () => {
    console.log(`REP-CLASH API running on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  });

  let stopping = false;
  const shutdown = async (signal: string) => {
    if (stopping) return;
    stopping = true;
    console.log(`${signal} received, shutting down...`);
    clearInterval(timer);
    try {
      await io.shutdownCombat();
      await disconnectDB();
      process.exit(0);
    } catch (error) {
      console.error('Shutdown failed', error);
      process.exit(1);
    }
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
