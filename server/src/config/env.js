const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongodbUri: process.env.MONGODB_URI || '',
  mongodbDbName: process.env.MONGODB_DB_NAME || 'parampara',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  cookieName: process.env.COOKIE_NAME || 'parampara_token',
  adminRegistrationCode: process.env.ADMIN_REGISTRATION_CODE || '',
  seedDefaultPassword: process.env.SEED_DEFAULT_PASSWORD || '',
  autoSeedDemo: process.env.AUTO_SEED_DEMO === 'true',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
};

function validateEnv() {
  const missing = [];
  if (!env.mongodbUri) missing.push('MONGODB_URI');
  if (!env.jwtSecret || env.jwtSecret.length < 32) {
    missing.push('JWT_SECRET (minimum 32 characters)');
  }

  if (env.nodeEnv === 'production' && env.mongodbUri === 'memory') {
    throw new Error('Embedded development MongoDB ("memory") cannot be used in production.');
  }

  if (missing.length > 0) {
    throw new Error(
      `Missing or invalid required environment variables: ${missing.join(', ')}. Copy server/.env.example to server/.env and fill in the values.`
    );
  }
}

module.exports = { env, validateEnv };
