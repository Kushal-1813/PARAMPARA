const app = require('./app');
const { env, validateEnv } = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const { seedDemoData } = require('./utils/seedData');

async function startServer() {
  try {
    validateEnv();
    await connectDB();

    if (env.autoSeedDemo && env.seedDefaultPassword) {
      await seedDemoData(env.seedDefaultPassword);
    }

    const server = app.listen(env.port, () => {
      console.log(`[PARAMPARA] Server running on http://localhost:${env.port} (${env.nodeEnv})`);
    });

    const shutdown = (signal) => {
      console.log(`\n[PARAMPARA] ${signal} received. Closing server gracefully...`);
      server.close(async () => {
        await disconnectDB();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    console.error('[PARAMPARA] Startup failed:', err.message);
    process.exit(1);
  }
}

startServer();
