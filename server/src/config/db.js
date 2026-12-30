const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const { env } = require('./env');

let memoryServerInstance = null;

async function connectDB() {
  if (!env.mongodbUri) {
    throw new Error('MONGODB_URI is not configured in server/.env');
  }

  mongoose.set('strictQuery', true);

  let uri = env.mongodbUri;
  if (uri === 'memory') {
    if (env.nodeEnv === 'production') {
      throw new Error('Embedded MongoDB cannot run in production mode.');
    }
    // Uses a persistent local WiredTiger mongod data directory so accounts and data survive restarts
    const dataDir = path.resolve(__dirname, '../../.mongodb-data');
    fs.mkdirSync(dataDir, { recursive: true });

    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServerInstance = await MongoMemoryServer.create({
      instance: {
        dbName: env.mongodbDbName,
        dbPath: dataDir,
        storageEngine: 'wiredTiger',
      },
    });
    uri = memoryServerInstance.getUri();
    console.log(
      `[MongoDB] Started persistent local mongod (data saved in server/.mongodb-data). Set Atlas URI in server/.env for cloud DB.`
    );
  }

  const connection = await mongoose.connect(uri, {
    dbName: env.mongodbDbName,
  });

  console.log(
    `[MongoDB] Connected to database "${connection.connection.name}" at ${connection.connection.host}`
  );
  return connection;
}

async function disconnectDB() {
  await mongoose.connection.close();
  if (memoryServerInstance) {
    // Preserve on-disk WiredTiger data directory when stopping the server
    await memoryServerInstance.stop({ doCleanup: false });
    memoryServerInstance = null;
  }
}

function getDbStatus() {
  const stateMap = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  return stateMap[mongoose.connection.readyState] || 'unknown';
}

module.exports = { connectDB, disconnectDB, getDbStatus };
