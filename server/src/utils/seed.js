const { env, validateEnv } = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const { seedDemoData } = require('./seedData');

async function runSeed() {
  validateEnv();
  await connectDB();
  await seedDemoData(env.seedDefaultPassword);
  console.log('[Seed] Completed successfully.');
  await disconnectDB();
}

runSeed().catch(async (err) => {
  console.error('[Seed] Error:', err.message);
  await disconnectDB();
  process.exit(1);
});
